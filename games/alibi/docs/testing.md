# Testing – The Last Alibi

Commands, Definition of Done and the e2e conventions shared by every suite are in [`docs/technical/testing.md`](../../../docs/technical/testing.md). This page covers the game's own tests.

Single package: `pnpm --filter <@mystery-game/game|contracts|api|web> test -- <pattern>`; the game e2e suite: `pnpm --filter @mystery-game/game-e2e e2e`.

## Test levels

| Level | Tool | Location | What | Required for |
|---|---|---|---|---|
| Domain (game) | Vitest | `games/alibi/game/test/<module>.test.ts` | Every rule and edge case, deterministic `Rng` | Every domain change (TDD, one test per rule) |
| API (game) | Vitest + `@nestjs/testing` + `socket.io-client` | `games/alibi/api/test` | Session API, JWT handshake, commands, timers (fake clock/timer), presence events, **no private-data leakage** (record every event a third socket receives). Helpers in `test/helpers.ts`: `createSession`, `startedSession`, `member`, `signToken`, `platform`, `sessionEvent`, `addPlayer`. | Every API change; every new private field |
| E2E (game) | Playwright | `games/alibi/e2e/tests/<feature>.spec.ts` | Game scenarios, standalone: alibi-api + alibi-web only, no platform processes (ADR-24) | Every game UI change |

Web tests: Vitest + Testing Library + jsdom next to the code in `games/alibi/web` (selectors, deduction, notebook model, complex components, i18n completeness).

Domain test helpers (`games/alibi/game/test/helpers.ts`): `started`, `withState`, `unwrap`, `codeOf`, `diceRng`.

Web component helpers: `renderWithGame(ui, overrides?, replay?)` (`games/alibi/web/src/test/renderWithGame.tsx`) renders inside `GameContext` and `ReplayContext` (the optional third argument is a `fakeReplay({...})` value).

## E2E (game suite)

- **Game suite** (`games/alibi/e2e`, `@mystery-game/game-e2e`): webServers alibi-api :3110 (`E2E_ALIBI_API_PORT`) and alibi-web dev :5184 (`E2E_ALIBI_WEB_PORT`). The fixture `table(n, { spectators })` creates a session through `POST /games/alibi/api/testing/sessions`, renames players to Ada/Bob/… with `player.renamed` (bearer `DEV_PLATFORM_SECRET`) and opens `/games/alibi/?token=…` per member. Page Objects in `games/alibi/e2e/pages` (`GamePage.ts` is append-only).
- Deterministic setup through the scenario API ([`protocol.md` §C.6](protocol.md#c6-test-scenario-api)); players are referenced by nickname.
- A won game stays on the end screen: tests that need the setup screen again press **New game** as the host (there is no automatic return).

## Current suites

Domain: `accusation`, `board`, `end-screen`, `lobby`, `movement`, `presence`, `replay`, `room-cards`, `settings`, `setup`, `suggestion`, `time-limits`, `turn-flow`.
API: `end-screen`, `game`, `presence`, `sessions`, `settings`, `spectators`, `turn-clock`.
E2E: `accusation`, `board`, `dialogs`, `game-start`, `layout`, `notebook`, `replay`, `room-cards`, `rules-help`, `settings`, `spectator`, `suggestion`, `timer`, `turn`.

**Scroll position after the setup screen:** the page keeps its scroll position when the setup screen turns into the game screen (clicking Start on a long setup screen leaves the page scrolled down). Layout checks that use `toBeInViewport` scroll to the top first (`window.scrollTo(0, 0)`).

**Load flakiness:** with both suites on one machine a game-e2e test may time out once under load (seen: `game-start.spec.ts` "refresh restores the hand"); rerun with `--workers=2` before investigating.

## Areas that need extra care (regression hot spots)

1. A summoned player must not both suggest and move in the same turn (either order).
2. Timer races: a stale timeout (turn changed, game ended, room deleted) is a no-op; the turn timer pauses – not resets – during a disproof.
3. Room card ids must never reach players who have not stood in that room, nor public state/events.
4. Deduction uses facts only, terminates, and manual marks always win in display.
5. The notebook with 5 other players fits 360 px without horizontal page scroll.
6. **Token trust and spectator privacy:** the game socket accepts only valid JWTs for its own `game` and `sessionId`, and a `player` token only while `sub` is a player of the session; a spectator socket – also one that was a player in a previous game of the session – never receives `game:private`, hands, shown cards or room cards; spectators' game commands return `NOT_A_PLAYER` (`games/alibi/api/test/spectators.test.ts`, `sessions.test.ts`).
7. **Replay privacy and alignment:** `GET /sessions/:id/replay` returns `REPLAY_NOT_AVAILABLE` while a game runs (also for a member with a previous game) and 401 for a token of another session (`games/alibi/api/test/end-screen.test.ts`); `frames.length === events.length + 1` and the k-th `card_shown` frame carries the k-th reveal, also after `disprove_timed_out` (`games/alibi/game/test/replay.test.ts`).
