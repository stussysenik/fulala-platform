# Fulala Platform

PHP monorepo hosting blog, wiki, forum, and a canvas editor from one front controller.

**Reviewed 2026-11-27** · 2026-06-15 → 2026-08-18 · 67 commits

- **What it is** — Vanilla PHP and SQLite monorepo with dashboard, blog, wiki, forum, and a visual canvas editor
- **Focus** — Ship several domain services with no framework, no build step, and no package install
- **Learning outcome** — Trace a request from `public/index.php` through PHP templates into a typed jQuery client
- **Innovation** — JSDoc discriminated unions give the untyped browser code exhaustive state checks without pulling in TypeScript
- **Build** — 64 days, 67 commits

## Screenshots / evidence

No captured visual surface — PHP/SQLite server repo with no committed screenshots

## Run

```bash
cd ~/Desktop/fulala-platform
php scripts/migrate.php up
php scripts/seed.php
cd public/ && php -S localhost:8080
open http://localhost:8080
php scripts/serve.php 8080
php scripts/migrate.php status
php scripts/migrate.php rollback
```

## Details

Default login `admin@fulala.local` / `admin123`; WAL-mode SQLite with foreign keys; canvas autosave lands in `canvas_states`
