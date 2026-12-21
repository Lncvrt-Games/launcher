mod checksum;

use base64::Engine;
use checksum::verify_checksum;
use dashmap::DashMap;
use ed25519_dalek::pkcs8::DecodePublicKey;
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use futures_util::stream::StreamExt;
use pem::parse;
use std::fs;
use std::path::Path;
use std::sync::{OnceLock, RwLock};
use std::time::Instant;
use std::{
    fs::{File, create_dir_all},
    io::{BufReader, BufWriter, Write, copy},
    path::PathBuf,
    process::Command,
    time::Duration,
};
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::{AppHandle, Emitter, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_os::platform;
use tauri_plugin_window_state::StateFlags;
use tokio::{io::AsyncWriteExt, time::timeout};
use zip::ZipArchive;
use zip::result::ZipError;

#[cfg(any(target_os = "windows", target_os = "linux"))]
use sysinfo::System;

#[cfg(unix)]
use std::os::unix::fs::PermissionsExt;

#[cfg(not(debug_assertions))]
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
#[cfg(not(debug_assertions))]
use std::sync::Arc;
#[cfg(not(debug_assertions))]
use tauri_plugin_updater::{Update, UpdaterExt};
#[cfg(not(debug_assertions))]
use tokio::sync::Mutex;

#[cfg(not(debug_assertions))]
#[derive(Clone, Default)]
struct PendingUpdate(Arc<Mutex<Option<Update>>>);

struct AppState {
    custom_data_dir: RwLock<Option<PathBuf>>,
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let state = app.state::<AppState>();
    let guard = state.custom_data_dir.read().unwrap();
    match &*guard {
        Some(p) => Ok(p.clone()),
        None => app.path().app_local_data_dir().map_err(|e| e.to_string()),
    }
}

static CANCEL_MAP: OnceLock<DashMap<String, bool>> = OnceLock::new();

fn cancel_map() -> &'static DashMap<String, bool> {
    CANCEL_MAP.get_or_init(DashMap::new)
}

fn is_cancelled(name: &str) -> bool {
    cancel_map().get(name).map(|v| *v).unwrap_or(false)
}

#[cfg(any(target_os = "windows", target_os = "linux"))]
fn is_running_by_path(path: &Path) -> bool {
    let Ok(sys) = System::new_all() else {
        return false;
    };
    let target = match path.canonicalize() {
        Ok(t) => t,
        Err(_) => {
            return false;
        }
    };
    sys.processes().values().any(|proc| {
        proc.exe()
            .and_then(|exe| exe.canonicalize().ok())
            .map_or(false, |exe| exe == target)
    })
}

fn should_skip(name: &str) -> bool {
    name.starts_with("__MACOSX/")
        || name == "__MACOSX"
        || name.ends_with("/.DS_Store")
        || name.ends_with(".DS_Store")
}

