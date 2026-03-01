# KampoQuiz

Portable Windows desktop app for a categorization exercise.

## Features
- Select between 2 and 5 categories before starting.
- Drag and drop words from a pool into category boxes.
- Submit is enabled only when the pool is empty.
- Submit-only validation: wrong placements turn red.
- Minimal Admin mode to manage categories and words.
- Local persistence in SQLite (`kampoquiz.db`).
- Unicode support for Japanese/Chinese text.

## Requirements
- Node.js 22+
- npm 11+

## Run (development)
```bash
npm install
npm start
```

Database location in development:
- `data/kampoquiz.db`

## Build portable Windows app
```bash
npm run dist
```

Expected output:
- Portable artifact under `dist/` (Electron Builder portable target).

When packaged as portable:
- Database is stored as `kampoquiz.db` next to the portable executable directory when `PORTABLE_EXECUTABLE_DIR` is available.
