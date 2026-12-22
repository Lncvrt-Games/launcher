use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;
use tauri::{AppHandle, Manager};

pub(crate) struct AppState {
    custom_data_dir: RwLock<Option<PathBuf>>,
}

pub(crate) fn init(app: &AppHandle) {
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
}

pub(crate) fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let state = app.state::<AppState>();
    let guard = state.custom_data_dir.read().unwrap();
    match &*guard {
        Some(p) => Ok(p.clone()),
        None => app.path().app_local_data_dir().map_err(|e| e.to_string()),
    }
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
    if fs::rename(src, dst).is_err() {
        copy_dir_recursive(src, dst)?;
        fs::remove_dir_all(src)?;
    }
    Ok(())
}

#[tauri::command]
pub(crate) async fn move_game_data(app: AppHandle, destination: String) -> Result<(), String> {
    let default_dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    let current_dir = data_dir(&app)?;

    let new_dir = if destination.is_empty() {
        default_dir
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
    *state.custom_data_dir.write().unwrap() = if destination.is_empty() {
        None
    } else {
        Some(PathBuf::from(&destination))
    };

    Ok(())
}