fn err_str<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn is_safe_relative(path: &Path) -> bool {
    path.components().all(|c| {
        matches!(
            c,
            std::path::Component::Normal(_) | std::path::Component::CurDir
        )
    })
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ArchiveKind {
    Zip,
    Rar,
    SevenZ,
    Tar,
    Gzip,
    Bzip2,
    Xz,
    Zstd,
    Executable,
    Unknown,
}

fn detect_archive(path: &Path) -> std::io::Result<ArchiveKind> {
    let mut file = File::open(path)?;
    let mut head = [0u8; 300];
    let mut n = 0;
    while n < head.len() {
        let read = std::io::Read::read(&mut file, &mut head[n..])?;
        if read == 0 {
            break;
        }
        n += read;
    }
    let h = &head[..n];

    Ok(
        if h.starts_with(b"PK\x03\x04")
            || h.starts_with(b"PK\x05\x06")
            || h.starts_with(b"PK\x07\x08")
        {
            ArchiveKind::Zip
        } else if h.starts_with(b"Rar!\x1A\x07") {
            ArchiveKind::Rar
        } else if h.starts_with(&[0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C]) {
            ArchiveKind::SevenZ
        } else if h.get(257..262) == Some(b"ustar".as_slice()) {
            ArchiveKind::Tar
        } else if h.starts_with(&[0x1F, 0x8B]) {
            ArchiveKind::Gzip
        } else if h.starts_with(b"BZh") {
            ArchiveKind::Bzip2
        } else if h.starts_with(&[0xFD, b'7', b'z', b'X', b'Z', 0x00]) {
            ArchiveKind::Xz
        } else if h.starts_with(&[0x28, 0xB5, 0x2F, 0xFD]) {
            ArchiveKind::Zstd
        } else if h.starts_with(b"\x7FELF")
            || h.starts_with(b"MZ")
            || h.starts_with(&[0xFE, 0xED, 0xFA, 0xCE])
            || h.starts_with(&[0xFE, 0xED, 0xFA, 0xCF])
            || h.starts_with(&[0xCE, 0xFA, 0xED, 0xFE])
            || h.starts_with(&[0xCF, 0xFA, 0xED, 0xFE])
            || h.starts_with(&[0xCA, 0xFE, 0xBA, 0xBE])
        {
            ArchiveKind::Executable
        } else {
            ArchiveKind::Unknown
        },
    )
}

fn strip_compression_ext(name: &str) -> Option<String> {
    let lower = name.to_ascii_lowercase();
    for ext in [".gz", ".bz2", ".xz", ".zst"] {
        if lower.ends_with(ext) {
            return Some(name[..name.len() - ext.len()].to_string());
        }
    }
    None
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

fn decompress_stream(kind: ArchiveKind, src: &Path, dst: &Path) -> Result<(), String> {
    let mut input = BufReader::new(File::open(src).map_err(err_str)?);
    let mut output = BufWriter::new(File::create(dst).map_err(err_str)?);
    match kind {
        ArchiveKind::Gzip => {
            copy(&mut flate2::read::GzDecoder::new(input), &mut output).map_err(err_str)?;
        }
        ArchiveKind::Bzip2 => {
            copy(&mut bzip2::read::BzDecoder::new(input), &mut output).map_err(err_str)?;
        }
        ArchiveKind::Xz => {
            lzma_rs::xz_decompress(&mut input, &mut output).map_err(err_str)?;
        }
        ArchiveKind::Zstd => {
            let mut decoder = zstd::stream::read::Decoder::with_buffer(input).map_err(err_str)?;
            copy(&mut decoder, &mut output).map_err(err_str)?;
        }
        _ => return Err("Unsupported compression".into()),
    }
    output.flush().map_err(err_str)
}

fn extract_zip(
    archive: &Path,
    out_dir: &Path,
    progress: &dyn Fn(usize, usize),
) -> Result<(), String> {
    let file = File::open(archive).map_err(err_str)?;
    let mut zip = ZipArchive::new(BufReader::new(file)).map_err(err_str)?;
    let total = zip.len();

    for i in 0..total {
        let mut entry = zip.by_index(i).map_err(err_str)?;
        let entry_name = entry.name().map_err(err_str)?.to_string();

        if should_skip(&entry_name) {
            continue;
        }
        if !is_safe_relative(Path::new(&entry_name)) {
            return Err(ZipError::InvalidArchive("Path traversal detected".into()).to_string());
        }

        let outpath = out_dir.join(&entry_name);

        if entry.is_dir() {
            create_dir_all(&outpath).map_err(err_str)?;

            #[cfg(unix)]
            if let Some(mode) = entry.unix_mode() {
                std::fs::set_permissions(&outpath, std::fs::Permissions::from_mode(mode))
                    .map_err(err_str)?;
            }
        } else {
            if let Some(parent) = outpath.parent() {
                create_dir_all(parent).map_err(err_str)?;
            }

            let mut outfile = File::create(&outpath).map_err(err_str)?;
            copy(&mut entry, &mut outfile).map_err(err_str)?;

            #[cfg(unix)]
            if let Some(mode) = entry.unix_mode() {
                std::fs::set_permissions(&outpath, std::fs::Permissions::from_mode(mode))
                    .map_err(err_str)?;
            }
        }

        progress(i + 1, total);
    }
    Ok(())
}

fn extract_tar(archive: &Path, out_dir: &Path) -> Result<(), String> {
    let file = File::open(archive).map_err(err_str)?;
    let mut tar = tar::Archive::new(BufReader::new(file));
    for entry in tar.entries().map_err(err_str)? {
        let mut entry = entry.map_err(err_str)?;
        let path = entry.path().map_err(err_str)?.into_owned();
        if !is_safe_relative(&path) {
            return Err("Path traversal detected".into());
        }
        if should_skip(&path.to_string_lossy()) {
            continue;
        }
        if !entry.unpack_in(out_dir).map_err(err_str)? {
            return Err("Path traversal detected".into());
        }
    }
    Ok(())
}

fn extract_rar(archive: &Path, out_dir: &Path) -> Result<(), String> {
    let mut open = unrar::Archive::new(archive)
        .open_for_processing()
        .map_err(err_str)?;
    while let Some(header) = open.read_header().map_err(err_str)? {
        let entry_path = header.entry().filename.clone();
        if !is_safe_relative(&entry_path) {
            return Err("Path traversal detected".into());
        }
        open = if should_skip(&entry_path.to_string_lossy()) {
            header.skip()
        } else {
            header.extract_with_base(out_dir)
        }
        .map_err(err_str)?;
    }
    Ok(())
}

fn extract_archive(
    archive: &Path,
    out_dir: &Path,
    raw_name: Option<&str>,
    depth: u8,
    progress: &dyn Fn(usize, usize),
) -> Result<(), String> {
    if depth > 3 {
        return Err("Archive nested too deeply".into());
    }
    create_dir_all(out_dir).map_err(err_str)?;

    match detect_archive(archive).map_err(err_str)? {
        ArchiveKind::Zip => extract_zip(archive, out_dir, progress),
        ArchiveKind::Tar => extract_tar(archive, out_dir),
        ArchiveKind::Rar => extract_rar(archive, out_dir),
        ArchiveKind::SevenZ => sevenz_rust2::decompress_file(archive, out_dir).map_err(err_str),
        kind @ (ArchiveKind::Gzip | ArchiveKind::Bzip2 | ArchiveKind::Xz | ArchiveKind::Zstd) => {
            let mut inner = archive.as_os_str().to_owned();
            inner.push(format!(".d{}", depth));
            let inner = PathBuf::from(inner);

            let inner_name = raw_name.and_then(strip_compression_ext);
            let result = decompress_stream(kind, archive, &inner).and_then(|_| {
                extract_archive(&inner, out_dir, inner_name.as_deref(), depth + 1, progress)
            });
            let _ = fs::remove_file(&inner);
            result
        }
        ArchiveKind::Executable => {
            let fname = match raw_name {
                Some(n) if !n.is_empty() && is_safe_relative(Path::new(n)) => n,
                _ => return Err("Missing file name for executable".into()),
            };
            let dst = out_dir.join(fname);
            fs::copy(archive, &dst).map_err(err_str)?;
            #[cfg(unix)]
            {
                fs::set_permissions(&dst, fs::Permissions::from_mode(0o755)).map_err(err_str)?;
            }
            progress(1, 1);
            Ok(())
        }
        ArchiveKind::Unknown => {
            let fname = match raw_name {
                Some(n) if depth > 0 && is_safe_relative(Path::new(n)) => n,
                _ => return Err("Unsupported archive format".into()),
            };
            fs::copy(archive, out_dir.join(fname))
                .map(|_| ())
                .map_err(err_str)
        }
    }
}

async fn extract_archive_to_dir(
    app: AppHandle,
    archive_path: PathBuf,
    out_dir: PathBuf,
    name: String,
    raw_name: Option<String>,
) -> String {
    let _ = app.emit("unzip-start", format!("{}", name));
    let res = tauri::async_runtime::spawn_blocking(move || {
        let progress_app = app.clone();
        let progress_name = name.clone();
        let progress = move |i: usize, total: usize| {
            let _ = progress_app.emit(
                "unzip-progress",
                format!("{}:{}:{}", progress_name, i, total),
            );
        };
        extract_archive(&archive_path, &out_dir, raw_name.as_deref(), 0, &progress)
    })
    .await;

    match res {
        Ok(Ok(())) => "1".into(),
        _ => "-1".into(),
    }
}

#[tauri::command]
fn folder_size(app: AppHandle, version: String) -> String {
    let path = match data_dir(&app) {
        Ok(p) => p.join("game").join(&version),
        Err(_) => {
            return "-1".to_string();
        }
    };
    fn inner(path: &Path) -> u64 {
        let mut size = 0;
        if let Ok(entries) = fs::read_dir(path) {
            for entry in entries.flatten() {
                if let Ok(metadata) = entry.metadata() {
                    if metadata.is_file() {
                        size += metadata.len();
                    } else if metadata.is_dir() {
                        size += inner(&entry.path());
                    }
                }
            }
        }
        size
    }

    let p = Path::new(&path);
    if p.exists() && p.is_dir() {
        inner(p).to_string()
    } else {
        "-1".to_string()
    }
}

async fn dir_has_entries(path: &Path) -> bool {
    match tokio::fs::read_dir(path).await {
        Ok(mut entries) => matches!(entries.next_entry().await, Ok(Some(_))),
        Err(_) => false,
    }
}

#[tauri::command]
async fn download(
    app: AppHandle,
    url: String,
    name: String,
    hash: String,
    download_type: i8,
    mod_id: String,
    subfolder: Option<String>,
) -> String {
    let _ = app.emit("download-start", format!("{}", name));
    let window = app.get_webview_window("main").expect("main window missing");

    let base_dir = match data_dir(&app) {
        Ok(p) => p,
        Err(_) => {
            let _ = &app.emit("download-stop", format!("{}", name));
            return "-1".to_string();
        }
    };
    let downloads_path = base_dir.join("downloads");
    let game_path = base_dir.join("game");

    let download_part_path = downloads_path.join(format!("{}.part", name));
    let download_archive_path = downloads_path.join(format!("{}.archive", name));

    if dir_has_entries(&game_path.join(&name)).await
        && !tokio::fs::try_exists(&download_part_path)
            .await
            .is_ok_and(|v| v)
        && !tokio::fs::try_exists(&download_archive_path)
            .await
            .is_ok_and(|v| v)
    {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: Some(0),
        });
        return "1".to_string();
    }

    let _ = tokio::fs::create_dir_all(&downloads_path).await;

    let resume_from: u64 = match tokio::fs::metadata(&download_part_path).await {
        Ok(meta) => {
            let size = meta.len();
            size
        }
        Err(_) => 0,
    };

    let client = reqwest::Client::new();
    let mut request = client.get(&url);
    if resume_from > 0 {
        request = request.header("Range", format!("bytes={}-", resume_from));
    }

    let resp = match request.send().await {
        Ok(r) => r,
        Err(_) => {
            let _ = &app.emit("download-stop", format!("{}", name));
            return "-1".to_string();
        }
    };

    let status = resp.status();

    let actual_resume_from = if resume_from > 0 && status == reqwest::StatusCode::OK {
        let _ = tokio::fs::remove_file(&download_part_path).await;
        0
    } else if resume_from > 0 && status == reqwest::StatusCode::PARTIAL_CONTENT {
        resume_from
    } else if resume_from > 0 {
        let _ = tokio::fs::remove_file(&download_part_path).await;
        0
    } else {
        0
    };

    let remaining_size = resp.content_length().unwrap_or(0);
    let total_size = actual_resume_from + remaining_size;
    let _ = app.emit("download-size", format!("{}:{}", &name, &total_size));

    let mut file = if actual_resume_from > 0 {
        match tokio::fs::OpenOptions::new()
            .append(true)
            .open(&download_part_path)
            .await
        {
            Ok(f) => f,
            Err(_) => {
                let _ = &app.emit("download-stop", format!("{}", name));
                return "-1".to_string();
            }
        }
    } else {
        if download_type == 0 {
            if let Ok(true) = tokio::fs::try_exists(&game_path.join(&name)).await {
                let _ = tokio::fs::remove_dir_all(&game_path.join(&name)).await;
            }
            let _ = tokio::fs::create_dir_all(&game_path.join(&name)).await;
        }

        match tokio::fs::File::create(&download_part_path).await {
            Ok(f) => f,
            Err(_) => {
                let _ = &app.emit("download-stop", format!("{}", name));
                return "-1".to_string();
            }
        }
    };

    let mut downloaded: u64 = actual_resume_from;
    let mut stream = resp.bytes_stream();

    let start = Instant::now();
    let mut chunk_count: u64 = 0;

    while let Ok(Some(chunk_result)) = timeout(Duration::from_secs(5), stream.next()).await {
        if is_cancelled(&name) {
            cancel_map().remove(&name);
            let _ = window.set_progress_bar(ProgressBarState {
                status: Some(ProgressBarStatus::None),
                progress: Some(0),
            });
            return "0".to_string();
        }

        let chunk = match chunk_result {
            Ok(c) => c,
            Err(_) => {
                let _ = &app.emit("download-stop", format!("{}", name));
                return "-1".to_string();
            }
        };

        chunk_count += 1;

        if let Err(_) = file.write_all(&chunk).await {
            let _ = &app.emit("download-stop", format!("{}", name));
            return "-1".to_string();
        }

        downloaded += chunk.len() as u64;

        let progress = if total_size > 0 {
            ((downloaded as f64) / (total_size as f64)) * 100.0
        } else {
            0.0
        };

        let session_bytes = downloaded - actual_resume_from;
        let elapsed_secs = start.elapsed().as_secs_f64();
        let speed = if elapsed_secs > 0.0 {
            (session_bytes as f64) / elapsed_secs
        } else {
            0.0
        };
        let eta_secs = if total_size > downloaded && speed > 0.0 {
            ((total_size - downloaded) as f64) / speed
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
                &name, progress, downloaded, speed, eta_secs
            ),
        );
    }

    if total_size > 0 && downloaded < total_size {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: Some(0),
        });
        return "-1".to_string();
    }

    let _ = app.emit("download-hash-checking", format!("{}", &name));

    let hash_matches = match verify_checksum(&download_part_path, &hash).await {
        Ok(matches) => matches,
        Err(_) => {
            return "-1".to_string();
        }
    };

    if !hash_matches {
        let _ = tokio::fs::remove_file(&download_part_path).await;
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: Some(0),
        });
        return "-1".to_string();
    }

    if let Err(_) = tokio::fs::rename(&download_part_path, &download_archive_path).await {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: Some(0),
        });
        return "-1".to_string();
    }

    let _ = tokio::fs::create_dir_all(&game_path.join(&name)).await;

    let unzip_res = extract_archive_to_dir(
        app.clone(),
        download_archive_path.clone(),
        if download_type == 2 {
            game_path
                .join(&name)
                .join("BepInEx")
                .join("plugins")
                .join(&mod_id)
        } else {
            game_path.join(&name)
        },
        name.clone(),
        url_file_name(&url),
    )
    .await;

    let _ = tokio::fs::remove_file(&download_archive_path).await;

    if unzip_res == "-1" {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: Some(0),
        });
        return "-1".to_string();
    }

    if download_type == 0 {
        if let Some(subfolder) = subfolder.as_deref().filter(|s| !s.trim().is_empty()) {
            if apply_subfolder(&game_path, &name, subfolder).await.is_err() {
                let _ = window.set_progress_bar(ProgressBarState {
                    status: Some(ProgressBarStatus::None),
                    progress: Some(0),
                });
                return "-1".to_string();
            }
        }
    }

    let _ = window.set_progress_bar(ProgressBarState {
        status: Some(ProgressBarStatus::None),
        progress: Some(0),
    });
    "1".to_string()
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

