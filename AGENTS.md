<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

## Agent Workflow

### Discovery first
1. Read `convex/_generated/ai/guidelines.md` before any Convex change.
2. Grep the codebase for existing patterns before writing new code.
3. Read the actual file lines you'll change before editing them.

### OpenSpec changes
Active changes live in `openspec/changes/`. To apply:
1. Read `proposal.md`, `design.md`, `tasks.md` for the change.
2. Work through tasks in order; mark `- [ ]` → `- [x]` immediately on completion.
3. Run typecheck (`pnpm typecheck` or `npx tsc --noEmit`) after each task.
4. Pause and report if a task reveals a design conflict.

### Convex deployments
| Environment | Project | URL |
|---|---|---|
| UNIFIED-DEV | `befitting-woodpecker-912` | dev-only; safe for seeds/testing |
| MENU-PROD | `cheery-setter-27` | **do not seed or push breaking changes** |

### Binary truth rule
- No task marked complete without type errors = 0.
- TV display changes: verify at 1080×1920 in browser (not just code review).
- Convex function changes: `npx convex dev` must be running to deploy.

### Tone
ELI19 peer-level. Short updates at key moments. No trailing summaries.
