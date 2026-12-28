# CLAUDE.md

"Party Games" platform (shell + rooms) hosting independent games; the only game is the deduction board game "The Last Alibi" (2–6 players). pnpm/Turborepo monorepo, TypeScript strict, NestJS + Socket.IO APIs, React 19 + Vite + Tailwind 4 webs, Module Federation, Vitest, Playwright.

- **Communicate briefly and concretely.** Decisions to make and problems to discuss: short bullet points, each with a recommendation; no long explanations without asking.
- Talk to the user in **Polish**. Write code, comments, commit messages and docs in **English**. Exception: `todo.md` files are in Polish.
- **Three doc sets** (index: `docs/README.md`): the repository + platform in `docs/`; what every game shares (platform ↔ game contract, `ctx`, theme/locale, shared UI/CSS, adding a game) in `docs/games/README.md`; each game in `games/<id>/docs/` with its own `games/<id>/CLAUDE.md` (The Last Alibi: `games/alibi/CLAUDE.md`, `games/alibi/docs/README.md`).
- **Doc scope:** work on a game's mechanics edits only that game's docs. `docs/` and `docs/games/` change only with the platform, the repository setup or the contract (`packages/*`, `apps/*`). If a game task seems to need that, stop and ask the owner first.
- Read before larger work: `docs/technical/architecture.md` and `docs/technical/testing.md` (Definition of Done). Platform features: `docs/product/features.md`; why: `docs/product/decisions.md`, `docs/technical/adr.md`. Platform protocol: `docs/technical/protocol.md`. Backlogs: `docs/todo.md` (platform), `games/<id>/docs/todo.md` (game). `history/` folders are archived – never a source of requirements.
- Keep docs current: every change to behaviour, rules, contracts or decisions updates the matching doc in the same commit (mapping tables in `docs/README.md` and `games/<id>/docs/README.md` → "Work lifecycle", step 4). A todo batch is done only after the docs describe it and it is archived to the `history/NN-<topic>/` of its scope (step 5).

## Commands

```bash
pnpm install
pnpm --filter @mystery-game/game --filter @mystery-game/contracts --filter @party-games/game-sdk --filter @party-games/platform-contracts build   # dist packages, needed before api/web/typecheck
pnpm dev           # platform-api :3001, alibi-api :3000, alibi-web :5173, platform-web :5170 → open http://localhost:5170
pnpm format        # Prettier + Tailwind class sorting: write (`pnpm format:check` only checks; *.md is not formatted)
pnpm lint          # builds the dist packages, then ESLint: independence, layer + feature boundaries (eslint.config.mjs)
pnpm typecheck
pnpm test          # Vitest: all packages
pnpm build
pnpm test:e2e      # game e2e (games/alibi/e2e: alibi-api :3110 + web :5184, standalone), then platform e2e (apps/e2e: platform-api :3100, alibi-api :3120, alibi-web :5194, platform-web :5174)
```

Single package / file: `pnpm --filter <@mystery-game/game|contracts|api|web | @party-games/platform-api|platform-web|game-sdk> test -- <pattern>`. One e2e suite: `pnpm --filter @mystery-game/game-e2e e2e` / `pnpm --filter @mystery-game/e2e e2e` (first run: `pnpm --filter @mystery-game/e2e exec playwright install chromium`).
**Done = `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e` all green (both e2e suites)**. The full e2e suites run on GitHub for every pull request to `main` (`e2e (game)`, `e2e (platform)`) – that is the pre-merge gate; do not run them in full locally. Run format/lint/typecheck/test/build once at the end of a batch. During single tasks run only the minimum that tells you something: the tests of what you touched. Report failures with their output; never claim success without running them.

## Architecture (enforced by `pnpm lint`)

```
packages/ui                  @party-games/ui: CSS tokens, base components, i18n, storage helper
packages/game-sdk            platform ↔ game contract: session API schemas, JWT sign/verify, mount ctx
packages/game-dev-host       standalone page that runs a game without the platform
packages/platform-contracts  platform HTTP/socket schemas, errors, GAMES catalog
apps/platform-api            rooms, members/roles, presence, public list, game sessions (client of game APIs)
apps/platform-web            shell: header, home, room bar, game picker, GameSlot (MF host)
apps/e2e                     platform Playwright (may import platform-contracts, game-sdk, alibi contracts)
games/alibi/game             pure domain rules        ← the only source of game rules
games/alibi/contracts        Zod schemas + types      (imports ids from game)
games/alibi/api              game server: session API, game socket (JWT), projections, timers, replay
games/alibi/web              views; MF remote `./mount` + standalone entry; renders only what the server allows
games/alibi/e2e              game Playwright, standalone (may import alibi contracts, game-sdk)
```

- **Platform ↔ game only through `@party-games/game-sdk`** (ADR-22): `games/*` import only `game-sdk` and `ui`; the platform never imports `games/*`. The platform asks the game to add/remove players (the game may refuse: `GAME_FULL`, `GAME_ALREADY_STARTED`) and sends events (`player.presence`, `player.renamed`, `host.changed`, `session.closed`). Players reach the game with a platform-signed JWT (`game:token` on the room socket). The platform never knows the game's phase.
- **Servers are authoritative.** Webs send intents and render what the server allows; they never validate moves or decide visibility.
- **Feature folders** in every layer (`platform-api/src/modules/*`, `platform-web/src/features/*`, and in each game – see its `CLAUDE.md`). Import another feature/module **only through its `index.ts`**. Tests may import fixtures/i18n from other web features.
- **Determinism:** no `Math.random()`, `Date.now()` or `setTimeout` in logic – inject `Rng`, `Clock`, `Timer`. Pure room rules live in `apps/platform-api/src/modules/rooms/domain`.
- **Error codes, not texts.** A platform code goes to `packages/platform-contracts/src/errors.ts` + `apps/platform-web/src/shared/errors/i18n.ts`; a game's codes: its `CLAUDE.md`.
- **API**: new room command = one entry in `apps/platform-api/src/modules/rooms/rooms.commands.ts` + `platform-contracts/src/events.ts`. Commands use ack (`CommandResult`), state is pushed separately. Identity comes from the handshake token, never from the payload.
- **Web**: state lives in React context with pure selectors (no Redux, no router lib). Everything a game gets from the shell goes through `ctx` (session, locale, slots, events); the theme via `data-theme`.
- Game-specific rules (domain, projections, game commands, game web): `games/<id>/CLAUDE.md`.