#[allow(unused_variables)]
#[tauri::command]
fn launch_game(
    app: AppHandle,
    name: String,
    executable: String,
    display_name: String,
    use_wine: bool,
    wine_command: String,
) {
    let game_folder = match data_dir(&app) {
        Ok(p) => p.join("game").join(&name),
        Err(_) => {
            return;
        }
    };
    if !game_folder.exists() {
        return;
    }

    let exe_path = game_folder.join(&executable);

    //if already running on macos, it'll auto take the user to that proccess
    #[cfg(any(target_os = "windows", target_os = "linux"))]
    {
        use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

        if !use_wine && is_running_by_path(&exe_path) {
            app.dialog()
                .message(format!(
                    "{} is already running, if this doesn't seem true, try to kill the proccess.",
                    display_name
                ))
                .kind(MessageDialogKind::Error)
                .title("Game already running")
                .show(|_| {});
            return;
        }
    }

    #[cfg(target_os = "linux")]
    {
        if use_wine {
            let quoted_path = format!("\"{}\"", exe_path.to_string_lossy());
            let cmd = wine_command.replace("%path%", &quoted_path);

            if let Err(e) =
                Command::new(&std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".to_string()))
                    .arg("-c")
                    .arg(cmd)
                    .current_dir(&game_folder)
                    .spawn()
            {
                use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

                eprintln!("Failed to launch game with Wine: {}", e);

                app.dialog()
                    .message(format!(
                        "{} failed to launch with Wine\n\n{}",
                        display_name, e
                    ))
                    .kind(MessageDialogKind::Error)
                    .title("Game already running")
                    .show(|_| {});
            }

            return;
        }
    }

    let bepinex_folder = game_folder.join("BepInEx");

    if platform() == "macos" && !bepinex_folder.exists() && executable.ends_with(".app") {
        if let Err(_) = Command::new("open")
            .arg(&executable)
            .current_dir(&game_folder)
            .spawn()
        {
            eprintln!("Failed to launch game on macOS");
        }
    } else {
        if (platform() == "macos" || platform() == "linux") && bepinex_folder.exists() {
            if let Err(_) = Command::new("./run_bepinex.sh")
                .arg(&executable)
                .current_dir(&game_folder)
                .spawn()
            {
                eprintln!("Failed to launch game");
            }
        } else {
            if let Err(_) = Command::new(&exe_path).current_dir(&game_folder).spawn() {
                eprintln!("Failed to launch game");
            }
        }
    }
}

#[tauri::command]
fn verify_signature(body: String, signature: String, public_key: String) -> bool {
    let Ok(pubkey_pem_bytes) = base64::engine::general_purpose::STANDARD.decode(public_key) else {
        return false;
    };

    let Ok(sig_bytes) = base64::engine::general_purpose::STANDARD.decode(signature) else {
        return false;
    };

    let Ok(pubkey_pem) = String::from_utf8(pubkey_pem_bytes) else {
        return false;
    };

    let Ok(parsed) = parse(pubkey_pem) else {
        return false;
    };

    let Ok(pubkey) = VerifyingKey::from_public_key_der(&parsed.contents()) else {
        return false;
    };

    let Ok(sig) = Signature::from_slice(&sig_bytes) else {
        return false;
    };

    pubkey.verify(body.as_bytes(), &sig).is_ok()
}

#[tauri::command]
async fn cancel_download(name: String) {
    cancel_map().insert(name.clone(), true);
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path)?;
        }
    }
    Ok(())
}

