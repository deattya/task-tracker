import { useEffect, useState } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { useTasks } from "../hooks/useTasks";
import { useProjects } from "../hooks/useProjects";
import { useNotes } from "../hooks/useNotes";
import { useFolders } from "../hooks/useFolders";
import { api } from "../lib/api";
import { renderMarkdown } from "../lib/markdown";
import type { Note, Project, Task, TrashItem } from "../types";

export type EditorRequest =
  | { kind: "task"; record?: Task; projectId?: string }
  | { kind: "project"; record?: Project }
  | { kind: "note"; record?: Note; projectId?: string; folderId?: string };
type OpenEditor = (request: EditorRequest) => void;
const priority = ["Низкий", "Средний", "Высокий"];
const stages: Record<string, string> = { idea: "Идея", in_progress: "В работе", paused: "На паузе", review: "На проверке", done: "Завершён" };
const date = (value?: string | null) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
async function trash(label: string, action: () => Promise<void>) {
  if (!await ask(`Переместить «${label}» в корзину?`, { title: "Подтверждение удаления", kind: "warning" })) return;
  try { await action(); } catch (e) { window.alert(`Не удалось переместить запись: ${String(e)}`); }
}

export function TasksView({ open }: { open: OpenEditor }) {
  const { tasks, loading, toggleDone, removeTask } = useTasks();
  const { projects } = useProjects();
  const [hideDone, setHideDone] = useState(false);
  const [period, setPeriod] = useState<"day" | "week" | "all">("day");
  const [error, setError] = useState("");
  const roots = tasks.filter(t => !t.parent_id);
  const periodRoots = roots.filter(t => period === "all" || Date.now() - Date.parse(t.created_at) <= (period === "day" ? 1 : 7) * 86400000);
  const shown = roots.filter(t => !hideDone || !t.done);
  const periodDone = periodRoots.filter(t => t.done).length;
  return <section className="workspace-view">
    <div className="glass-summary task-summary"><div className="progress-top">
      <div className="filter-pills">{([["day", "Сегодня"], ["week", "Неделя"], ["all", "Всё время"]] as const).map(([id, label]) =>
        <button key={id} className={period === id ? "selected" : ""} onClick={() => setPeriod(id)}>{label}</button>)}</div>
      <strong>{periodDone} / {periodRoots.length} ({periodRoots.length ? Math.round(periodDone / periodRoots.length * 100) : 0}%)</strong></div>
      <div className="summary-track"><span style={{ width: `${periodRoots.length ? periodDone / periodRoots.length * 100 : 0}%` }}/></div></div>
    <div className="view-actions task-list-actions"><label className="check-label"><input type="checkbox" checked={hideDone} onChange={e => setHideDone(e.target.checked)}/>Скрыть выполненные</label>
      <button className="glass-primary" onClick={() => open({ kind: "task" })}>＋ Добавить задачу</button></div>
    <div className="vertical-list">
      {shown.map(t => <article className={`glass-row ${t.done ? "is-done" : ""}`} key={t.id}>
        <input type="checkbox" className="task-check" aria-label={`Выполнено: ${t.title}`} checked={t.done}
          onChange={() => { toggleDone(t).catch(e => setError(String(e))); }}/>
        {t.image && <img className="task-thumbnail" src={t.image} alt=""/>}
        <button className="row-main" onClick={() => open({ kind: "task", record: t })}>
          <strong>{t.title}</strong><span className="row-meta">
            {t.project_id && <span className="tag">▧ {projects.find(p => p.id === t.project_id)?.name || "Проект"}</span>}
            <span>Добавлено {date(t.created_at)}</span>{t.due_at && <span>Срок {date(t.due_at)}</span>}
            <span className="tag">Приоритет: {priority[t.priority] || priority[0]}</span>
          </span>
        </button>
        <button className="glass-quiet" onClick={() => open({ kind: "task", record: t })}>Изменить</button>
        <button className="glass-quiet" onClick={() => trash(t.title, () => removeTask(t.id))}>В корзину</button>
      </article>)}
      {!loading && !shown.length && <p className="glass-empty">Задач пока нет. Добавьте задачу или выберите другой фильтр.</p>}
    </div>{error && <p role="alert">{error}</p>}
  </section>;
}

export function ProjectsView({ open }: { open: OpenEditor }) {
  const { projects, removeProject, loading } = useProjects();
  const { tasks } = useTasks();
  const completed = projects.filter(p => p.stage === "done").length;
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
  const shown = projects.filter(p => filter === "all" || (filter === "done" ? p.stage === "done" : p.stage !== "done"));
  return <section className="workspace-view">
    <div className="view-actions"><div><span className="overline">ОБЗОР</span><h2>Проекты</h2></div>
      <button className="glass-primary" onClick={() => open({ kind: "project" })}>＋ Создать проект</button></div>
    <div className="stat-grid">{[["Всего", projects.length], ["Текущие", projects.length - completed], ["Завершённые", completed]].map(([label, n]) =>
      <div className="glass-stat" key={label}><span>{label}</span><strong>{n}</strong></div>)}</div>
    <div className="filter-pills">{([["all", "Все"], ["active", "Текущие"], ["done", "Завершённые"]] as const).map(([id, label]) =>
      <button className={filter === id ? "selected" : ""} key={id} onClick={() => setFilter(id)}>{label}</button>)}</div>
    <div className="project-board">{Object.entries(stages).filter(([stage]) => shown.some(p => p.stage === stage)).map(([stage, label]) =>
      <section className="project-board-column" key={stage}><h3>{label} <span>{shown.filter(p => p.stage === stage).length}</span></h3>
      {shown.filter(p => p.stage === stage).map(p => {
      const related = tasks.filter(t => t.project_id === p.id && !t.parent_id);
      const count = related.filter(t => t.done).length;
      return <article className="glass-project" key={p.id}>
        <div className="project-heading"><div><span className="tag">{stages[p.stage] || p.stage}</span><h3>{p.name}</h3></div>
          <div className="row-actions"><button className="glass-quiet" onClick={() => open({ kind: "project", record: p })}>Изменить</button>
            <button className="glass-quiet" onClick={() => trash(p.name, () => removeProject(p.id))}>В корзину</button></div></div>
        {p.description && <p className="project-description">{p.description}</p>}
        <div className="project-progress"><span>{count} / {related.length} задач</span><div className="summary-track"><span style={{ width: `${related.length ? count / related.length * 100 : 0}%` }}/></div></div>
        <div className="row-actions"><button className="glass-quiet" onClick={() => open({ kind: "task", projectId: p.id })}>＋ Задача</button>
          <button className="glass-quiet" onClick={() => open({ kind: "note", projectId: p.id })}>＋ Заметка</button></div>
      </article>;
    })}</section>)}</div>{!loading && !shown.length && <p className="glass-empty">Проектов в этом списке нет.</p>}
  </section>;
}

