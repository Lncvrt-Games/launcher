use crate::archive::{err_str, extract_archive, is_safe_relative};
use crate::checksum::{is_supported_hash, verify_checksum};
use crate::storage::data_dir;
use dashmap::DashSet;
use futures_util::stream::StreamExt;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tokio::io::AsyncWriteExt;
use tokio::time::timeout;

fn failed(reason: &str) -> String {
    format!("-1:{reason}")
}

static CANCELLED: OnceLock<DashSet<String>> = OnceLock::new();

fn cancelled() -> &'static DashSet<String> {
    CANCELLED.get_or_init(DashSet::new)
}

fn clear_progress(window: &WebviewWindow) {
    let _ = window.set_progress_bar(ProgressBarState {
        status: Some(ProgressBarStatus::None),
        progress: Some(0),
    });
}

fn url_file_name(url: &str) -> Option<String> {
    let path = url.split(['?', '#']).next()?;
    let last = path.rsplit('/').next()?;
    if last.is_empty() || !is_safe_relative(Path::new(last)) {
        None
    } else {
        Some(last.to_string())
    }
}

async fn dir_has_entries(path: &Path) -> bool {
    match tokio::fs::read_dir(path).await {
        Ok(mut entries) => matches!(entries.next_entry().await, Ok(Some(_))),
        Err(_) => false,
    }
}

async fn extract_archive_to_dir(
    app: AppHandle,
    archive_path: PathBuf,
    out_dir: PathBuf,
    name: String,
    raw_name: Option<String>,
) -> bool {
    let _ = app.emit("unzip-start", name.clone());
    let progress_app = app.clone();
    let progress_name = name.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let progress = move |i: usize, total: usize| {
            let _ = progress_app.emit(
                "unzip-progress",
                format!("{}:{}:{}", progress_name, i, total),
            );
        };
        extract_archive(&archive_path, &out_dir, raw_name.as_deref(), 0, &progress)
    })
    .await
    .is_ok_and(|res| res.is_ok())
}

async fn apply_subfolder(game_path: &Path, name: &str, subfolder: &str) -> Result<(), String> {
    let rel = Path::new(subfolder);
    if !is_safe_relative(rel) {
        return Err("Unsafe subfolder".into());
    }

    let version_dir = game_path.join(name);
    let src = version_dir.join(rel);
    if !tokio::fs::metadata(&src).await.map_err(err_str)?.is_dir() {
        return Err("Subfolder not found".into());
    }

    let tmp = game_path.join(format!("{}.subfolder-tmp", name));
    let _ = tokio::fs::remove_dir_all(&tmp).await;
    tokio::fs::rename(&src, &tmp).await.map_err(err_str)?;
    tokio::fs::remove_dir_all(&version_dir)
        .await
        .map_err(err_str)?;
    tokio::fs::rename(&tmp, &version_dir)
        .await
        .map_err(err_str)?;
    Ok(())
}

