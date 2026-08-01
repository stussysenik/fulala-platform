# Agents

Read [`CLAUDE.md`](CLAUDE.md) first — it is the law for every agent working in this repo,
whichever harness you are running in.

Then, in order:

1. [`docs/CANON.md`](docs/CANON.md) — what Fulala is and the channel model.
2. [`docs/DECISIONS.md`](docs/DECISIONS.md) — what is settled, what is open.
3. [`docs/FACTORY.md`](docs/FACTORY.md) — roles, records, gates, sittings.
4. [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md) — before touching any deploy or env var.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
