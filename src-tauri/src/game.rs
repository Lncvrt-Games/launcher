use crate::storage::data_dir;
use std::fs;
use std::path::Path;
use std::process::Command;
use tauri::AppHandle;
use tauri_plugin_os::platform;

#[cfg(any(target_os = "windows", target_os = "linux"))]
use sysinfo::System;

#[cfg(any(target_os = "windows", target_os = "linux"))]
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

fn dir_size(path: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(path) else {
        return 0;
    };
    entries
        .flatten()
        .map(|entry| match entry.metadata() {
            Ok(m) if m.is_file() => m.len(),
            Ok(m) if m.is_dir() => dir_size(&entry.path()),
            _ => 0,
        })
        .sum()
}

#[cfg(any(target_os = "windows", target_os = "linux"))]
fn is_running_by_path(path: &Path) -> bool {
    let Ok(sys) = System::new_all() else {
        return false;
    };
    let Ok(target) = path.canonicalize() else {
        return false;
    };
    sys.processes().values().any(|proc| {
        proc.exe()
            .and_then(|exe| exe.canonicalize().ok())
            .is_some_and(|exe| exe == target)
    })
}

#[tauri::command]
pub(crate) fn folder_size(app: AppHandle, version: String) -> String {
    let Ok(base) = data_dir(&app) else {
        return "-1".into();
    };
    let path = base.join("game").join(&version);
    if path.is_dir() {
        dir_size(&path).to_string()
    } else {
        "-1".into()
    }
}

#[allow(unused_variables)]
#[tauri::command]
pub(crate) fn launch_game(
    app: AppHandle,
    name: String,
    executable: String,
    display_name: String,
    use_wine: bool,
    wine_command: String,
) {
    let Ok(base) = data_dir(&app) else {
        return;
    };
    let game_folder = base.join("game").join(&name);
    if !game_folder.exists() {
        return;
    }
    let exe_path = game_folder.join(&executable);

    #[cfg(any(target_os = "windows", target_os = "linux"))]
    {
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
            let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".to_string());

            if let Err(e) = Command::new(shell)
                .arg("-c")
                .arg(cmd)
                .current_dir(&game_folder)
                .spawn()
            {
                eprintln!("Failed to launch game with Wine: {}", e);
                app.dialog()
                    .message(format!(
                        "{} failed to launch with Wine\n\n{}",
                        display_name, e
                    ))
                    .kind(MessageDialogKind::Error)
                    .title("Failed to launch")
                    .show(|_| {});
            }
            return;
        }
    }

    let bepinex_folder = game_folder.join("BepInEx");
    let spawned =
        if platform() == "macos" && !bepinex_folder.exists() && executable.ends_with(".app") {
            Command::new("open")
                .arg(&executable)
                .current_dir(&game_folder)
                .spawn()
        } else if (platform() == "macos" || platform() == "linux") && bepinex_folder.exists() {
            Command::new(game_folder.join("run_bepinex.sh"))
                .arg(&executable)
                .current_dir(&game_folder)
                .spawn()
        } else {
            Command::new(&exe_path).current_dir(&game_folder).spawn()
        };
    if spawned.is_err() {
        eprintln!("Failed to launch game");
    }
}

#[tauri::command]
pub(crate) fn open_game_folder(app: AppHandle, version: String) -> Result<(), String> {
    let path = data_dir(&app)?.join("game").join(&version);
    if !path.is_dir() {
        return Err(format!("Game folder \"{}\" not found.", path.display()));
    }
    #[cfg(target_os = "macos")]
    let opener = "open";
    #[cfg(target_os = "windows")]
    let opener = "explorer";
    #[cfg(target_os = "linux")]
    let opener = "xdg-open";
    Command::new(opener)
        .arg(&path)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub(crate) fn remove_stale_executable(app: AppHandle, version: String, executable: String) -> bool {
    let Ok(dir) = data_dir(&app) else {
        return false;
    };
    fs::remove_file(dir.join("game").join(&version).join(&executable)).is_ok()
}
