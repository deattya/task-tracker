// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod models;
mod notifications;
mod shortcuts;
mod tray;

use db::Db;
use rusqlite::Connection;
use std::sync::Mutex;
use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir().expect("no app data dir");
            std::fs::create_dir_all(&app_data_dir).ok();
            let path = db::db_path(&app_data_dir);

            let conn = Connection::open(path).expect("failed to open sqlite db");
            db::init(&conn).expect("failed to init schema");
            app.manage(Db(Mutex::new(conn)));

            tray::setup_tray(app.handle())?;
            shortcuts::register_quick_add(app.handle())?;
            notifications::start_reminder_loop(app.handle().clone());

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_projects,
            commands::upsert_project,
            commands::delete_project,
            commands::list_tasks,
            commands::add_task,
            commands::update_task,
            commands::upsert_task,
            commands::delete_task,
            commands::list_folders,
            commands::upsert_folder,
            commands::delete_folder,
            commands::list_notes,
            commands::upsert_note,
            commands::delete_note,
            commands::list_trash,
            commands::restore_trash,
            commands::search_all,
            commands::test_notification,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
