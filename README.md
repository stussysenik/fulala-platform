# 🏗️ Fulala Platform

> A lean, consolidated monorepo — levelsio stack + Matt Pocock patterns.
> No frameworks. No bloat. Just PHP, SQLite, jQuery, UnoCSS + Tachyons, and clean architecture.

## Philosophy

- **levelsio stack**: Plain PHP, SQLite, vanilla HTML/CSS/JS. Zero framework dependencies.
- **Matt Pocock patterns**: Discriminated unions for state, strict typing via JSDoc, component composition, no `any`.
- **UnoCSS + Tachyons**: Utility-first CSS that compiles on the fly. No build step, no CSS files to manage.
- **Monorepo**: One codebase, multiple domain services, shared core.

## The Stack

| Layer | Tech |
|-------|------|
| Runtime | PHP 8.2+ built-in server |
| Database | SQLite 3 (WAL mode, foreign keys) |
| Frontend | Vanilla jQuery 3.x + HTMX-style patterns |
| CSS | UnoCSS (runtime) + Tachyons (functional utilities) |
| Routing | Custom PHP router (single entry point) |
| Testing | Plain PHPUnit / QUnit |
| Deployment | Single `php -S` command |

## Quick Start

```bash
# 1. Clone / navigate to the project
cd ~/Desktop/fulala-platform

# 2. Run migrations (creates SQLite schema)
php scripts/migrate.php up

# 3. Seed the database (sample data)
php scripts/seed.php

# 4. Start the server
cd public/ && php -S localhost:8080

# 5. Open your browser
open http://localhost:8080
```

**Default login**: `admin@fulala.local` / `admin123`

That's it. No `npm install`, no `composer install`, no build step.

## Commands

```bash
# ── Server ────────────────────────────────────────────────
cd public/ && php -S localhost:8080          # Start dev server
php scripts/serve.php 8080                   # Alternative (with migration check)

# ── Database ──────────────────────────────────────────────
php scripts/migrate.php up                   # Apply all migrations
php scripts/migrate.php status               # Check migration status
php scripts/migrate.php rollback             # Rollback last migration
php scripts/seed.php                         # Seed sample data

# ── Testing ───────────────────────────────────────────────
# (Add PHPUnit / QUnit tests as needed)
```

## Directory Structure

```
fulala-platform/
├── core/                    # Shared kernel (everything depends on this)
│   ├── Database.php         # SQLite connection + query builder
│   ├── Router.php           # Single-file router with regex support
│   ├── Auth.php             # Session-based auth
│   ├── Validation.php       # Input validation + sanitization
│   ├── Response.php         # JSON/HTML response helpers
│   ├── Component.php        # Server-side component renderer
│   └── helpers.php          # Utility functions (slugify, timeAgo, csrf, etc.)
│
├── public/                  # Web root
│   ├── index.php            # Front controller (all routes defined here)
│   ├── assets/
│   │   ├── css/
│   │   │   └── app.css      # Custom styles (on top of UnoCSS + Tachyons)
│   │   └── js/
│   │       ├── core/        # Shared JS core
│   │       │   ├── api.js       # Typed HTTP client (discriminated unions)
│   │       │   ├── state.js     # Centralized state management
│   │       │   ├── router.js    # Client-side routing
│   │       │   ├── component.js # Reusable UI components
│   │       │   ├── menu.js      # Data-synced menu system
│   │       │   ├── toast.js     # Global notifications
│   │       │   └── app.js       # Bootstrap & orchestration
│   │       └── sites/       # Per-site JS modules
│   │           ├── dashboard.js    # Dashboard enhancements
│   │           ├── canvas.js       # Canvas list management
│   │           └── canvas-editor.js # Full visual canvas editor
│   └── .htaccess            # Apache rewrite rules
│
├── templates/               # Server-side PHP templates
│   ├── layout.php           # Main layout (UnoCSS + Tachyons + jQuery)
│   ├── dashboard.php        # Dashboard hub
│   ├── canvas.php           # Canvas list view
│   ├── canvas-editor.php    # Canvas editor (toolbar + surface + panels)
│   ├── blog-list.php        # Blog listing
│   ├── blog-post.php        # Single blog post
│   ├── wiki-list.php        # Wiki listing
│   ├── wiki-page.php        # Single wiki page
│   └── forum-list.php       # Forum threads
│
├── data/                    # SQLite databases + migrations
│   ├── migrations/
│   │   ├── 001_init_core.sql     # Users, sites, menus, canvas schema
│   │   ├── 002_init_blog.sql     # Blog posts, tags
│   │   └── 003_init_wiki_forum.sql # Wiki pages, forum threads/posts
│   └── databases/
│       └── fulala.db             # SQLite database file
│
├── scripts/                 # CLI tools
│   ├── migrate.php          # Migration runner
│   ├── seed.php             # Database seeder
│   └── serve.php            # Dev server launcher
│
├── config/
│   └── app.php              # App configuration
│
└── README.md                # This file
```

