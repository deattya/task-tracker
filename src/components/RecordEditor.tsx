import { useRef, useState } from "react";
import { api } from "../lib/api";
import { useProjects } from "../hooks/useProjects";
import { useFolders } from "../hooks/useFolders";
import { renderMarkdown } from "../lib/markdown";
import { FormatToolbar } from "./FormatToolbar";
import { ShareMenu } from "./ShareMenu";
import { STAGES, type Task, type Note, type Project } from "../types";
import type { EditorRequest } from "./WorkspaceViews";

function localParts(value?: string | null) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: "", time: "" };
  const pad = (n: number) => String(n).padStart(2, "0");
  return { day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}
function iso(day: string, time: string) {
  const d = new Date(`${day}T${time || "09:00"}`);
  return day && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
}
export function RecordEditor({ request, onSaved, onClose, onDirty }: {
  request: EditorRequest; onSaved: () => void; onClose: () => void; onDirty: () => void;
}) {
  const { projects } = useProjects();
  const { folders } = useFolders();
  const task = request.kind === "task" ? request.record : undefined;
  const project = request.kind === "project" ? request.record : undefined;
  const note = request.kind === "note" ? request.record : undefined;
  const now = useRef(new Date().toISOString()).current;
  const created = localParts(task?.created_at || now);
  const due = localParts(task?.due_at);
  const [title, setTitle] = useState(task?.title || project?.name || note?.title || "");
  const [description, setDescription] = useState(project?.description || "");
  const [stage, setStage] = useState(project?.stage || "idea");
  const [createdDay, setCreatedDay] = useState(created.day);
  const [createdTime, setCreatedTime] = useState(created.time);
  const [dueDay, setDueDay] = useState(due.day);
  const [dueTime, setDueTime] = useState(due.time || "09:00");
  const [priority, setPriority] = useState(task?.priority ?? 0);
  const [image, setImage] = useState(task?.image || "");
  const [projectLinked, setProjectLinked] = useState(!!(task?.project_id || note?.project_id || ("projectId" in request && request.projectId)));
  const [projectId, setProjectId] = useState(task?.project_id || note?.project_id || ("projectId" in request ? request.projectId : "") || "");
  const [remind, setRemind] = useState(!!task?.reminder_at);
  const [body, setBody] = useState(note?.body || "");
  const [source, setSource] = useState(note?.source || "");
  const [folderId, setFolderId] = useState(note?.folder_id || (request.kind === "note" ? request.folderId : "") || "");
  const [preview, setPreview] = useState(false);
  const [tableCols, setTableCols] = useState(2);
  const [tableRows, setTableRows] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const changed = (fn: () => void) => { fn(); onDirty(); };
  async function save() {
    if (!title.trim() && request.kind !== "note") { setError("Введите название."); return; }
    if (request.kind === "note" && !body.trim()) { setError("Введите текст заметки."); return; }
    if (projectLinked && !projectId && request.kind !== "project") { setError("Выберите проект."); return; }
    if (request.kind === "task" && (!createdDay || (remind && !dueDay))) { setError("Укажите дату добавления и дату для напоминания."); return; }
    setBusy(true); setError("");
    try {
      if (request.kind === "task") {
        const deadline = iso(dueDay, dueTime);
        const data: Task = { id: task?.id || crypto.randomUUID(), title: title.trim(), project_id: projectLinked ? projectId : null,
          parent_id: task?.parent_id || null, notes: task?.notes || null, image: image || null, done: task?.done || false,
          priority, due_at: deadline, reminder_at: remind ? deadline : null, position: task?.position || 0,
          created_at: iso(createdDay, createdTime) || now, updated_at: new Date().toISOString(), deleted: false };
        if (task) await api.updateTask(data); else await api.upsertTask(data);
      } else if (request.kind === "project") {
        const data: Project = { id: project?.id || crypto.randomUUID(), name: title.trim(), description: description.trim(),
          stage, color: project?.color || null, created_at: project?.created_at || now, updated_at: now };
        await api.upsertProject(data);
      } else {
        const data: Note = { id: note?.id || crypto.randomUUID(), kind: note?.kind || "note", title: title.trim() || null,
          body: body.trim(), source: source.trim() || null, folder_id: folderId || null, project_id: projectLinked ? projectId : null,
          tags: note?.tags || null, created_at: note?.created_at || now, updated_at: new Date().toISOString(), deleted: false };
        await api.upsertNote(data);
      }
      onSaved();
    } catch (e) { setError(`Не удалось сохранить: ${String(e)}`); }
    finally { setBusy(false); }
  }
  function insertTable() {
    const el = textRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const row = (values: string[]) => "| " + values.join(" | ") + " |";
    const columns = Array.from({ length: tableCols }, (_, i) => `Столбец ${i + 1}`);
    const table = "\n\n" + [row(columns), row(columns.map(() => "---")),
      ...Array.from({ length: tableRows - 1 }, () => row(columns.map(() => " ")))].join("\n") + "\n\n";
    changed(() => setBody(body.slice(0, start) + table + body.slice(end)));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + table.length, start + table.length); });
  }
  return <form className="record-editor" onChangeCapture={onDirty} onSubmit={e => { e.preventDefault(); void save(); }}>
    <div className="view-actions"><div><span className="overline">РЕДАКТОР</span><h2>
      {request.kind === "task" ? (task ? "Изменить задачу" : "Новая задача") :
        request.kind === "project" ? (project ? "Изменить проект" : "Новый проект") : (note ? "Изменить заметку" : "Новая заметка")}
    </h2></div><div className="row-actions"><button type="button" className="glass-quiet" onClick={onClose}>Закрыть</button>
      <button className="glass-primary" disabled={busy} type="submit">{busy ? "Сохранение…" : "Сохранить"}</button></div></div>
    <div className="editor-surface">
      <label className="editor-label">Название<input className="large-input" placeholder={request.kind === "note" ? "Без названия" : "Введите название"} value={title} onChange={e => setTitle(e.target.value)}/></label>
      {request.kind === "task" && <>
        <div className="field-grid">
          <label className="editor-label">Дата добавления<input type="date" value={createdDay} onChange={e => setCreatedDay(e.target.value)}/></label>
          <label className="editor-label">Время добавления<input type="time" value={createdTime} onChange={e => setCreatedTime(e.target.value)}/></label>
          <label className="editor-label">Срок<input type="date" value={dueDay} onChange={e => setDueDay(e.target.value)}/></label>
          <label className="editor-label">Время срока<input type="time" value={dueTime} onChange={e => setDueTime(e.target.value)}/></label>
        </div>
        <label className="check-label"><input type="checkbox" checked={remind} onChange={e => setRemind(e.target.checked)}/>Напомнить в указанное время</label>
        <label className="editor-label">Приоритет<select value={priority} onChange={e => setPriority(Number(e.target.value))}>
          <option value={0}>Низкий</option><option value={1}>Средний</option><option value={2}>Высокий</option></select></label>
        <label className="editor-label">Изображение<input type="file" accept="image/*" onChange={e => {
          const file = e.target.files?.[0]; if (!file) return;
          if (file.size > 3 * 1024 * 1024) { setError("Изображение должно быть меньше 3 МБ."); return; }
          const reader = new FileReader(); reader.onload = () => { setImage(String(reader.result)); setError(""); onDirty(); };
          reader.onerror = () => setError("Не удалось прочитать изображение."); reader.readAsDataURL(file);
        }}/></label>
        {image && <div className="image-preview"><img src={image} alt="Изображение задачи"/><button type="button" className="glass-quiet" onClick={() => changed(() => setImage(""))}>Убрать изображение</button></div>}
      </>}
      {request.kind === "project" && <>
        <label className="editor-label">Описание<textarea rows={5} placeholder="Цель и детали проекта" value={description} onChange={e => setDescription(e.target.value)}/></label>
        <label className="editor-label">Статус<select value={stage} onChange={e => setStage(e.target.value)}>{STAGES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
      </>}
      {request.kind !== "project" && <>
        <label className="check-label"><input type="checkbox" checked={projectLinked} onChange={e => setProjectLinked(e.target.checked)}/>⚑ Связать с проектом</label>
        {projectLinked && <label className="editor-label">Проект<select value={projectId} onChange={e => setProjectId(e.target.value)}>
          <option value="">Выберите проект</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      </>}
      {request.kind === "note" && <>
        <label className="editor-label">Папка<select value={folderId} onChange={e => setFolderId(e.target.value)}>
          <option value="">Без папки</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <div className="notes-editor-head"><strong>Текст заметки</strong><div className="filter-pills">
          <button type="button" className={!preview ? "selected" : ""} onClick={() => setPreview(false)}>Редактор</button>
          <button type="button" className={preview ? "selected" : ""} onClick={() => setPreview(true)}>Просмотр</button></div></div>
        {preview ? <div className="markdown-preview" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }}/> : <>
          <div className="notes-toolbar"><FormatToolbar textareaRef={textRef} value={body} onChange={v => changed(() => setBody(v))}/>
            <div className="table-options">
              <label>Столбцы <input type="number" min={2} max={8} value={tableCols} onChange={e => setTableCols(Math.max(2, Math.min(8, Number(e.target.value) || 2)))}/></label>
              <label>Строки <input type="number" min={2} max={20} value={tableRows} onChange={e => setTableRows(Math.max(2, Math.min(20, Number(e.target.value) || 2)))}/></label>
              <button type="button" className="glass-quiet" onClick={insertTable}>▦ Вставить таблицу</button>
            </div>
          </div>
          <textarea ref={textRef} className="note-textarea" placeholder="Пишите здесь. Выделите текст для форматирования." value={body} onChange={e => setBody(e.target.value)} rows={12}/>
        </>}
        <label className="editor-label">Источник<input value={source} onChange={e => setSource(e.target.value)} placeholder="Необязательно"/></label>
        {body.trim() && <div className="share-line"><span>Поделиться заметкой</span><ShareMenu note={{
          id: note?.id || "", kind: "note", title: title || null, body, source: source || null,
          created_at: now, updated_at: now, deleted: false,
        }}/></div>}
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </form>;
}
