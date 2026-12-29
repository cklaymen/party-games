# TODO Implementation Plan (batch: shared `Button` component)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **How to assign a task:** *"Implement task `B1` from `docs/todo-plan.md`. First read: Global Constraints, Review Focus and your task. Spec: `docs/todo.md` → batch "komponent `Button`"."* One task = one worktree/branch `todo/<ID>-<short-name>` off `main`, TDD, tick `[x]` here and in `docs/todo.md` when done.

**Goal:** Every button in the shell and the games is the shared `<Button>` from `@party-games/ui` with a `variant` and a `size`, instead of a raw `<button>` with `primaryButtonClass` / `secondaryButtonClass`.

**Architecture:** `packages/ui` (consumed from source, no rebuild), then a mechanical migration in `apps/platform-web` and `games/alibi/web`. No API, contract or game-rule change. `packages/ui` is part of the platform ↔ game contract, so `docs/games/README.md` is updated.

**Spec:** `docs/todo.md` → "partia: komponent `Button`".

## Global Constraints

- No visual or behavioural change: the class strings of `compact` are exactly today's `primaryButtonClass` / `secondaryButtonClass`; `large` is today's `Button` sizing. Accessible names stay the same, so unit and e2e tests keep their queries.
- API: `<Button variant="primary" | "secondary" | "icon" size="large" | "compact">` with the rest of `ButtonHTMLAttributes`; `type="button"` stays the default (a form passes `type="submit"`). Defaults keep today's callers working (`variant="primary"`, `size="large"`).
- Only combinations used today need a style (`icon` exists only as `large`); do not invent new variants.
- `className` is still appended (layout only: width, margin, flex).
- The class constants move to `Button.tsx`; `ModalDialog.tsx` keeps only the dialog. Keep exporting a class string only if a non-`<button>` element (e.g. a link) still needs the button look; otherwise remove the exports.
- Simplest solution: no `forwardRef` / `asChild` unless a migrated call site needs a ref.

## Review Focus

1. **Pixel parity.** Same classes per migrated call site (spot-check in both themes).
2. **`type` default.** Submit buttons in forms still submit (`type="submit"` passed explicitly).
3. **No leftovers.** `grep -rn "ButtonClass" apps games packages` returns only intentional non-button uses.

---

## Task B1: `Button` sizes in `packages/ui`

**Files:** `packages/ui/src/ui/Button.tsx`, `Button.test.tsx` (new), `ModalDialog.tsx`, `index.ts`

- [ ] **Step 1: failing test** `Button.test.tsx`: default `type="button"`; `size="compact"` + `variant="secondary"` renders the compact secondary classes; `type="submit"` is kept; `className` is appended.
- [ ] **Step 2:** add `size`, move the compact class strings from `ModalDialog.tsx`; `index.ts` exports from `Button.js`.
- [ ] **Step 3:** `pnpm --filter @party-games/ui test`, commit `feat(ui): Button sizes`.

## Task B2: migrate platform-web

**Files:** every `apps/platform-web/src/**/*.tsx` using `primaryButtonClass` / `secondaryButtonClass` (e.g. `features/room/*`, `features/nickname/RenameDialog.tsx`)

- [ ] Replace `<button type="button" className={secondaryButtonClass} …>` with `<Button variant="secondary" size="compact" …>` (primary likewise).
- [ ] `pnpm --filter @party-games/platform-web test`, commit `refactor(platform-web): use the shared Button`.

## Task B3: migrate alibi-web

**Files:** every `games/alibi/web/src/**/*.tsx` using the class constants (dialogs, `EndGameButton`, `RulesButton`, setup, …)

- [ ] Same replacement as B2; keep game-specific layout classes in `className`.
- [ ] `pnpm --filter @mystery-game/web test`, commit `refactor(alibi-web): use the shared Button`.

## Task D1: Docs + archive (last)

- [ ] `docs/games/README.md` → "Look": buttons are `<Button variant size>` from `@party-games/ui`.
- [ ] `CLAUDE.md` Conventions already lists `Button` among shared components; check that it still reads right.
- [ ] Remove the export of the class constants (or document the remaining non-button use).
- [ ] Tick the batch in `docs/todo.md`, move it with this plan to `docs/history/NN-shared-button/` (next free number, archive banner), update `docs/history/README.md`.
- [ ] Batch end: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build` green; full e2e on the PR.