## Architecture

### Single Entry Point

All HTTP requests go through `public/index.php`. The router dispatches to closures that render PHP templates:

```php
// Page route (renders HTML)
$router->get('/blog', function() use ($db) {
    $posts = $db->query("SELECT * FROM blog_posts WHERE published = 1")->fetchAll();
    ob_start();
    include __DIR__ . '/../templates/blog-list.php';
    $content = ob_get_clean();
    include __DIR__ . '/../templates/layout.php';
});

// API route (returns JSON)
$router->post('/api/canvas/save', function() use ($db) {
    $data = json_decode(file_get_contents('php://input'), true);
    // ... save to SQLite
    Fulala\Core\Response::json(['ok' => true]);
});
```

### Data-Synced Menus

Menus are NOT hardcoded in HTML. They're stored in SQLite, fetched via API, and rendered on the client. They auto-sync every 30 seconds:

```
SQLite menu_items → /api/menu (GET) → Fulala.State → Fulala.Menu.render()
```

You can drag-and-drop reorder them, and changes propagate to all connected clients.

### Canvas Editor State Model

The visual canvas uses discriminated unions for state management (Matt Pocock pattern):

```javascript
// Every state is explicit — no boolean flags
state.interactionMode ∈ 'idle' | 'selecting' | 'dragging' | 'resizing' | 'creating' | 'editing'

// API responses are discriminated unions
{ ok: true, data: T } | { ok: false, error: string }

// Remote data states
{ status: 'idle' } | { status: 'loading' } | { status: 'success', data: T } | { status: 'error', error: string }
```

### CSS Architecture

**UnoCSS** provides utility classes at runtime (no build step):
```html
<div class="flex items-center gap-4 p-6 bg-white rounded-lg shadow-md">
```

**Tachyons** provides functional utilities:
```html
<div class="flex items-center justify-between pa3 bb b--light-gray">
```

**Custom CSS** (`app.css`) handles the canvas editor surfaces and complex interactions that utilities can't express cleanly.

### Database Schema

```
users ─┬─< blog_posts ─┬─< blog_post_tags >── blog_tags
       │                │
       ├─< canvas_pages ─┬─< canvas_elements
       │                 ├─< canvas_states (autosave history)
       │                 └─< canvas_comments
       │
       ├─< forum_threads ──< forum_posts
       │
       └─< wiki_pages ──< wiki_revisions

sites (registered domain services)
menu_items (self-referencing tree, data-synced)
```

## API Reference

### Canvas

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/canvas/:id/state` | Get canvas state |
| POST | `/api/canvas/save` | Save canvas state |
| POST | `/api/canvas/pages` | Create new canvas page |
| DELETE | `/api/canvas/:id` | Delete canvas page |
| POST | `/api/canvas/elements` | Add element to canvas |
| PUT | `/api/canvas/elements/:id` | Update element |
| DELETE | `/api/canvas/elements/:id` | Delete element |

### Menu

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/menu` | Get menu tree |
| PUT | `/api/menu` | Update menu order/structure |

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/login` | Login (email + password) |
| POST | `/api/logout` | Logout |
| GET | `/api/health` | Health check |

## Keyboard Shortcuts

### Canvas Editor

| Key | Action |
|-----|--------|
| `V` | Select tool |
| `T` | Text tool |
| `S` | Shape tool |
| `I` | Image tool |
| `L` | Link tool |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Ctrl+S` | Save canvas |
| `Delete` / `Backspace` | Delete selected element |
| `Ctrl+Scroll` | Zoom in/out |

### Global

| Key | Action |
|-----|--------|
| `N` | New canvas (on canvas list page) |

## Adding a New Site

1. **Create a migration** for the new tables in `data/migrations/`
2. **Add routes** in `public/index.php`
3. **Create templates** in `templates/`
4. **Add JS module** in `public/assets/js/sites/`
5. **Register the site** in the `sites` table (migration or seed)
6. **Add menu item** in `menu_items` table

## Deployment

```bash
# The entire application is one directory. Deploy it:
rsync -avz ./ user@server:/var/www/fulala/

# On server, just run:
cd /var/www/fulala/public && php -S 0.0.0.0:8080

# Or with Apache: point DocumentRoot to /var/www/fulala/public
# Or with nginx: try_files $uri $uri/ /index.php?$query_string
```

## Configuration

Edit `config/app.php`:

```php
return [
    'app' => [
        'name' => 'Fulala Platform',
        'env' => 'production',
        'debug' => false,
    ],
    'db' => [
        'path' => __DIR__ . '/../data/databases/fulala.db',
    ],
    'canvas' => [
        'autosave_interval' => 5000,  // ms
        'max_elements_per_page' => 500,
    ],
];
```

## License

MIT
