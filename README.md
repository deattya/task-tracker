# Task Tracker

Настольный трекер задач, проектов и заметок на React, TypeScript и Tauri 2. Основные данные хранятся локально в SQLite.

## Запуск

Установите Node.js, Rust и системные зависимости Tauri. На Windows нужен WebView2 и Visual Studio Build Tools.

```powershell
npm install
npm run tauri dev
```

Сборка интерфейса — `npm run build`. Сборка приложения — `npm run tauri build`. Тесты базы — `cargo test --manifest-path src-tauri/Cargo.toml`.

## Файлы корня

| Файл | Назначение |
| --- | --- |
| `index.html` | HTML-контейнер основного окна. |
| `widget.html` | HTML-контейнер настольного виджета. |
| `package.json` | Команды npm и зависимости интерфейса. |
| `package-lock.json` | Точные версии зависимостей npm. |
| `tsconfig.json` | Настройки проверки TypeScript. |
| `vite.config.ts` | Настройки сервера разработки и сборки двух окон. |
| `.gitignore` | Исключения для Git. |
| `README.md` | Запуск и карта файлов проекта. |
| `4e9e9b2f0f3451353112d1fa237e36b5.png` | Отдельная картинка в корне. Код её не использует; оставлена как пользовательский файл. |

## Интерфейс

| Файл | Назначение |
| --- | --- |
| `src/main.tsx` | Запускает React в основном окне. |
| `src/App.tsx` | Навигация, вкладки редакторов и глобальный поиск. |
| `src/widget.tsx` | Запускает React в окне виджета. |
| `src/types.ts` | Типы задач, проектов, заметок, папок и корзины. |
| `src/styles.css` | Общие стили и оформление виджета. |
| `src/workspace.css` | Стиль Liquid Glass и расположение основного интерфейса. |
| `src/components/WorkspaceViews.tsx` | Списки задач, проектов, заметок и корзина. |
| `src/components/RecordEditor.tsx` | Вкладки создания и редактирования записей. |
| `src/components/FormatToolbar.tsx` | Кнопки форматирования заметок. |
| `src/components/ShareMenu.tsx` | Копирование, сохранение и отправка заметки в Telegram. |
| `src/components/Icon.tsx` | SVG-иконки интерфейса. |
| `src/components/SettingsPanel.tsx` | Настройки виджета, уведомлений и синхронизации. |
| `src/components/Widget.tsx` | Список задач и быстрое добавление в виджете. |
| `src/hooks/useTasks.ts` | Загрузка и изменение задач. |
| `src/hooks/useProjects.ts` | Загрузка и изменение проектов. |
| `src/hooks/useNotes.ts` | Загрузка и изменение заметок. |
| `src/hooks/useFolders.ts` | Управление папками заметок. |
| `src/lib/api.ts` | Вызовы команд Rust из TypeScript. |
| `src/lib/markdown.ts` | Форматирование и отображение Markdown, включая таблицы. |
| `src/lib/share.ts` | Открытие Telegram, буфер обмена и сохранение файла. |
| `src/lib/sync.ts` | Клиент синхронизации. |
| `src/lib/widgetPrefs.ts` | Хранение прозрачности виджета и передача изменений окну. |

## Tauri и SQLite

| Файл | Назначение |
| --- | --- |
| `src-tauri/Cargo.toml` | Зависимости и параметры Rust-проекта. |
| `src-tauri/Cargo.lock` | Зафиксированные версии Rust-зависимостей. |
| `src-tauri/build.rs` | Подготовка сборки Tauri. |
| `src-tauri/tauri.conf.json` | Окна, идентификатор и параметры упаковки приложения. |
| `src-tauri/capabilities/default.json` | Разрешённые возможности окон Tauri. |
| `src-tauri/src/main.rs` | Запуск приложения и регистрация команд и плагинов. |
| `src-tauri/src/db.rs` | Схема SQLite, миграции и тесты миграций. |
| `src-tauri/src/models.rs` | Структуры данных Rust. |
| `src-tauri/src/commands.rs` | Чтение, изменение, поиск и восстановление записей. |
| `src-tauri/src/tray.rs` | Значок и меню системного трея. |
| `src-tauri/src/shortcuts.rs` | Глобальная горячая клавиша. |
| `src-tauri/src/notifications.rs` | Проверка напоминаний и системные уведомления. |
| `src-tauri/icons/32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png` | Иконки приложения и трея. |
| `src-tauri/icons/icon.ico`, `icon.icns` | Иконки для Windows и macOS. |
| `src-tauri/icons/64x64.png`, `Square*Logo.png`, `StoreLogo.png`, `README.md` | Дополнительные файлы набора иконок Tauri. |
| `src-tauri/gen/schemas/*.json` | Генерируемые Tauri схемы для инструментов и конфигурации. |

## Дополнительный сервер

| Файл | Назначение |
| --- | --- |
| `server/index.js` | HTTP-сервер синхронизации. |
| `server/db.js` | SQLite-хранилище сервера. |
| `server/package.json` | Зависимости и команда запуска сервера. |
| `server/supabase_schema.sql` | Альтернативная схема таблиц для Supabase. |

Сервер необязателен для локальной работы. Его можно запустить из `server` командами `npm install` и `npm start`. При изменении формата записей синхронизацию новых полей нужно проверять отдельно.

## Генерируемые каталоги

- `node_modules/` — зависимости npm, восстанавливаются через `npm install`.
- `dist/` — результат сборки Vite.
- `src-tauri/target/` — результаты компиляции Rust.
- `server/node_modules/` — зависимости сервера, если он установлен.
- `server/sync.sqlite` — данные сервера при его использовании. Удаление файла приведёт к потере этих данных.
