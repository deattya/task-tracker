use crate::db::Db;
use crate::models::{Folder, Note, Project, Task};
use chrono::Utc;
use rusqlite::{params, OptionalExtension};
use tauri::{AppHandle, State};
use tauri_plugin_notification::NotificationExt;
use uuid::Uuid;

fn now() -> String {
    Utc::now().to_rfc3339()
}

// ---------- Projects ----------

#[tauri::command]
pub fn list_projects(db: State<Db>) -> Result<Vec<Project>, String> {
    let conn = db.0.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, stage, color, created_at, updated_at, description FROM projects WHERE deleted = 0 ORDER BY updated_at DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |r| {
            Ok(Project {
                id: r.get(0)?,
                name: r.get(1)?,
                stage: r.get(2)?,
                color: r.get(3)?,
                created_at: r.get(4)?,
                updated_at: r.get(5)?,
                description: r.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.filter_map(|r| r.ok()).collect())
}

#[tauri::command]
pub fn upsert_project(db: State<Db>, project: Project) -> Result<Project, String> {
    let conn = db.0.lock().unwrap();
    let ts = now();
    conn.execute(
        "INSERT INTO projects (id, name, stage, color, created_at, updated_at, description)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET name=?2, stage=?3, color=?4, updated_at=?5, description=?6",
        params![project.id, project.name, project.stage, project.color, ts, project.description],
    )
    .map_err(|e| e.to_string())?;
    Ok(Project { updated_at: ts, ..project })
}

#[tauri::command]
pub fn delete_project(db: State<Db>, id: String) -> Result<(), String> {
    let conn = db.0.lock().unwrap();
    conn.execute(
        "UPDATE projects SET deleted = 1, updated_at = ?2 WHERE id = ?1",
        params![id, now()],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- Tasks (also used for project sub-items / checklist) ----------

#[tauri::command]
pub fn list_tasks(db: State<Db>, project_id: Option<String>) -> Result<Vec<Task>, String> {
    let conn = db.0.lock().unwrap();
    let sql = "SELECT id, project_id, parent_id, title, notes, done, priority, due_at, reminder_at, position, created_at, updated_at, deleted, image
               FROM tasks WHERE deleted = 0 AND (?1 IS NULL OR project_id = ?1)
               AND (project_id IS NULL OR project_id IN (SELECT id FROM projects WHERE deleted = 0))
               ORDER BY position ASC, created_at ASC";
    let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![project_id], |r| {
            Ok(Task {
                id: r.get(0)?,
                project_id: r.get(1)?,
                parent_id: r.get(2)?,
                title: r.get(3)?,
                notes: r.get(4)?,
                done: r.get::<_, i64>(5)? != 0,
                priority: r.get(6)?,
                due_at: r.get(7)?,
                reminder_at: r.get(8)?,
                position: r.get(9)?,
                created_at: r.get(10)?,
                updated_at: r.get(11)?,
                deleted: r.get::<_, i64>(12)? != 0,
                image: r.get(13)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.filter_map(|r| r.ok()).collect())
}

#[tauri::command]
pub fn add_task(
    db: State<Db>,
    title: String,
    project_id: Option<String>,
    parent_id: Option<String>,
) -> Result<Task, String> {
    let conn = db.0.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let ts = now();
    conn.execute(
        "INSERT INTO tasks (id, project_id, parent_id, title, notes, done, priority, due_at, reminder_at, position, created_at, updated_at, deleted)
         VALUES (?1, ?2, ?3, ?4, NULL, 0, 0, NULL, NULL, 0, ?5, ?5, 0)",
        params![id, project_id, parent_id, title, ts],
    )
    .map_err(|e| e.to_string())?;

    Ok(Task {
        id,
        project_id,
        parent_id,
        title,
        notes: None,
        image: None,
        done: false,
        priority: 0,
        due_at: None,
        reminder_at: None,
        position: 0,
        created_at: ts.clone(),
        updated_at: ts,
        deleted: false,
    })
}

#[tauri::command]
pub fn update_task(db: State<Db>, task: Task) -> Result<(), String> {
    let conn = db.0.lock().unwrap();
    conn.execute(
        "UPDATE tasks SET project_id=?2, parent_id=?3, title=?4, notes=?5, done=?6,
         priority=?7, due_at=?8, reminder_at=?9, reminder_fired = CASE WHEN ?9 IS NOT reminder_at THEN 0 ELSE reminder_fired END,
         position=?10, updated_at=?11, image=?12, created_at=?13
         WHERE id=?1",
        params![
            task.id,
            task.project_id,
            task.parent_id,
            task.title,
            task.notes,
            task.done as i64,
            task.priority,
            task.due_at,
            task.reminder_at,
            task.position,
            now(),
            task.image,
            task.created_at
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Insert-or-update used both by the edit form (existing id) and by the
/// sync client when merging rows pulled from the server (id may or may
/// not already exist locally).
#[tauri::command]
pub fn upsert_task(db: State<Db>, task: Task) -> Result<(), String> {
    let conn = db.0.lock().unwrap();
    conn.execute(
        "INSERT INTO tasks (id, project_id, parent_id, title, notes, done, priority, due_at, reminder_at, position, created_at, updated_at, deleted, image)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
         ON CONFLICT(id) DO UPDATE SET
           project_id=excluded.project_id, parent_id=excluded.parent_id, title=excluded.title,
           notes=excluded.notes, done=excluded.done, priority=excluded.priority,
           due_at=excluded.due_at, reminder_at=excluded.reminder_at,
           position=excluded.position, updated_at=excluded.updated_at, deleted=excluded.deleted, image=excluded.image
         WHERE excluded.updated_at > tasks.updated_at",
        params![
            task.id,
            task.project_id,
            task.parent_id,
            task.title,
            task.notes,
            task.done as i64,
            task.priority,
            task.due_at,
            task.reminder_at,
            task.position,
            task.created_at,
            task.updated_at,
            task.deleted as i64,
            task.image,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_task(db: State<Db>, id: String) -> Result<(), String> {
    let conn = db.0.lock().unwrap();
    conn.execute(
        "UPDATE tasks SET deleted = 1, updated_at = ?2 WHERE id = ?1",
        params![id, now()],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- Folders ----------

#[tauri::command]
pub fn list_folders(db: State<Db>) -> Result<Vec<Folder>, String> {
    let conn = db.0.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, color, position, created_at, updated_at FROM folders WHERE deleted = 0 ORDER BY position ASC, created_at ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |r| {
            Ok(Folder {
                id: r.get(0)?,
                name: r.get(1)?,
                color: r.get(2)?,
                position: r.get(3)?,
                created_at: r.get(4)?,
                updated_at: r.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.filter_map(|r| r.ok()).collect())
}

#[tauri::command]
pub fn upsert_folder(db: State<Db>, folder: Folder) -> Result<Folder, String> {
    let conn = db.0.lock().unwrap();
    let ts = now();
    conn.execute(
        "INSERT INTO folders (id, name, color, position, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5)
         ON CONFLICT(id) DO UPDATE SET name=?2, color=?3, position=?4, updated_at=?5",
        params![folder.id, folder.name, folder.color, folder.position, ts],
    )
    .map_err(|e| e.to_string())?;
    Ok(Folder { updated_at: ts, ..folder })
}

#[tauri::command]
pub fn delete_folder(db: State<Db>, id: String) -> Result<(), String> {
    let conn = db.0.lock().unwrap();
    conn.execute(
        "UPDATE folders SET deleted = 1, updated_at = ?2 WHERE id = ?1",
        params![id, now()],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(serde::Serialize)]
pub struct TrashItem {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub updated_at: String,
}

#[tauri::command]
pub fn list_trash(db: State<Db>) -> Result<Vec<TrashItem>, String> {
    let conn = db.0.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT id, 'task', title, updated_at FROM tasks WHERE deleted=1
         UNION ALL SELECT id, 'project', name, updated_at FROM projects WHERE deleted=1
         UNION ALL SELECT id, 'note', COALESCE(NULLIF(title,''),substr(body,1,60)), updated_at FROM notes WHERE deleted=1
         UNION ALL SELECT id, 'folder', name, updated_at FROM folders WHERE deleted=1
         ORDER BY updated_at DESC"
    ).map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |r| Ok(TrashItem {
        id: r.get(0)?, kind: r.get(1)?, title: r.get(2)?, updated_at: r.get(3)?,
    })).map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn restore_trash(db: State<Db>, kind: String, id: String) -> Result<(), String> {
    let sql = match kind.as_str() {
        "task" => "UPDATE tasks SET deleted=0, updated_at=?2 WHERE id=?1",
        "project" => "UPDATE projects SET deleted=0, updated_at=?2 WHERE id=?1",
        "note" => "UPDATE notes SET deleted=0, updated_at=?2 WHERE id=?1",
        "folder" => "UPDATE folders SET deleted=0, updated_at=?2 WHERE id=?1",
        _ => return Err("Неизвестный тип записи".into()),
    };
    db.0.lock().unwrap().execute(sql, params![id, now()]).map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- Notes ----------

#[tauri::command]
pub fn list_notes(db: State<Db>, folder_id: Option<String>) -> Result<Vec<Note>, String> {
    let conn = db.0.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, kind, folder_id, title, body, source, tags, created_at, updated_at, deleted, project_id
             FROM notes WHERE deleted = 0 AND (?1 IS NULL OR folder_id = ?1) ORDER BY updated_at DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![folder_id], |r| {
            Ok(Note {
                id: r.get(0)?,
                kind: r.get(1)?,
                folder_id: r.get(2)?,
                title: r.get(3)?,
                body: r.get(4)?,
                source: r.get(5)?,
                tags: r.get(6)?,
                created_at: r.get(7)?,
                updated_at: r.get(8)?,
                deleted: r.get::<_, i64>(9)? != 0,
                project_id: r.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.filter_map(|r| r.ok()).collect())
}

#[tauri::command]
pub fn upsert_note(db: State<Db>, note: Note) -> Result<Note, String> {
    let conn = db.0.lock().unwrap();
    let ts = now();
    let existing: Option<String> = conn
        .query_row("SELECT id FROM notes WHERE id = ?1", params![note.id], |r| r.get(0))
        .optional()
        .map_err(|e| e.to_string())?;

    if existing.is_some() {
        conn.execute(
            "UPDATE notes SET kind=?2, folder_id=?3, title=?4, body=?5, source=?6, tags=?7, updated_at=?8, project_id=?9 WHERE id=?1",
            params![note.id, note.kind, note.folder_id, note.title, note.body, note.source, note.tags, ts, note.project_id],
        )
    } else {
        conn.execute(
            "INSERT INTO notes (id, kind, folder_id, title, body, source, tags, created_at, updated_at, deleted, project_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 0, ?9)",
            params![note.id, note.kind, note.folder_id, note.title, note.body, note.source, note.tags, ts, note.project_id],
        )
    }
    .map_err(|e| e.to_string())?;

    Ok(Note { updated_at: ts, ..note })
}

#[tauri::command]
pub fn delete_note(db: State<Db>, id: String) -> Result<(), String> {
    let conn = db.0.lock().unwrap();
    conn.execute(
        "UPDATE notes SET deleted = 1, updated_at = ?2 WHERE id = ?1",
        params![id, now()],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- Misc ----------

/// Used by the Settings screen's "Проверить уведомления" button so the
/// user can confirm notifications are allowed/working without waiting
/// for a real reminder to come due.
#[tauri::command]
pub fn test_notification(app: AppHandle) -> Result<(), String> {
    app.notification()
        .builder()
        .title("Task Tracker")
        .body("Уведомления работают ✅")
        .show()
        .map_err(|e| e.to_string())
}

// ---------- Global search across tasks / projects / notes ----------

#[derive(serde::Serialize)]
pub struct SearchResult {
    pub kind: String, // "task" | "project" | "note"
    pub id: String,
    pub title: String,
    pub snippet: String,
}

#[tauri::command]
pub fn search_all(db: State<Db>, query: String) -> Result<Vec<SearchResult>, String> {
    let conn = db.0.lock().unwrap();
    let like = format!("%{}%", query);
    let mut out = Vec::new();

    let mut stmt = conn
        .prepare("SELECT id, title FROM tasks WHERE deleted = 0 AND title LIKE ?1 LIMIT 25")
        .map_err(|e| e.to_string())?;
    for r in stmt
        .query_map(params![like], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map_err(|e| e.to_string())?
    {
        if let Ok((id, title)) = r {
            out.push(SearchResult { kind: "task".into(), id, title: title.clone(), snippet: title });
        }
    }

    let mut stmt = conn
        .prepare("SELECT id, name FROM projects WHERE deleted = 0 AND name LIKE ?1 LIMIT 25")
        .map_err(|e| e.to_string())?;
    for r in stmt
        .query_map(params![like], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map_err(|e| e.to_string())?
    {
        if let Ok((id, name)) = r {
            out.push(SearchResult { kind: "project".into(), id, title: name.clone(), snippet: name });
        }
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, COALESCE(title, substr(body,1,60)), substr(body,1,140) FROM notes
             WHERE deleted = 0 AND (title LIKE ?1 OR body LIKE ?1 OR source LIKE ?1) LIMIT 25",
        )
        .map_err(|e| e.to_string())?;
    for r in stmt
        .query_map(params![like], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))
        })
        .map_err(|e| e.to_string())?
    {
        if let Ok((id, title, snippet)) = r {
            out.push(SearchResult { kind: "note".into(), id, title, snippet });
        }
    }

    Ok(out)
}
