# Architecture – The Last Alibi

How the game is built. Repository-wide structure, layers, lint rules, the technical requirements every change must respect and deployment are in [`docs/technical/architecture.md`](../../../docs/technical/architecture.md); the platform ↔ game contract in [`docs/games/README.md`](../../../docs/games/README.md). Reasons: [`adr.md`](adr.md) and [`docs/technical/adr.md`](../../../docs/technical/adr.md). Wire protocol: [`protocol.md`](protocol.md); testing: [`testing.md`](testing.md).

Packages: `games/alibi/game` (pure rules) ← `games/alibi/contracts` (Zod + types) ← `games/alibi/api` (game server) / `games/alibi/web` (views, MF remote + standalone entry); `games/alibi/e2e` (standalone Playwright). The web may import from `@mystery-game/game` only static data and types (lint whitelist).

## 1. Modules

### `games/alibi/game/src`

| Module | Responsibility |
|---|---|
| `shared/` | Types and ids (`types.ts`), `Result` (`ok`/`fail`, `GameErrorCode`), guards (`requireActivePlayer`…), play helpers (`startTurn`, `nextPlayer`, `withEvents`), `shuffle`/random helpers |
| `board/` | `layout.ts` – 24×25 grid, rooms, doors with direction, passages, start squares, render geometry (`BOARD_LAYOUT`) |
| `lobby/` | Game setup: `createGame(sessionId, hostId)`, `addPlayer` (`GAME_ALREADY_STARTED` outside `LOBBY`, `GAME_FULL` above `MAX_PLAYERS` = 6), `removePlayer(game, id, reason)` (`LOBBY`: removed; in play/end screen `left` → `Game.left`, other reasons `GAME_ALREADY_STARTED`), `renamePlayer`, `setHost`, character choice, settings validation (`settings.ts`), `returnToLobby` (host's "New game") |
| `setup/` | `startGame`: pawns, weapons, envelope, dealing, turn order |
| `room-cards/` | Laying out face-down room cards, visibility per player |
| `movement/` | Roll, `reachableFor`, move, secret passage |
| `suggestion/` | Suggest, disprove queue, `autoDisprove`, `matchingCards` |
| `accusation/` | Accuse, elimination, win conditions |
| `turn-flow/` | `endTurn`, `availableActions`, timeouts |
| `presence/` | `resolveAway` – skipping away players (incl. `Game.left`), auto-disproving for them |
| `replay/` | `replaySource` (finished game: `FINISHED` play or `lastPlay` in the lobby) and `buildReplay` – folds the event log into frames (ADR-21) |

Every rule function is **pure and immutable**: `(game, …args) → GameResult` = `{ ok: true, game } | { ok: false, code }`. No exceptions, no I/O. Randomness via injected `Rng` (`() => number`), time never read inside the domain. The game knows no rooms, roles or room settings: `Game.id` is the game id, `Game.sessionId` the platform room code, and a member who is not in `players` is a spectator.

### `games/alibi/contracts/src`

`ids.ts` (Zod enums built from game ids), `rooms/` (`RoomSummary` of the game session – setup/end screen state), `settings/`, `replay/` (`ReplayResponse`, `ReplayFrame`), `game/` (public/private state, events, commands), `errors.ts` (`errorCodes`, `CommandResult`), `events.ts` (socket event names + typed `ClientToServerEvents` / `ServerToClientEvents`), `testing/` (scenario schema). Compile-time guards keep contract types identical to domain types (e.g. `RoomSettings`).

### `games/alibi/api/src/modules`

| Module | Responsibility |
|---|---|
| `auth/` | `AuthService`: bearer `PLATFORM_SECRET` check for the session API, `verifyGameToken` for sockets and the replay |
| `sessions/` | Session API (`SessionsController`, `SessionsService`): create, add/remove player, events (presence → `PresenceStore` + `resolveAway`, rename, `setHost`, `session.closed` → delete the game and disconnect its sockets), `GET /sessions/:id/replay` |
| `game/` | `GameGateway` (Socket.IO transport, JWT handshake), `GameService` (orchestration, commit pipeline), `commands/` (one handler per socket command + append-only registry `commands/index.ts`), `projection/GameProjector` (visibility), `notifier/` (session + per-player channels), `repository/` (in-memory `GameRepository`), `presence.store.ts` (presence reported by the platform), `clock/` (`Clock`, `TurnClock`), `rng.ts` |
| `testing/` | `POST /testing/sessions` and `POST /testing/sessions/:id/scenario`, only when `ENABLE_TEST_API=1` |
| `shared/` (src) | Zod payload validation, `AppError` → error code mapping filter, ack helper |

Global HTTP prefix `/games/alibi/api`, socket path `/games/alibi/socket.io`.

### `games/alibi/web/src`

- `mount.tsx` – the MF remote entry (`MountGame`): creates a React root with the game providers, sets the locale from `ctx.settings`; no CSS (the shell's single Tailwind build styles the game, ADR-28). `main.tsx` – standalone entry: `startDevHost({ mount, apiUrl: "/games/alibi/api", game: "alibi" })`.
- `app/` – `App` (connects with `ctx.token`), `screens.tsx` (setup / game / end screen by phase; an open replay wins over `LOBBY` / `FINISHED`), `HostSlots.tsx` (portals Rules into `ctx.slots.bar` and the host's End game into `ctx.slots.panel`; emits `game.status`, ADR-27).
- `features/` – `lobby` (game setup: players with the host's Remove, characters – a spectator's pick is a role request, chosen once the socket reconnected as a player –, "Give up my seat", house rules, last game), `game` (provider, context, selectors, `GameScreen` / `GameLayout`, `ActionSection`, `SpectatorBanner`, `EndPanel`), `replay` (`ReplayProvider`, `ReplayControls`, `RevealedCards`, `replayView`), `board`, `players`, `turn` (`TurnPanel`, action registry `actions.ts`, `useCommand`), `suggestion`, `accusation`, `disprove`, `room-cards`, `timer`, `event-log`, `notebook` (UI section "Cards"), `cards` (`CardTile`, `CardSelectGrid`, `CardHint`, avatars, `cardArt.ts`), `room-settings` (`RoomSettingsView`), `rules-help`.
- `shared/` – `errors/`, `host/` (`HostContext`: `ctx.emit` / `ctx.events` / `ctx.me` / `ctx.slots`, ADR-25, ADR-27). Shared components (Button, ModalDialog, Collapsible, Tooltip, ToggleGroup, TextField, ErrorMessage, ScreenLayout), i18n helpers (`defineMessages`, `useT`, locale) and the `localStorage` helper come from `@party-games/ui`.

## 2. Runtime data flow

Connection (room socket → `game:token` → game socket) and membership (session API calls) are described in the platform's architecture §4.2–4.3.

### 2.1 Game command lifecycle (alibi)

```
client emit("turn:move", payload, ack)
  → GameGateway: find handler in registry, identity from socket.data (never from payload)
  → GameService.execute: Zod-parse payload → spectator? (NOT_A_PLAYER unless handler.allowSpectator)
      → handler.execute(game, playerId, payload, deps)
      → pure domain function → GameResult
  → fail: ack({ ok:false, code })
  → ok:  commit(game):
          settle   (IN_PROGRESS: resolveAway – skip away players / auto-disprove)
          save     (GameRepository)
          clock.sync (start/pause/resume/cancel countdowns)
          publish  (StatePublisher → GameNotifier) room:state + game:state to the session,
                   game:private to each player
         (skipped when the domain returned the unchanged game)
         ack({ ok:true })
```

Timer expiry and session API calls (players, events) go through the same `commit` path, so every state change is settled, saved and broadcast identically.

### 2.2 Projections and privacy

`GameProjector` is **the only place** that decides visibility:
- **Public** (`game:state`, to the session): players with card counts and presence, turn order, turn (dice, pending suggestion without cards), pawns, weapons, full event log, winner, envelope only when finished, settings, timer, rooms holding a room card.
- **Private** (`game:private`, per player of the running/finished game; never to spectators – spectator sockets do not join player channels and `privateState` returns null for anyone not in `turnOrder`): hand, `availableActions`, `reachable`, `disproveRequest` (matching cards, disprover only), `seenCards`, envelope (only for a player eliminated by a wrong accusation), room cards of rooms the player has stood in.
- **Replay** (`GET /games/alibi/api/sessions/:id/replay`, any member's JWT): `GameProjector.replay` – everything revealed (hands, envelope, room cards, frames from `buildReplay`), but only when `replaySource` finds a finished game (`FINISHED`, or `lastPlay` in the lobby); otherwise `REPLAY_NOT_AVAILABLE`.

Domain events are public by construction (they never contain card ids of shown or room cards). Any new private data requires an API test proving another player's socket never receives it. The platform never sees game state: its room state carries only members, roles, presence, settings and the selected game.

### 2.3 Timers

`TurnClock` (`games/alibi/api/src/modules/game/clock/turn-clock.ts`) keeps per-session countdowns using an injected `Clock` and `Timer`:
- A **turn key** (`<gameId>:<index of last turn-start event>`) identifies the current turn; a new key starts a fresh turn countdown.
- While a suggestion is pending the turn countdown is **paused** (remaining time kept) and a disprove countdown runs, keyed by the suggestion.
- On expiry the service re-checks `isCurrent(key)`; stale expiries (turn changed, game ended, session closed) are ignored. The domain then applies the timeout (end turn / random card).
- The public `timer` field shows the disprove countdown when running, otherwise the turn countdown.

### 2.4 Presence and state

Presence is reported by the platform (`player.presence`, platform architecture §4.5) and kept in `PresenceStore`; the game applies it in `resolveAway` (skips an away player's turn, shows a card for them). State lives in memory: one `Game` per session. A finished game is kept for the replay – as `play` while `FINISHED`, then as `Game.lastPlay` in the lobby until the next start (only the last game). `session.closed` deletes the game and disconnects its sockets.

## 3. Web client design

- **Game:** `GameProvider` (game socket, `room`, public `game`, private `me`, `send`) in React context; derived values via **pure selectors** (`features/*/selectors.ts`). Spectator = my id not in `room.players`. No Redux, no router library in either web.
- **Replay:** `ReplayProvider` (context) holds the fetched `ReplayResponse`, the current step and the "knowledge" perspective – local per browser; `replayView(replay, step)` turns a frame into a `PublicGameState`, so `GameLayout` renders the replay with the normal board, players bar and log. The web never computes frames.
- **Server-driven UI:** buttons only from `me.availableActions`; clickable board targets only from `me.reachable`. Turn actions are registered in `features/turn/actions.ts` (each action is a component from its own feature).
- **Commands:** `useCommand` emits with ack and exposes pending/error state; errors are translated codes.
- **Shared card UI:** `CardTile`, `CardSelectGrid`, `CardIcon`, `CharacterAvatar`, `EnvelopeCards`; appearance mapped in one place (`cards/cardArt.ts`).
- **Browser storage keys:** `locale` (written by `mount`), `notebook:v2:<gameId>:<playerId>`, `notebook:showPlayers`, `ui:collapsed:<id>`. Every access is wrapped in try/catch.

## 4. Game-specific requirements

The binding requirements of the whole repository (authority, identity, determinism, errors, i18n, styles, hot files, …) are in the platform's architecture §6. For this game in particular: a new socket command = `api/src/modules/game/commands/<name>.handler.ts` + one appended entry in `commands/index.ts`; a new `GameErrorCode` → `contracts/src/errors.ts` → EN+PL in `web/src/shared/errors/i18n.ts`; new private data → an API test proving another player's and a spectator's socket never receive it.
