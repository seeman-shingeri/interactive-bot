# VISTA AI Companion — Technical Debt Tracker

This document catalogs known architectural trade-offs, monolithic modules, and future refactoring targets in the VISTA codebase, prioritized by operational impact.

---

## 🔴 High Priority

### 1. Monolithic JSON File Persistence (`server/db.ts`)
- **Current State**: [`server/db.ts`](server/db.ts) (~1,006 lines) stores all 11 collections in a single `server/data/vista_db.json` file and serializes the entire database on mutations.
- **Trade-Off**: Zero native dependencies and instant local portability, at the cost of $O(N)$ write amplification and lack of multi-process file locking.
- **Target Refactor**: Introduce a storage adapter interface (`IDatabase`) and support SQLite (e.g., `better-sqlite3` with WAL mode) for concurrent writes and large datasets.

### 2. Test Suite Mutation of Working-Tree Database
- **Current State**: Running `npm run test:regression` or `npm run test:unit` exercises [`server/db.ts`](server/db.ts) against the live `server/data/vista_db.json` fixture, requiring `git checkout -- server/data/vista_db.json` after test runs.
- **Target Refactor**: Support a `VISTA_DB_PATH` environment variable (or in-memory test mode when `NODE_ENV === 'test'`) in `Database` so automated tests never touch tracked data files.

---

## 🟡 Medium Priority

### 3. Monolithic Express Entrypoint (`server/index.ts`)
- **Current State**: [`server/index.ts`](server/index.ts) (~846 lines) defines all REST routes, AI cache management, input validation, static asset caching, and error middleware in one module.
- **Target Refactor**: Split route handlers into modular Express routers under `server/routes/` (`bot.ts`, `privacy.ts`, `memory.ts`, `ai.ts`, `tasks.ts`, `history.ts`).

### 4. Top-Level State Concentration (`src/App.tsx`)
- **Current State**: [`src/App.tsx`](src/App.tsx) (~852 lines) manages video playback telemetry, companion avatar reactions, chat messages, task center state, and toast notifications in one component.
- **Target Refactor**: Extract domain hooks (`useCompanionReactions`, `useChatSession`, `useTaskCenter`) to reduce prop drilling and isolate React re-renders.

### 5. Single-User (`default_user`) Scoping
- **Current State**: Backend routes and [`scripts/setup_dev.ts`](scripts/setup_dev.ts) default to `'default_user'` without session or token authentication.
- **Trade-Off**: Frictionless local-first UX, but unsuitable for multi-tenant hosted deployments.
- **Target Refactor**: Add optional auth middleware and per-user workspace isolation if multi-user hosting is introduced.

---

## 🟢 Low Priority / Developer Experience

### 6. Standalone Bundle Duplication (`public/vista-companion.html`)
- **Current State**: [`public/vista-companion.html`](public/vista-companion.html) (~487 lines) is a self-contained HTML/CSS/JS bundle whose fallback replies and UI controls are maintained separately from the React frontend.
- **Target Refactor**: Share fallback dialogue templates and constants from a single TypeScript module during Vite build.

### 7. Dedicated Linter Configuration (`package.json`)
- **Current State**: `"lint"` in [`package.json`](package.json) currently aliases `tsc --noEmit`.
- **Target Refactor**: Add ESLint (`eslint-plugin-react-hooks`, `@typescript-eslint`) to enforce hook dependency rules and static code style checks alongside `npm run typecheck`.