fn move_dir(src: &Path, dst: &Path) -> std::io::Result<()> {
    if !src.exists() {
        return Ok(());
    }
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent)?;
    }
    if dst.exists() {
        fs::remove_dir_all(dst)?;
    }
    match fs::rename(src, dst) {
        Ok(()) => Ok(()),
        Err(_) => {
            copy_dir_recursive(src, dst)?;
            fs::remove_dir_all(src)?;
            Ok(())
        }
    }
}

#[tauri::command]
async fn move_game_data(app: AppHandle, destination: String) -> Result<(), String> {
    let default_dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    let current_dir = data_dir(&app)?;

    let new_dir = if destination.is_empty() {
        default_dir.clone()
    } else {
        PathBuf::from(&destination)
    };

    if current_dir == new_dir {
        return Ok(());
    }

    let src_game = current_dir.join("game");
    let dst_game = new_dir.join("game");
    let src_downloads = current_dir.join("downloads");
    let dst_downloads = new_dir.join("downloads");

    tauri::async_runtime::spawn_blocking(move || {
        fs::create_dir_all(&new_dir).map_err(|e| e.to_string())?;
        move_dir(&src_game, &dst_game).map_err(|e| e.to_string())?;
        move_dir(&src_downloads, &dst_downloads).map_err(|e| e.to_string())?;
        Ok::<(), String>(())
    })
    .await
    .map_err(|e| e.to_string())??;

    let state = app.state::<AppState>();
    let mut guard = state.custom_data_dir.write().unwrap();
    if destination.is_empty() {
        *guard = None;
    } else {
        *guard = Some(PathBuf::from(&destination));
    }

    Ok(())
}

