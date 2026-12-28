# CLAUDE.md – The Last Alibi

The deduction board game "The Last Alibi" (2–6 players), an independent game of the Party Games platform. The repository-wide `CLAUDE.md` (commands, layers, conventions, Definition of Done) applies too; this file adds what is specific to this game.

- **Docs:** `games/alibi/docs/README.md` (index). Rules: `docs/game-rules.md` – the "Implementation clarifications" section is binding. Features: `docs/features.md`; why: `docs/decisions.md`, `docs/adr.md`; game API: `docs/protocol.md`; tests: `docs/testing.md`; backlog: `docs/todo.md` (Polish). The contract with the platform: `/docs/games/README.md`.
- **Ids:** new entries in the game's docs are `ALIBI-ADR-n`, `ALIBI-PD-n`, `ALIBI-FR-<AREA>-n` (own numbering from 1); older `FR-*`/`PD-*`/`ADR-*` keep their numbers.
- **Doc scope:** work on this game edits only `games/alibi/docs/`. Do not change `/docs/` or `/docs/games/` from a game task; if the game seems to need a platform or contract change (`packages/*`, `apps/*`), stop and ask the owner first.

## Layers

```
game        pure domain rules        ← the only source of game rules
contracts   Zod schemas + types      (imports ids from game)
api         game server: session API, game socket (JWT), projections, timers, replay
web         views; MF remote `./mount` + standalone entry; renders only what the server allows
e2e         game Playwright, standalone (may import alibi contracts, game-sdk)
```

- Imports only `@party-games/game-sdk` and `@party-games/ui` from outside the game (lint). Everything from the shell comes through `ctx`.
- **Server is authoritative.** Allowed buttons come from `me.availableActions`, reachable cells from `me.reachable`. The web may import only **static data** from `@mystery-game/game` (ids, board layout, option lists) and types; lint enforces a whitelist.
- **Feature folders:** `game/src/<module>`, `api/src/modules/<module>`, `web/src/features/<feature>`; import through `index.ts` (exception: `game/src/board/layout.ts`).
- **Domain**: pure, immutable functions returning `GameResult` (`ok(game)` / `fail(code)`), no exceptions. Randomness via injected `Rng`, time via injected `Clock`/`Timer`.
- **Error codes:** a new `GameErrorCode` also goes to `contracts/src/errors.ts` and is translated (EN+PL) in `web/src/shared/errors/i18n.ts`.
- **Projections**: `GameProjector` is the only place deciding visibility. The envelope, hands, shown cards and room cards never go into public state or events. When you add private data, add an API test proving another player's (and a spectator's) socket never receives it.
- **Commands**: new game socket command = new `api/src/modules/game/commands/<name>.handler.ts` + one entry in `commands/index.ts` (append-only).
- **Web**: turn actions use the registry in `features/turn/actions.ts`. Shared card UI: `CardTile`, `CardSelectGrid`. Game-only CSS tokens in `web/src/game.css` (no Tailwind import).

## Tests

- Domain changes need Vitest tests per rule in `game/test` (helpers in `test/helpers.ts`: `started`, `withState`, `unwrap`, `codeOf`, `diceRng`).
- Game UI changes need a Playwright spec in `games/alibi/e2e`. Use the scenario API (`POST /games/alibi/api/testing/sessions/:id/scenario`, `ENABLE_TEST_API=1`; players by nickname) to set hands, pawns, dice and the active player.
- Single package: `pnpm --filter <@mystery-game/game|contracts|api|web> test -- <pattern>`; the suite: `pnpm --filter @mystery-game/game-e2e e2e`. Locally run only the specs you touched – the full suite runs in CI on every pull request to `main` (`e2e (game)`).

## Hot files (append-only, keep both entries on conflict)

`api/src/modules/game/commands/index.ts`, `api/src/modules/testing/scenario.ts`, `contracts/src/testing/index.ts`, `game/src/index.ts`, `web/src/features/game/ActionSection.tsx`, `e2e/pages/GamePage.ts`.

## Gotchas

- `@mystery-game/game` and `contracts` are consumed from `dist/` – rebuild after changing them.
- Game alone: alibi-api + alibi-web, open `http://localhost:5173/games/alibi/` (the dev host creates a session and one link per member).
- jsdom cannot sign `jose` JWTs: web tests build a fake token by hand (see `packages/game-dev-host/src/devHost.test.ts`).
