import { useState } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { Icon } from "./components/Icon";
import { TasksView, ProjectsView, NotesView, TrashView, type EditorRequest } from "./components/WorkspaceViews";
import { RecordEditor } from "./components/RecordEditor";
import { SettingsPanel } from "./components/SettingsPanel";
import { api } from "./lib/api";
import type { SearchResult } from "./types";
import "./workspace.css";

export type View = "tasks" | "projects" | "notes" | "settings" | "trash";
const labels: Record<View, string> = { tasks: "Задачи", projects: "Проекты", notes: "Заметки", settings: "Настройки", trash: "Корзина" };
const primary: View[] = ["tasks", "projects", "notes"];
type Tab = { key: string; request: EditorRequest; dirty: boolean; returnTo: View };
const editorLabel = (r: EditorRequest) => r.record ? r.kind === "project" ? r.record.name : r.record.title || "Заметка" :
  r.kind === "task" ? "Новая задача" : r.kind === "project" ? "Новый проект" : "Новая заметка";

export default function App() {
  const [active, setActive] = useState<string>("tasks");
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchError, setSearchError] = useState("");
  const base = (Object.keys(labels) as View[]).includes(active as View) ? active as View : null;
  function open(request: EditorRequest) {
    const key = request.record ? `${request.kind}-${request.record.id}` : `${request.kind}-${crypto.randomUUID()}`;
    const existing = request.record && tabs.find(t => t.key === key);
    if (!existing) setTabs(prev => [...prev, { key, request, dirty: false, returnTo: base || (request.kind === "task" ? "tasks" : request.kind === "project" ? "projects" : "notes") }]);
    setActive(key);
  }
  async function close(key: string, saved = false) {
    const tab = tabs.find(t => t.key === key);
    if (!tab) return;
    if (!saved && tab.dirty && !await ask("Закрыть вкладку без сохранения?", { title: "Несохранённые изменения", kind: "warning" })) return;
    setTabs(prev => prev.filter(t => t.key !== key));
    if (active === key) setActive(tab.returnTo);
    if (saved) setRevision(n => n + 1);
  }
  async function search() {
    if (!query.trim()) return;
    try { setResults(await api.searchAll(query.trim())); setSearchError(""); }
    catch { setSearchError("Не удалось выполнить поиск"); }
  }
  async function selectResult(r: SearchResult) {
    try {
      if (r.kind === "task") { const record = (await api.listTasks()).find(t => t.id === r.id); if (record) open({ kind: "task", record }); }
      if (r.kind === "project") { const record = (await api.listProjects()).find(p => p.id === r.id); if (record) open({ kind: "project", record }); }
      if (r.kind === "note") { const record = (await api.listNotes()).find(n => n.id === r.id); if (record) open({ kind: "note", record }); }
      setResults([]); setQuery("");
    } catch { setSearchError("Не удалось открыть запись"); }
  }
  return <div className="workspace-shell">
    <main className="workspace-main">
      <header className="workspace-top"><div className="workspace-brand"><span className="workspace-logo"><Icon name="brand" size={21}/></span><h1>{base ? labels[base] : "Редактор"}</h1></div>
        <form className="workspace-search" onSubmit={e => { e.preventDefault(); void search(); }}>
          <Icon name="search" size={18}/><input aria-label="Поиск" placeholder="Поиск и Enter" value={query} onChange={e => { setQuery(e.target.value); setResults([]); setSearchError(""); }}/>
          {(results.length > 0 || searchError) && <div className="workspace-results">{searchError || results.map(r => <button type="button" key={r.kind + r.id} onClick={() => selectResult(r)}>{r.title}</button>)}</div>}
        </form>
      </header>
      {tabs.length > 0 && <div className="editor-tabs" aria-label="Открытые вкладки">
        {tabs.map(t => <div className={active === t.key ? "editor-tab active" : "editor-tab"} key={t.key}>
          <button onClick={() => setActive(t.key)}>{editorLabel(t.request)}{t.dirty ? " •" : ""}</button>
          <button aria-label="Закрыть вкладку" onClick={() => close(t.key)}>×</button></div>)}
      </div>}
      <div className="workspace-content" key={revision} hidden={!base}>
        {active === "tasks" && <TasksView open={open}/>}
        {active === "projects" && <ProjectsView open={open}/>}
        {active === "notes" && <NotesView open={open}/>}
        {active === "trash" && <TrashView/>}
        {active === "settings" && <SettingsPanel/>}
      </div>
      <div className="workspace-content editor-content" hidden={!!base}>
        {tabs.map(t => <div key={t.key} hidden={active !== t.key}><RecordEditor request={t.request}
          onDirty={() => setTabs(prev => prev.map(item => item.key === t.key && !item.dirty ? { ...item, dirty: true } : item))}
          onClose={() => close(t.key)} onSaved={() => close(t.key, true)}/></div>)}
      </div>
    </main>
    <nav className="workspace-bottom-nav" aria-label="Основная навигация">
      {[...primary, "trash", "settings"] .map(v => <button key={v} className={active === v ? "active" : ""}
        aria-current={active === v ? "page" : undefined} onClick={() => setActive(v)}>
        {v === "trash" ? <span className="trash-symbol">▤</span> : <Icon name={v} size={20}/>}
        {labels[v as View]}</button>)}
    </nav>
  </div>;
}
