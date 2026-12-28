# Architecture decision records – The Last Alibi

Short ADRs: **Context → Decision → Consequences**. Status is *Accepted* unless noted. Ids are stable; new records are `ALIBI-ADR-1`, `ALIBI-ADR-2`, … (the `ADR-*` below are from before the split and keep their numbers; the repository's ADRs: [`docs/technical/adr.md`](../../../docs/technical/adr.md)). To change a decision add a new record that supersedes the old one. Paths in older ADRs (`packages/game`, `apps/api`) refer to the layout before the platform split: today `games/alibi/game`, `games/alibi/api`.

---

### ADR-3 – Pure, immutable domain returning `Result`
**Context:** deterministic, easily testable rules; no hidden control flow.
**Decision:** every domain function is `(game, …) → { ok: true, game } | { ok: false, code }`; no exceptions, no mutation; randomness via injected `Rng`; time is never read in the domain – the API owns clocks and timers (injected `Clock`/`Timer`).
**Consequences:** tests use `diceRng`/fixed RNG and fake clocks; the API maps failures to error codes.

### ADR-5 – One projector decides visibility
**Context:** leaks of private cards are the worst possible bug.
**Decision:** `GameProjector` is the only code that builds public (`game:state`) and private (`game:private`) views. Domain events are designed to be public (never carry hidden card ids). New private data requires an API test asserting another player's socket never receives it.
**Consequences:** privacy reviews focus on one file plus event types.

### ADR-11 – Contract-first changes
**Context:** a batch of features (house rules, timers, room cards, notebook) had to be built in parallel.
**Decision:** add all new types, settings, error codes, events and projection fields to contracts/domain first (with neutral placeholders), then implement behaviour per feature.
**Consequences:** hot files are touched once; later work stays inside feature folders. Recommended for future multi-task batches.

### ADR-12 – Turn clock in the API with turn keys
**Context:** timeouts can race with player actions (the turn may already have changed when a timer fires).
**Decision:** `TurnClock` keeps countdowns per room keyed by the current turn (and suggestion); every expiry re-checks `isCurrent(key)` and is a no-op when stale. The turn countdown pauses during a disproof. The timeout itself is a pure domain function (`timeOutTurn`, `autoDisprove`).
**Consequences:** no timer logic in the domain; race-safety is tested with fake timers.

### ADR-13 – One commit pipeline for every state change
**Context:** state changes come from commands, timers and presence; they must be handled identically.
**Decision:** `GameService.commit` always runs settle (`resolveAway`, auto return to lobby) → save → `TurnClock.sync` → publish.
**Consequences:** away handling and timers can't be bypassed by a new command.

### ADR-14 – Notebook deduction on the client, from public facts only
**Context:** automatic notes need the player's private knowledge (hand, seen cards) plus public history; the server should not hold UI-level derived data.
**Decision:** a pure `deduce()` in `web/features/notebook` computes marks from the full event log and the player's private state; only manual marks are persisted (`localStorage`). The server sends the full event history (no window).
**Consequences:** consistent results across refreshes/devices; deduction is unit-testable; it is "advice", not a rule, so it lives in the web without violating ADR-2.

### ADR-17 – Black-box e2e with a test-only scenario API
**Context:** e2e tests need deterministic hands, dice and positions without reaching into server internals.
**Decision:** Playwright tests import only contracts; deterministic setup through the scenario endpoint (now `POST /games/alibi/api/testing/sessions/:id/scenario`), enabled only by `ENABLE_TEST_API=1`. Since ADR-24 there are two suites: the game suite (`games/alibi/e2e`, standalone) and the platform suite (`apps/e2e`), which may also import `platform-contracts` and `game-sdk`.
**Consequences:** the scenario schema grows append-only with each feature; it must never be enabled in production.

### ADR-20 – Spectators are room members in the domain
*Status: Superseded by ADR-22 – spectators are platform room members (`apps/platform-api/src/modules/rooms/domain`); the game only receives a JWT with `role` and treats a member outside its `players` as a spectator.*
**Context:** spectators need roles, name uniqueness, host fallback, limits and a role switch that are testable like other rules.
**Decision:** `Game.spectators` next to `Game.players`; spectators use the same session tokens and sockets as players. Rules (`joinAsSpectator`, `setRole`, `removeSpectator`, `reassignHost`) live in `packages/game/src/lobby`. The API refuses player commands from spectators in one place (`GameService.execute`, `NOT_A_PLAYER` unless the handler sets `allowSpectator`), and `GameProjector.privateState` returns nothing for a member outside the game's `turnOrder`.
**Consequences:** no second identity mechanism; privacy for spectators rests on the projector like everything else and is covered by API tests.

### ADR-21 – Replay frames built in the domain from the finished game
**Context:** a step-by-step replay needs the board after every event, but weapons are placed randomly and are not in the event log, and the web must not contain game logic (ADR-2).
**Decision:** `startGame` stores the initial pawn and weapon positions in `PlayState.initial`; the finished play is kept (`FINISHED`, then `Game.lastPlay` until the next start). A pure domain function `buildReplay` folds the event log into `events.length + 1` frames (pawns, weapons, eliminated, active player, last roll, shown card from the k-th `reveals` entry, per-player known cards). The API serves it on demand (now `GET /games/alibi/api/sessions/:id/replay`); the web only switches frames. Rejected: storing snapshots during the game (more state, more code paths) and replaying in the browser (rule logic in the web).
**Consequences:** frames are deterministic and unit-tested in `packages/game/test/replay.test.ts`; only the last game is available and only in memory; a new event type must be handled in `buildReplay` if it changes board state.
