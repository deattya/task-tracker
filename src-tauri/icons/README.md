Place your app icons here before building:

- 32x32.png
- 128x128.png
- 128x128@2x.png
- icon.icns   (macOS)
- icon.ico    (Windows)
- icon.png    (used as the tray icon, referenced from tauri.conf.json)

Easiest way to generate all of these from one square PNG (at least 1024x1024):

    npx @tauri-apps/cli icon path/to/your-logo.png

This writes all the required sizes/formats into this folder automatically.
