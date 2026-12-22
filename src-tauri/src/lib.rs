mod archive;
mod checksum;
mod download;
mod game;
mod signature;
mod storage;
#[cfg(not(debug_assertions))]
mod updater;
mod window;

#[cfg(not(debug_assertions))]
use tauri::Manager;
use tauri_plugin_window_state::StateFlags;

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
            if let Some(window) = tauri::Manager::get_webview_window(app, "main") {
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            download::download,
            game::launch_game,
            game::folder_size,
            signature::verify_signature,
            download::cancel_download,
            storage::move_game_data,
            game::open_game_folder,
            game::remove_stale_executable,
            #[cfg(not(debug_assertions))]
            updater::updater_approve_update,
            #[cfg(not(debug_assertions))]
            updater::updater_skip_update,
            window::navigate_window
        ])
        .setup(|app| {
            #[cfg(not(debug_assertions))]
            app.manage(updater::PendingUpdate::default());

            storage::init(app.handle());
            let app_handle = app.handle().clone();

            #[cfg(debug_assertions)]
            window::create_main_window(&app_handle);
            #[cfg(not(debug_assertions))]
            tauri::async_runtime::spawn(updater::check_for_update(app_handle));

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
