use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

#[cfg(not(debug_assertions))]
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};

pub(crate) fn create_main_window(app: &AppHandle) -> WebviewWindow {
    let mut builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("/main".into()))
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
    let window = builder.build().expect("failed to build main window");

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
pub(crate) fn create_updater_window(
    app: &AppHandle,
    version_name: String,
    changelog: String,
) -> WebviewWindow {
    let mut query = Url::parse("http://localhost").expect("static base url is valid");
    query
        .query_pairs_mut()
        .append_pair("version", &version_name)
        .append_pair("changelog", &URL_SAFE_NO_PAD.encode(changelog));
    let path = format!("/updater/ask?{}", query.query().unwrap_or_default());

    let mut builder = WebviewWindowBuilder::new(app, "updater", WebviewUrl::App(path.into()))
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

    let window = builder.build().expect("failed to build updater window");

    let app_handle = app.clone();
    window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { .. } = event {
            app_handle.exit(0);
        }
    });

    window
}

#[tauri::command]
pub(crate) fn navigate_window(app: AppHandle, label: String, url: String) -> Result<(), String> {
    let win = app
        .get_webview_window(&label)
        .ok_or_else(|| format!("Unable to find Window: {}", label))?;
    let url: Url = url.parse().map_err(|e| format!("Invalid URL: {}", e))?;
    win.navigate(url).map_err(|e| e.to_string())
}
