pub mod storage;
use std::sync::Mutex;
use tauri::{Manager, State};
struct Database(Mutex<rusqlite::Connection>);

#[tauri::command]
fn load_state(db: State<'_, Database>) -> Result<Option<String>, String> {
    let connection = db.0.lock().map_err(|_| "Storage is unavailable")?;
    storage::load(&connection)
}
#[tauri::command]
fn save_state(db: State<'_, Database>, json: String) -> Result<(), String> {
    let connection = db.0.lock().map_err(|_| "Storage is unavailable")?;
    storage::save(&connection, &json)
}
#[tauri::command]
fn clear_state(db: State<'_, Database>) -> Result<(), String> {
    let connection = db.0.lock().map_err(|_| "Storage is unavailable")?;
    storage::clear(&connection)
}
#[tauri::command]
async fn save_result(contents: String) -> Result<bool, String> {
    if contents.len() > storage::MAX_BYTES {
        return Err("Output size limit exceeded".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = rfd::FileDialog::new()
            .set_file_name("veloraq-result.txt")
            .save_file()
        else {
            return Ok(false);
        };
        storage::write_new(&path, contents.as_bytes())?;
        Ok(true)
    })
    .await
    .map_err(|_| "Save operation failed")?
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            load_state,
            save_state,
            clear_state,
            save_result
        ])
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let db = storage::open(&dir.join("veloraq.db")).map_err(std::io::Error::other)?;
            app.manage(Database(Mutex::new(db)));
            use tauri::{
                menu::{Menu, MenuItem},
                tray::TrayIconBuilder,
            };
            let open = MenuItem::with_id(app, "open", "Veloraq", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit / Çıkış", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;
            let mut tray = TrayIconBuilder::new()
                .tooltip("Veloraq")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("Veloraq could not start; check WebView and local data directory permissions");
}
