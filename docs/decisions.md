# Decisions

Short log of choices, with the reason. Newest last.

## 2026-12-19: stack
- **Vite + TypeScript + Preact PWA**: small bundle, fast on cheap phones, installable and offline. Preact over React for size.
- **npm workspaces** (`apps/web`, `packages/engine`, `packages/schema`, `workers/api`): one install, shared types, no extra tooling.
- **Plan engine is plain TypeScript with no DOM or AI**: deterministic and seeded, so it is testable and explainable.
- **Vitest** for unit/property tests, **ESLint + typescript-eslint** for lint, **GitHub Actions** CI runs lint, typecheck, test.
- **Cloudflare Worker** for the AI proxy later; key only in Worker secrets (`.dev.vars` locally, git-ignored).
- **npm audit** shows moderate advisories in `vite-plugin-pwa`'s build-time dependency chain (workbox). They affect the build tool, not code shipped to users. Revisit before the freeze.