## Conventions

- **i18n**: every UI string goes in `features/<x>/i18n.ts` with `en` and `pl` (`pl` typed by `en`).
- **Styles**: Tailwind with CSS tokens only: shared ones in `packages/ui/src/styles.css`, game-only ones in `games/alibi/web/src/game.css` (no Tailwind import there). One Tailwind build for shell + games (ADR-28): the shell's `styles.css` has `@source` + `@import` of each game's `game.css`; a mounted game loads no CSS, the standalone page loads `games/alibi/web/src/styles.css`. A new game adds both lines there and its `src/**` to `apps/platform-web/turbo.json` build inputs. Shared components (Button, ModalDialog, Tooltip, …), i18n helpers and the storage helper come from `@party-games/ui`. A new colour means a token defined in both light and dark themes. Animations go only under `prefers-reduced-motion: no-preference`.
- **Accessibility**: interactive elements need a role and accessible name. Playwright uses `getByRole`/`getByLabel` with EN names; `data-testid` only as a last resort.
- **`localStorage`**: always wrapped in try/catch, and the app must work when storage throws.
- **Tests**: TDD. API tests use `@nestjs/testing` + `socket.io-client` (platform tests fake the game API over HTTP). UI changes need a Playwright spec – shell/room UI in `apps/e2e`, game UI in the game's own suite (`games/<id>/e2e`). Game test details: the game's `CLAUDE.md`.
- **Simplest solution first** (owner's preference): reuse existing views/components rather than adding new ones, keep one implementation per concern (no in-memory fallbacks next to Redis, no duplicated state), and do not add safeguards or features nobody asked for – propose them in one line instead. Avoid overthinking and overengineering: if a problem needs a lot of tokens or effort, first look for a simpler alternative that is good enough.
- Keep files small and focused. Follow existing patterns; no new dependencies without a reason stated in the commit.

## Working on plan tasks (agents)

- When a batch of todo items is split into agent tasks, the plan goes to the `todo-plan.md` next to its `todo.md` (`docs/` or `games/<id>/docs/`; template: `docs/history/03-house-rules-and-game-ux/plan.md`); its last task is always the docs update + archiving.
- One task = one worktree + branch `todo/<ID>-<short-name>` off the current `main`. Do only that task. If you need to change a file owned by another task beyond appending, stop and report.
- Steps: read the task + the plan's Global Constraints + Review Focus → failing test → implement → green → run the tests of what you touched → tick `[x]` in the plan → update docs → commit.
- Hot files are append-only, and merge conflicts in them are resolved by keeping both entries: `games/alibi/api/src/modules/game/commands/index.ts`, `games/alibi/api/src/modules/testing/scenario.ts`, `games/alibi/contracts/src/testing/index.ts`, `games/alibi/game/src/index.ts`, `games/alibi/web/src/features/game/ActionSection.tsx`, `games/alibi/e2e/pages/GamePage.ts`, `apps/platform-api/src/modules/rooms/rooms.commands.ts`, `packages/platform-contracts/src/events.ts`.
- Commit messages: Conventional Commits (`feat(scope): …`, `fix: …`, `docs: …`). Commit only when the task asks or the user says so; never push without being asked.

## Gotchas

- `@mystery-game/game`, `contracts`, `@party-games/game-sdk` and `platform-contracts` are consumed from `dist/`. Rebuild them after changing them, otherwise api/web/lint see stale code. `ui` and `game-dev-host` are consumed from source.
- Both APIs keep all state in memory: restarting one wipes its rooms / game sessions.
- Both APIs need `PLATFORM_SECRET` (JWT signing + bearer for platform → game calls); without it they refuse to start, except with `ENABLE_TEST_API=1`, which falls back to `DEV_PLATFORM_SECRET` (`"dev-platform-secret"`, exported by game-sdk). `pnpm dev` and both e2e suites set `ENABLE_TEST_API=1`.
- One origin: platform at `/api` + `/socket.io`, alibi at `/games/alibi/api` + `/games/alibi/socket.io`, alibi-web built for `base: /games/alibi/`. `/games/alibi/<4–6 digits>` is a shell route, everything else under `/games/alibi/` is the alibi-web build (nginx and the platform-web Vite proxy). Webs have no `VITE_*` URLs.
- There is no platform test API; e2e set game state through the game's scenario API (alibi: see `games/alibi/CLAUDE.md`).
- jsdom cannot sign `jose` JWTs (cross-realm `Uint8Array`): web tests build a fake token by hand (see `packages/game-dev-host/src/devHost.test.ts`); Node tests sign normally.
- Presence lives in platform-api: `PRESENCE_GRACE_MS` defaults to 30 s (`DEFAULT_GRACE_MS`). After it a member without a game (or a spectator) leaves the room; a player is offered to the game for removal – removed in setup, otherwise "away" (turns skipped, cards shown automatically).
