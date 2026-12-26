use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Project {
    pub id: String,
    pub name: String,
    /// e.g. "idea" | "in_progress" | "paused" | "review" | "done"
    pub stage: String,
    pub color: Option<String>,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Task {
    pub id: String,
    pub project_id: Option<String>,
    pub parent_id: Option<String>, // for subtasks / checklist items
    pub title: String,
    pub notes: Option<String>,
    pub image: Option<String>,
    pub done: bool,
    pub priority: i64, // 0 low - 2 high
    pub due_at: Option<String>,
    pub reminder_at: Option<String>,
    pub position: i64,
    pub created_at: String,
    pub updated_at: String,
    pub deleted: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Folder {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub position: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Note {
    pub id: String,
    /// kept for backwards compatibility with older databases; the UI no
    /// longer distinguishes "note" vs "quote" as separate sections.
    pub kind: String,
    pub folder_id: Option<String>,
    pub project_id: Option<String>,
    pub title: Option<String>,
    pub body: String,
    /// optional attribution (author/book) — useful for any note, not just quotes
    pub source: Option<String>,
    pub tags: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub deleted: bool,
}