#[tauri::command]
fn open_game_folder(app: AppHandle, version: String) -> Result<(), String> {
    let dir = data_dir(&app)?;
    let path = dir.join("game").join(&version);
    if !path.exists() || !path.is_dir() {
        return Err(format!("Game folder \"{}\" not found.", path.display()));
    }
    #[cfg(target_os = "macos")]
    Command::new("open")
        .arg(&path)
        .spawn()
        .map_err(|e| e.to_string())?;
    #[cfg(target_os = "windows")]
    Command::new("explorer")
        .arg(&path)
        .spawn()
        .map_err(|e| e.to_string())?;
    #[cfg(target_os = "linux")]
    Command::new("xdg-open")
        .arg(&path)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn remove_stale_executable(app: AppHandle, version: String, executable: String) -> bool {
    let dir = match data_dir(&app) {
        Ok(d) => d,
        Err(_) => {
            return false;
        }
    };
    let path = dir.join("game").join(&version).join(&executable);
    if path.exists() {
        fs::remove_file(&path).is_ok()
    } else {
        false
    }
}

fn create_main_window(app: &AppHandle) -> WebviewWindow {
    let mut builder = WebviewWindowBuilder::new(&*app, "main", WebviewUrl::App("/main".into()))
        .title("Lncvrt Games Launcher")
        .visible(false)
        .center();
    #[cfg(target_os = "windows")]
    {
        builder = builder
            .inner_size(1000.0, 532.0)
            .min_inner_size(1000.0, 532.0)
            .decorations(false)
            .shadow(true);
    }
    #[cfg(not(target_os = "windows"))]
    {
        builder = builder
            .inner_size(1000.0, 500.0)
            .min_inner_size(1000.0, 500.0);
    }
    #[cfg(target_os = "macos")]
    {
        use tauri::TitleBarStyle;
        builder = builder
            .hidden_title(true)
            .title_bar_style(TitleBarStyle::Overlay);
    }
    let window = builder.build().map_err(|e| e.to_string()).unwrap();

    let app_handle = app.clone();
    window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { .. } = event {
            app_handle.exit(0);
        }
    });

    #[cfg(target_os = "windows")]
    {
        use tauri_plugin_decorum::WebviewWindowExt;
        if let Err(e) = window.create_overlay_titlebar() {
            eprintln!("Failed to create overlay titlebar: {:?}", e);
        }
    }

    window
}