#[tauri::command]
pub(crate) async fn download(
    app: AppHandle,
    url: String,
    name: String,
    hash: String,
    download_type: i8,
    mod_id: String,
    subfolder: Option<String>,
) -> String {
    cancelled().remove(&name);
    let _ = app.emit("download-start", name.clone());
    let window = app.get_webview_window("main").expect("main window missing");

    let Ok(base_dir) = data_dir(&app) else {
        let _ = app.emit("download-stop", name.clone());
        return failed("Could not find the launcher data folder");
    };
    let downloads_path = base_dir.join("downloads");
    let game_path = base_dir.join("game");
    let download_part_path = downloads_path.join(format!("{}.part", name));
    let download_archive_path = downloads_path.join(format!("{}.archive", name));

    let has_partial = tokio::fs::try_exists(&download_part_path)
        .await
        .unwrap_or(false)
        || tokio::fs::try_exists(&download_archive_path)
            .await
            .unwrap_or(false);
    if dir_has_entries(&game_path.join(&name)).await && !has_partial {
        clear_progress(&window);
        return "1".into();
    }

    let _ = tokio::fs::create_dir_all(&downloads_path).await;

    let resume_from = tokio::fs::metadata(&download_part_path)
        .await
        .map_or(0, |m| m.len());

    if !is_supported_hash(&hash) {
        let _ = app.emit("download-stop", name.clone());
        return failed("The server did not provide a usable file hash");
    }

    let mut request = reqwest::Client::new().get(&url);
    if resume_from > 0 {
        request = request.header("Range", format!("bytes={}-", resume_from));
    }
    let resp = match request.send().await {
        Ok(r) => r,
        Err(_) => {
            let _ = app.emit("download-stop", name.clone());
            return failed("Could not reach the download server");
        }
    };

    let actual_resume_from = match resp.status() {
        reqwest::StatusCode::PARTIAL_CONTENT if resume_from > 0 => resume_from,
        _ => {
            if resume_from > 0 {
                let _ = tokio::fs::remove_file(&download_part_path).await;
            }
            0
        }
    };

    let remaining_size = resp.content_length().unwrap_or(0);
    let total_size = actual_resume_from + remaining_size;
    let _ = app.emit("download-size", format!("{}:{}", name, total_size));

    let file = if actual_resume_from > 0 {
        tokio::fs::OpenOptions::new()
            .append(true)
            .open(&download_part_path)
            .await
    } else {
        if download_type == 0 {
            if tokio::fs::try_exists(game_path.join(&name))
                .await
                .unwrap_or(false)
            {
                let _ = tokio::fs::remove_dir_all(game_path.join(&name)).await;
            }
            let _ = tokio::fs::create_dir_all(game_path.join(&name)).await;
        }
        tokio::fs::File::create(&download_part_path).await
    };
    let Ok(mut file) = file else {
        let _ = app.emit("download-stop", name.clone());
        return failed("Could not create the download file");
    };

    let mut downloaded = actual_resume_from;
    let mut stream = resp.bytes_stream();
    let start = Instant::now();
    let mut chunk_count: u64 = 0;

    while let Ok(Some(chunk_result)) = timeout(Duration::from_secs(5), stream.next()).await {
        if cancelled().contains(&name) {
            cancelled().remove(&name);
            clear_progress(&window);
            return "0".into();
        }

        let Ok(chunk) = chunk_result else {
            let _ = app.emit("download-stop", name.clone());
            return failed("The connection dropped during the download");
        };
        if file.write_all(&chunk).await.is_err() {
            let _ = app.emit("download-stop", name.clone());
            return failed("Could not write to disk");
        }
        chunk_count += 1;
        downloaded += chunk.len() as u64;

        let progress = if total_size > 0 {
            (downloaded as f64 / total_size as f64) * 100.0
        } else {
            0.0
        };
        let session_bytes = downloaded - actual_resume_from;
        let elapsed_secs = start.elapsed().as_secs_f64();
        let speed = if elapsed_secs > 0.0 {
            session_bytes as f64 / elapsed_secs
        } else {
            0.0
        };
        let eta_secs = if total_size > downloaded && speed > 0.0 {
            (total_size - downloaded) as f64 / speed
        } else {
            0.0
        };

        if chunk_count % 50 == 0 || downloaded == total_size {
            let _ = window.set_progress_bar(ProgressBarState {
                status: Some(ProgressBarStatus::Normal),
                progress: Some(progress as u64),
            });
        }

        let _ = app.emit(
            "download-progress",
            format!(
                "{}:{:.8}:{}:{}:{:.2}",
                name, progress, downloaded, speed, eta_secs
            ),
        );
    }

    if total_size > 0 && downloaded < total_size {
        clear_progress(&window);
        return failed("The download stopped before it finished");
    }

    let _ = app.emit("download-hash-checking", name.clone());

    let Ok(hash_matches) = verify_checksum(&download_part_path, &hash).await else {
        clear_progress(&window);
        return failed("Could not read the downloaded file to check it");
    };
    if !hash_matches {
        let _ = tokio::fs::remove_file(&download_part_path).await;
        clear_progress(&window);
        return failed("The file did not match the hash from the server");
    }

    if tokio::fs::rename(&download_part_path, &download_archive_path)
        .await
        .is_err()
    {
        clear_progress(&window);
        return failed("Could not save the downloaded file");
    }

    let _ = tokio::fs::create_dir_all(game_path.join(&name)).await;

    let out_dir = if download_type == 2 {
        game_path
            .join(&name)
            .join("BepInEx")
            .join("plugins")
            .join(&mod_id)
    } else {
        game_path.join(&name)
    };
    let unzipped = extract_archive_to_dir(
        app.clone(),
        download_archive_path.clone(),
        out_dir,
        name.clone(),
        url_file_name(&url),
    )
    .await;

    let _ = tokio::fs::remove_file(&download_archive_path).await;

    if !unzipped {
        clear_progress(&window);
        return failed("Could not extract the archive");
    }

    if download_type == 0 {
        if let Some(subfolder) = subfolder.as_deref().filter(|s| !s.trim().is_empty()) {
            if apply_subfolder(&game_path, &name, subfolder).await.is_err() {
                clear_progress(&window);
                return failed("Could not apply the folder layout");
            }
        }
    }

    clear_progress(&window);
    "1".into()
}

#[tauri::command]
pub(crate) fn cancel_download(name: String) {
    cancelled().insert(name);
}
