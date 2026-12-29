> **Archived – not current.** Kept for history only. Current state: [`docs/README.md`](../../README.md). Do not use this file as a source of requirements or tasks.

# TODO Implementation Plan (batch 09: share the room with a QR code)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **How to assign a task:** *"Implement task `Q1` from `docs/todo-plan.md`. First read: Global Constraints, Review Focus and your task. Spec: `docs/todo.md` → batch 09."* One task = one worktree/branch `todo/<ID>-<short-name>` off `main`, TDD, tick `[x]` here and in `docs/todo.md` when done.

**Goal:** Replace "Copy invite link" in the room bar with **Share**: one click copies the room link and opens a dialog with a QR code of the link, the room code under it and a short "Link copied to clipboard" status.

**Architecture:** platform-web only (`apps/platform-web/src/features/room`). No API, contract or game change. Reuses `ModalDialog` and `secondaryButtonClass` from `@party-games/ui` and `roomPath` from the shell router. One new dependency: `qrcode.react` (QR rendering is not worth hand-writing; small, no deps, SVG output).

**Spec:** `docs/todo.md` → "partia 09".

## Global Constraints

- The link is the existing invite link: `${window.location.origin}${roomPath(code)}` – the QR encodes exactly the same string that is copied.
- i18n: new strings in `features/room/i18n.ts`, `en` + `pl`. EN names used by tests: button **"Share"**, dialog **"Share room"**, status **"Link copied to clipboard"**, close **"Close"**. PL: „Udostępnij”, „Udostępnij pokój”, „Link skopiowany do schowka”, „Zamknij”. Remove the unused `copy_link` / `link_copied` keys.
- Clipboard failure (`navigator.clipboard` missing or rejecting) must not throw or block the dialog: the dialog opens, the status is simply not shown.
- QR is always dark on a light background with a quiet zone (`marginSize`), in both themes: pass the colours from existing tokens if suitable, otherwise fixed black/white on the QR only (it is an image, not UI chrome) – no new theme token.
- Accessibility: the QR `<svg>` has `role="img"` and an accessible name (EN: "QR code of the room link"); the dialog is the shared `ModalDialog` (focus trap, Escape, backdrop).
- Simplest solution: one component `ShareRoomButton.tsx` replaces `CopyInviteLink.tsx` (delete it); no toast system, the status lives inside the dialog.

## Review Focus

1. **QR = copied link.** Unit test asserts the copied text and the QR value are the same `/room/<code>` URL.
2. **Clipboard failure.** Unit test with a rejecting `writeText`: dialog open, QR + code visible, no status.
3. **Scannability in dark theme.** QR colours do not follow `data-theme`.

---

## Task Q1: Share button with QR dialog

**Files:**
- Modify: `apps/platform-web/package.json` (+ `qrcode.react`), `pnpm-lock.yaml`
- Create: `apps/platform-web/src/features/room/ShareRoomButton.tsx`, `ShareRoomButton.test.tsx`
- Delete: `apps/platform-web/src/features/room/CopyInviteLink.tsx`
- Modify: `apps/platform-web/src/features/room/RoomBar.tsx`, `RoomBar.test.tsx` (button name), `i18n.ts`
- Modify: `apps/e2e/tests/lobby.spec.ts` (button name "Copy invite link" → "Share"); add one spec (e.g. in `room-flow.spec.ts`)

- [x] **Step 1: failing unit tests** (`ShareRoomButton.test.tsx`, Testing Library, stub `navigator.clipboard.writeText`):
  - click "Share" → `writeText` called with `${window.location.origin}/room/<code>` → dialog "Share room" shows `img` "QR code of the room link", text `#<code>` and status "Link copied to clipboard";
  - `writeText` rejects → dialog + QR + code visible, no status;
  - "Close" closes the dialog.
- [x] **Step 2: implement** `ShareRoomButton` – `QrCode` icon (lucide) + "Share"; on click: open the dialog and `await navigator.clipboard.writeText(url)` in try/catch → `copied` state. Dialog body: `QRCodeSVG` (value `url`, `marginSize` ≥ 2, size ~200 px, `role="img"` + `aria-label`), below it `#<code>` (large, bold), below that the status. Footer: "Close" (`secondaryButtonClass`). Reset `copied` when the dialog closes.
- [x] **Step 3:** `RoomBar.tsx` uses `ShareRoomButton`; update `RoomBar.test.tsx` and `lobby.spec.ts` to the name "Share". Remove the old i18n keys.
- [x] **Step 4: e2e** (`apps/e2e`): host clicks Share in the room bar → dialog "Share room" with the QR image and `#<code>`; status "Link copied to clipboard"; clipboard content equals the room URL (grant `clipboard-read`/`clipboard-write` in the test's context, Chromium); Escape closes it. Run only this spec + `lobby.spec.ts` locally.
- [x] **Step 5:** `pnpm --filter @party-games/platform-web test -- room`, tick `[x]`, commit `feat(platform-web): share the room with a QR code` (dependency reason in the body).

## Task D1: Docs + archive (last)

- [x] `docs/product/features.md` FR-ROOM-1: "Copy invite link (…)" → **Share** (QR icon; copies `/room/<code>` and opens "Share room": QR of the link, `#<code>`, "Link copied to clipboard").
- [x] `docs/technical/architecture.md` §`features/room`: `CopyInviteLink` → `ShareRoomButton`.
- [x] Tick batch 09 in `docs/todo.md`, move it with this plan to `docs/history/NN-share-room-qr/` (`todo.md`, `plan.md`, archive banner), update `docs/history/README.md`; `docs/todo.md` keeps only open batches.
- [x] Batch end: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build` green; full e2e on the PR.
