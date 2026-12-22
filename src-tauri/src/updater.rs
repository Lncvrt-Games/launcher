use crate::window;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::sync::Mutex;

#[derive(Default)]
pub(crate) struct PendingUpdate(Mutex<Option<Update>>);

pub(crate) async fn check_for_update(app: AppHandle) {
    let update = match app.updater_builder().build() {
        Ok(updater) => updater.check().await.unwrap_or_else(|e| {
            eprintln!("Update check failed: {}", e);
            None
        }),
        Err(e) => {
            eprintln!("Update check failed: {}", e);
            None
        }
    };

    match update {
        Some(update) => {
            let changelog = update
                .body
                .clone()
                .unwrap_or_else(|| "(No changelog for this release)".to_string());
            window::create_updater_window(&app, update.version.clone(), changelog);
            let state = app.state::<PendingUpdate>();
            *state.0.lock().await = Some(update);
        }
        None => {
            window::create_main_window(&app);
        }
    }
}

#[tauri::command]
pub(crate) async fn updater_approve_update(app: AppHandle) -> Result<(), String> {
    let update = {
        let state = app.state::<PendingUpdate>();
        let mut guard = state.0.lock().await;
        guard.take()
    }
    .ok_or_else(|| "No pending update available".to_string())?;

    let mut downloaded: usize = 0;

    let _ = app.emit("update-starting", "");
    update
        .download_and_install(
            |chunk_length, content_length| {
                downloaded += chunk_length;
                let _ = app.emit(
                    "update-progress",
                    format!("{}:{}", content_length.unwrap_or(0), downloaded),
                );
            },
            || {
                let _ = app.emit("update-finishing", "");
            },
        )
        .await
        .map_err(|e| e.to_string())?;

    let _ = app.emit("update-done", "");
    app.restart();
}

#[tauri::command]
pub(crate) async fn updater_skip_update(app: AppHandle) {
    window::create_main_window(&app);
}
