use crate::db::Db;
use chrono::Utc;
use rusqlite::params;
use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;

/// Polls the tasks table every 30s for due reminders and fires a native
/// Windows/macOS/Linux notification, marking them as fired so they are
/// not repeated.
pub fn start_reminder_loop(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(30)).await;
            if let Err(e) = check_due(&app) {
                eprintln!("reminder check failed: {e}");
            }
        }
    });
}

fn check_due(app: &AppHandle) -> rusqlite::Result<()> {
    let db = app.state::<Db>();
    let conn = db.0.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    let mut stmt = conn.prepare(
        "SELECT id, title FROM tasks
         WHERE deleted = 0 AND done = 0
           AND reminder_at IS NOT NULL
           AND reminder_at <= ?1
           AND reminder_fired = 0",
    )?;
    let due: Vec<(String, String)> = stmt
        .query_map(params![now], |row| Ok((row.get(0)?, row.get(1)?)))?
        .filter_map(|r| r.ok())
        .collect();
    drop(stmt);

    for (id, title) in due {
        let _ = app
            .notification()
            .builder()
            .title("Напоминание о задаче")
            .body(&title)
            .show();

        conn.execute(
            "UPDATE tasks SET reminder_fired = 1 WHERE id = ?1",
            params![id],
        )?;
    }

    Ok(())
}