export function NotesView({ open }: { open: OpenEditor }) {
  const { notes, loading, removeNote } = useNotes();
  const { projects } = useProjects();
  const { folders, createFolder, removeFolder } = useFolders();
  const [folder, setFolder] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [folderName, setFolderName] = useState("");
  const [addingFolder, setAddingFolder] = useState(false);
  const shown = notes.filter(n => (folder === "all" || (folder === "none" ? !n.folder_id : n.folder_id === folder)) &&
    `${n.title || ""} ${n.body}`.toLowerCase().includes(query.toLowerCase()));
  async function addFolder() {
    const name = folderName.trim();
    if (name) { try { const f = await createFolder(name); setFolder(f.id); setFolderName(""); setAddingFolder(false); } catch (e) { window.alert(String(e)); } }
  }
  return <section className="workspace-view notes-old-layout">
    <aside className="folder-rail-new">
      <button className={folder === "all" ? "selected" : ""} onClick={() => setFolder("all")}>● Все заметки</button>
      <button className={folder === "none" ? "selected" : ""} onClick={() => setFolder("none")}>○ Без папки</button>
      {folders.map(f => <div className="folder-rail-row" key={f.id}><button className={folder === f.id ? "selected" : ""} onClick={() => setFolder(f.id)}>▧ {f.name}</button>
        <button title="В корзину" aria-label={`Удалить папку ${f.name}`} onClick={() => trash(f.name, async () => { await removeFolder(f.id); if (folder === f.id) setFolder("all"); })}>×</button></div>)}
      <button onClick={() => setAddingFolder(!addingFolder)}>＋ Папка</button>
    {addingFolder && <form className="notes-filters" onSubmit={e => { e.preventDefault(); void addFolder(); }}>
      <input placeholder="Название папки" value={folderName} onChange={e => setFolderName(e.target.value)} autoFocus/>
      <button className="glass-primary">Создать</button></form>}
    </aside>
    <div className="notes-main-new">
    <div className="view-actions"><div><span className="overline">БИБЛИОТЕКА</span><h2>{shown.length} заметок</h2></div>
      <button className="glass-primary" onClick={() => open({ kind: "note", folderId: folder !== "all" && folder !== "none" ? folder : undefined })}>＋ Создать заметку</button></div>
    <div className="notes-filters"><input placeholder="Найти заметку" aria-label="Найти заметку" value={query} onChange={e => setQuery(e.target.value)}/></div>
    <div className="notes-card-grid">{shown.map(n => <article className="glass-note" key={n.id}>
      <button className="row-main" onClick={() => open({ kind: "note", record: n })}>
        <strong>{n.title || "Без названия"}</strong><span className="note-excerpt">{n.body.replace(/[#*_>|]/g, "").slice(0, 130)}</span>
        <span className="row-meta">{date(n.updated_at)} {n.project_id && <span className="tag">⚑ {projects.find(p => p.id === n.project_id)?.name || "Проект"}</span>}</span>
      </button>
      <button className="glass-quiet" onClick={() => trash(n.title || "Заметка", () => removeNote(n.id))}>В корзину</button>
    </article>)}{!loading && !shown.length && <p className="glass-empty">Заметок пока нет.</p>}</div>
    </div>
  </section>;
}

export function TrashView() {
  const [items, setItems] = useState<TrashItem[]>([]);
  const [error, setError] = useState("");
  const reload = () => api.listTrash().then(setItems).catch(e => setError(String(e)));
  useEffect(() => { void reload(); }, []);
  const labels = { task: "Задача", project: "Проект", note: "Заметка", folder: "Папка" };
  return <section className="workspace-view"><div className="view-actions"><div><span className="overline">ХРАНИЛИЩЕ</span><h2>Корзина</h2></div></div>
    <div className="vertical-list">{items.map(i => <article className="glass-row" key={i.kind + i.id}>
      <div className="row-main"><strong>{i.title}</strong><span className="row-meta">{labels[i.kind]} · {date(i.updated_at)}</span></div>
      <button className="glass-quiet" onClick={async () => { try { await api.restoreTrash(i.kind, i.id); await reload(); } catch (e) { setError(String(e)); } }}>Восстановить</button>
    </article>)}{!items.length && <p className="glass-empty">Корзина пуста.</p>}</div>{error && <p role="alert">{error}</p>}
  </section>;
}