#[cfg(not(debug_assertions))]
fn create_updater_window(
    app: &AppHandle,
    version_name: String,
    changelog: String,
) -> WebviewWindow {
    let mut builder = WebviewWindowBuilder::new(
        &*app,
        "updater",
        WebviewUrl::App(
            format!(
                "/updater/ask?version={}&changelog={}",
                version_name,
                URL_SAFE_NO_PAD.encode(changelog)
            )
            .into(),
        ),
    )
    .title("Lncvrt Games Launcher")
    .visible(false)
    .center()
    .resizable(false)
    .maximizable(false);

    #[cfg(target_os = "macos")]
    {
        builder = builder.inner_size(400.0, 265.0 + 32.0);
    }
    #[cfg(not(target_os = "macos"))]
    {
        builder = builder.inner_size(400.0, 265.0);
    }

    let window = builder.build().map_err(|e| e.to_string()).unwrap();

    let app_handle = app.clone();
    window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { .. } = event {
            app_handle.exit(0);
        }
    });

    return window;
}

#[cfg(not(debug_assertions))]
#[tauri::command]
async fn updater_approve_update(app: AppHandle) -> Result<(), String> {
    let update = ({
        let state = app.state::<PendingUpdate>();
        let mut guard = state.0.lock().await;
        guard.take()
    })
    .ok_or_else(|| "No pending update available".to_string())?;

    let mut downloaded: usize = 0;

    app.emit("update-starting", "").unwrap();
    update
        .download_and_install(
            |chunk_length, content_length| {
                downloaded += chunk_length;
                app.emit(
                    "update-progress",
                    format!("{}:{}", content_length.unwrap_or(0), downloaded),
                )
                .unwrap();
            },
            || {
                app.emit("update-finishing", "").unwrap();
            },
        )
        .await
        .map_err(|e| e.to_string())?;

    app.emit("update-done", "").unwrap();
    app.restart();
}

