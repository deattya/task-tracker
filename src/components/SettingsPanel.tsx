import { useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api } from "../lib/api";
import {
  getDeviceId,
  getLastSyncAt,
  getSyncApiKey,
  getSyncUrl,
  setSyncApiKey,
  setSyncUrl,
  syncNow,
} from "../lib/sync";
import { getWidgetOpacity, setWidgetOpacity } from "../lib/widgetPrefs";

export function SettingsPanel() {
  const [syncUrl, setSyncUrlState] = useState(getSyncUrl());
  const [apiKey, setApiKeyState] = useState(getSyncApiKey());
  const [syncStatus, setSyncStatus] = useState<{ kind: "idle" | "busy" | "ok" | "error"; text: string }>({
    kind: "idle",
    text: getLastSyncAt() ? `Последняя синхронизация: ${new Date(getLastSyncAt()!).toLocaleString("ru-RU")}` : "Ещё не выполнялась",
  });
  const [notifStatus, setNotifStatus] = useState("");
  const [opacity, setOpacity] = useState(getWidgetOpacity());

  const handleSync = async () => {
    setSyncStatus({ kind: "busy", text: "Синхронизация…" });
    try {
      const res = await syncNow();
      setSyncStatus({ kind: "ok", text: `Готово — получено ${res.pulled}, отправлено ${res.pushed}` });
    } catch (e) {
      setSyncStatus({ kind: "error", text: `Не удалось синхронизировать: ${String(e)}` });
    }
  };

  const toggleWidget = async () => {
    const widget = await import("@tauri-apps/api/webviewWindow").then((m) =>
      m.WebviewWindow.getByLabel("widget")
    );
    if (!widget) return;
    const visible = await widget.isVisible();
    if (visible) await widget.hide();
    else await widget.show();
  };

  const handleTestNotification = async () => {
    setNotifStatus("Отправка…");
    try {
      await api.testNotification();
      setNotifStatus("Уведомление отправлено — проверьте уголок экрана.");
    } catch (e) {
      setNotifStatus(`Ошибка: ${String(e)}`);
    }
  };

  return (
    <div className="settings-panel">
      <section className="settings-section">
        <h3>Синхронизация</h3>
        <p className="settings-hint">
          Данные синхронизируются между устройствами через сервер (см. папку{" "}
          <code>server/</code> в проекте, либо Supabase).
        </p>
        <div className="settings-grid">
          <label>
            Адрес сервера
            <input
              value={syncUrl}
              onChange={(e) => setSyncUrlState(e.target.value)}
              onBlur={() => setSyncUrl(syncUrl)}
              placeholder="http://localhost:4000"
            />
          </label>
          <label>
            API-ключ (необязательно)
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKeyState(e.target.value)}
              onBlur={() => setSyncApiKey(apiKey)}
              placeholder="если сервер требует x-api-key"
            />
          </label>
          <label>
            ID этого устройства
            <input value={getDeviceId()} readOnly />
          </label>
        </div>
        <div className="settings-actions">
          <button className="primary-btn" onClick={handleSync} disabled={syncStatus.kind === "busy"}>
            {syncStatus.kind === "busy" ? "Синхронизация…" : "Синхронизировать сейчас"}
          </button>
          <span className={`status-pill ${syncStatus.kind}`}>{syncStatus.text}</span>
        </div>
      </section>

      <section className="settings-section">
        <h3>Виджет на рабочем столе</h3>
        <p className="settings-hint">
          Компактное окно со списком незавершённых задач, можно закрепить сбоку экрана.
          Открыть/скрыть можно отсюда, из трея или клавишей <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd>.
        </p>
        <div className="settings-actions">
          <button onClick={toggleWidget}>Показать / скрыть виджет</button>
        </div>
        <div className="opacity-row">
          <span>Прозрачность</span>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.02}
            value={opacity}
            onChange={(e) => {
              const v = Number(e.target.value);
              setOpacity(v);
              setWidgetOpacity(v);
            }}
          />
          <span className="opacity-value">{Math.round(opacity * 100)}%</span>
        </div>
      </section>

      <section className="settings-section">
        <h3>Уведомления и горячие клавиши</h3>
        <p className="settings-hint">
          Напоминания по задачам проверяются каждые 30 секунд и приходят как системные
          уведомления. Глобальная горячая клавиша для быстрого добавления задачи:{" "}
          <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> (работает из любого приложения).
        </p>
        <div className="settings-actions">
          <button onClick={handleTestNotification}>Проверить уведомления</button>
          {notifStatus && <span className="status-pill ok">{notifStatus}</span>}
        </div>
      </section>

      <section className="settings-section">
        <h3>Приложение</h3>
        <div className="settings-actions">
          <button onClick={() => getCurrentWindow().hide()}>Свернуть в трей</button>
        </div>
        <p className="settings-hint settings-version">Task Tracker · v0.1.0</p>
      </section>
    </div>
  );
}
