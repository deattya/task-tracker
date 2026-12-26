use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;

pub struct Db(pub Mutex<Connection>);

pub fn db_path(app_data_dir: &PathBuf) -> PathBuf {
    app_data_dir.join("tasktracker.sqlite")
}

pub fn init(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        r#"
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS projects (
            id          TEXT PRIMARY KEY,
            name        TEXT NOT NULL,
            stage       TEXT NOT NULL DEFAULT 'idea',
            color       TEXT,
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL,
            deleted     INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id            TEXT PRIMARY KEY,
            project_id    TEXT REFERENCES projects(id) ON DELETE SET NULL,
            parent_id     TEXT REFERENCES tasks(id) ON DELETE CASCADE,
            title         TEXT NOT NULL,
            notes         TEXT,
            done          INTEGER NOT NULL DEFAULT 0,
            priority      INTEGER NOT NULL DEFAULT 0,
            due_at        TEXT,
            reminder_at   TEXT,
            reminder_fired INTEGER NOT NULL DEFAULT 0,
            position      INTEGER NOT NULL DEFAULT 0,
            created_at    TEXT NOT NULL,
            updated_at    TEXT NOT NULL,
            deleted       INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS folders (
            id          TEXT PRIMARY KEY,
            name        TEXT NOT NULL,
            color       TEXT,
            position    INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL,
            deleted     INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS notes (
            id          TEXT PRIMARY KEY,
            kind        TEXT NOT NULL DEFAULT 'note',
            folder_id   TEXT REFERENCES folders(id) ON DELETE SET NULL,
            title       TEXT,
            body        TEXT NOT NULL,
            source      TEXT,
            tags        TEXT,
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL,
            deleted     INTEGER NOT NULL DEFAULT 0
        );

        CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
        CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_id);
        CREATE INDEX IF NOT EXISTS idx_tasks_reminder ON tasks(reminder_at, reminder_fired);
        "#,
    )?;

    migrate(conn)?;
    conn.execute_batch("CREATE INDEX IF NOT EXISTS idx_notes_folder ON notes(folder_id); CREATE INDEX IF NOT EXISTS idx_notes_project ON notes(project_id);")
}

/// Lightweight, idempotent migrations for people who already have an
/// older database on disk from before `folders`/`folder_id` existed.
/// `CREATE TABLE IF NOT EXISTS` above won't add new columns to an
/// existing `notes` table, so we check for it explicitly and ALTER if
/// missing. Safe to run on every startup.
fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    let has_folder_id: bool = conn
        .prepare("SELECT 1 FROM pragma_table_info('notes') WHERE name = 'folder_id'")?
        .exists([])?;
    if !has_folder_id {
        conn.execute("ALTER TABLE notes ADD COLUMN folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL", [])?;
    }
    for (table, column, statement) in [
        ("projects", "description", "ALTER TABLE projects ADD COLUMN description TEXT"),
        ("tasks", "image", "ALTER TABLE tasks ADD COLUMN image TEXT"),
        ("notes", "project_id", "ALTER TABLE notes ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE SET NULL"),
    ] {
        let exists: bool = conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM pragma_table_info(?1) WHERE name = ?2)",
            [table, column], |row| row.get(0)
        )?;
        if !exists { conn.execute(statement, [])?; }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upgrades_existing_notes_without_losing_data() -> rusqlite::Result<()> {
        let conn = Connection::open_in_memory()?;
        conn.execute_batch(
            "CREATE TABLE notes (
                id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'note',
                title TEXT, body TEXT NOT NULL, source TEXT, tags TEXT,
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
                deleted INTEGER NOT NULL DEFAULT 0
             );
             INSERT INTO notes (id, body, created_at, updated_at)
             VALUES ('old-note', 'Existing text', '2025-01-01', '2025-01-01');"
        )?;
        init(&conn)?;
        init(&conn)?;
        let body: String = conn.query_row(
            "SELECT body FROM notes WHERE id = 'old-note'", [], |row| row.get(0)
        )?;
        assert_eq!(body, "Existing text");
        let index_exists: bool = conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'idx_notes_folder')",
            [], |row| row.get(0)
        )?;
        assert!(index_exists);
        Ok(())
    }

    #[test]
    fn initializes_fresh_database() -> rusqlite::Result<()> {
        let conn = Connection::open_in_memory()?;
        init(&conn)?;
        init(&conn)
    }
}
