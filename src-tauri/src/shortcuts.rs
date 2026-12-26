use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Registers Ctrl+Shift+Space (change to taste) as a global "quick add task"
/// shortcut. It works even when the app is not focused, and does not
/// un-minimize other windows — it opens a tiny always-on-top quick-add
/// window (reuses the widget window's quick-add mode via an event).
pub fn register_quick_add(app: &AppHandle) -> tauri::Result<()> {
    let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);

    app.global_shortcut().on_shortcut(shortcut, move |app, _shortcut, event| {
        if event.state() == ShortcutState::Pressed {
            // Tell the frontend (main window) to pop a quick-add input.
            // If the main window is hidden, show it briefly focused on the input,
            // or alternatively broadcast to the widget window if it's visible.
            if let Some(widget) = app.get_webview_window("widget") {
                if widget.is_visible().unwrap_or(false) {
                    let _ = widget.emit("quick-add-task", ());
                    let _ = widget.set_focus();
                    return;
                }
            }
            if let Some(main) = app.get_webview_window("main") {
                let _ = main.show();
                let _ = main.set_focus();
                let _ = main.emit("quick-add-task", ());
            }
        }
    })
    .map_err(|e| tauri::Error::from(anyhow::anyhow!(e.to_string())))?;

    Ok(())
}