#[cfg(not(debug_assertions))]
#[tauri::command]
async fn updater_skip_update(app: AppHandle) {
    let _ = create_main_window(&app);
}

#[tauri::command]
fn navigate_window(app: AppHandle, label: String, url: String) -> Result<(), String> {
    let win = app
        .get_webview_window(&label)
        .ok_or_else(|| format!("Unable to find Window: {}", label))?;
    let url: Url = url.parse().map_err(|e| format!("Invalid URL: {}", e))?;
    win.navigate(url).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[allow(unused)]
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_store::Builder::new()
                .default_serialize_fn(|cache| Ok(serde_json::to_vec(cache)?))
                .build(),
        )
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_prevent_default::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    StateFlags::SIZE
                        & StateFlags::POSITION
                        & StateFlags::MAXIMIZED
                        & StateFlags::FULLSCREEN,
                )
                .build(),
        )
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            download,
            launch_game,
            folder_size,
            verify_signature,
            cancel_download,
            move_game_data,
            open_game_folder,
            remove_stale_executable,
            #[cfg(not(debug_assertions))]
            updater_approve_update,
            #[cfg(not(debug_assertions))]
            updater_skip_update,
            navigate_window
        ])
        .setup(|app| {
            #[cfg(not(debug_assertions))]
            {
                let pending_update = PendingUpdate::default();
                app.manage(pending_update.clone());
            }

            let custom_dir = app
                .path()
                .app_config_dir()
                .ok()
                .map(|d| d.join("settings.json"))
                .filter(|p| p.exists())
                .and_then(|p| fs::read_to_string(p).ok())
                .and_then(|c| serde_json::from_str::<serde_json::Value>(&c).ok())
                .and_then(|v| {
                    v.get("customDataLocation")
                        .and_then(|s| s.as_str())
                        .filter(|s| !s.is_empty())
                        .map(PathBuf::from)
                });

            app.manage(AppState {
                custom_data_dir: RwLock::new(custom_dir),
            });
            let app_handle = app.handle().clone();

            #[cfg(debug_assertions)]
            {
                create_main_window(&app_handle);
            }
            #[cfg(not(debug_assertions))]
            {
                tauri::async_runtime::spawn(async move {
                    update(app_handle).await.unwrap();
                });
            }

            Ok(())
        });

    #[cfg(target_os = "windows")]
    {
        builder = builder.plugin(tauri_plugin_decorum::init());
    }

    builder
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(not(debug_assertions))]
async fn update(app: tauri::AppHandle) -> tauri_plugin_updater::Result<()> {
    if let Some(update) = app.updater_builder().build()?.check().await? {
        let update_clone = update.clone();
        create_updater_window(
            &app,
            update_clone.version,
            update_clone
                .body
                .unwrap_or("(No changelog for this release)".to_string()),
        );
        let state = app.state::<PendingUpdate>();
        *state.0.lock().await = Some(update);
    } else {
        create_main_window(&app);
    }

    Ok(())
}
