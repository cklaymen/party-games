# Protocol – platform API

The wire contract between the browser and `platform-api`. Zod schemas in `packages/platform-contracts/src` (`rooms.ts`, `session.ts`, `public-rooms.ts`, `games.ts`, `events.ts`, `errors.ts`) are the single source of truth; this page is a readable map of them. The other contracts:

- **Platform ↔ game** (session API, game token, `ctx`, shell ↔ game events): [`../games/README.md`](../games/README.md) – `packages/game-sdk`.
- **Each game's own API** (browser ↔ game server) – The Last Alibi: [`games/alibi/docs/protocol.md`](../../games/alibi/docs/protocol.md).

Non-2xx HTTP bodies are always `{ code: ErrorCode }`. Socket commands take an ack callback receiving `CommandResult` = `{ ok: true } | { ok: false, code }`; state changes are not returned in the ack, they arrive as pushes. **Payloads never contain the caller's identity** – it comes from the handshake token.

---

## A. Platform API (`/api`, `/socket.io`)

### A.1 HTTP (prefix `/api`)

| Method & path | Body / headers | Response | Errors |
|---|---|---|---|
| `GET /api/health` | – | `{ status: "ok" }` | – |
| `POST /api/rooms` | `{ playerName, game? }` | `RoomSessionResponse` = `{ room: RoomSummary, session: { playerId, token } }`. `game` (or else the only catalog game) is selected at once and its session opened; the host starts as a spectator (no players yet). | `INVALID_PAYLOAD` (also an unknown `game`) |
| `POST /api/rooms/join` | `{ playerName, roomCode }` | `RoomSessionResponse`. Always as a spectator, in any phase; the member becomes a player with `room:set_role` (from the game, ADR-25). | `ROOM_NOT_FOUND`, `NAME_TAKEN`, `GAME_FULL` (20 spectators) |
| `GET /api/rooms/:code` | – | `RoomInfo` = `{ code, game, playerCount, maxPlayers }` (`maxPlayers` from the catalog, null without a game; used by the invite-link screen) | `ROOM_NOT_FOUND` (also for a malformed code) |
| `GET /api/rooms/:code/session` | `Authorization: Bearer <session token>` | `RoomSessionResponse` (restore after refresh) | `UNAUTHORIZED` |

Validation: `playerName` 2–24 chars trimmed, unique in the room (case-insensitive); `roomCode` 4–6 digits (generated codes have 6).

### A.2 Room socket (default namespace, path `/socket.io`)

Connect with `auth: { token: <session token> }`; a bad token → `connect_error` `UNAUTHORIZED`. On connect the server emits `room:state` and, with a selected game, `game:token` (only to that member).

| Command | Payload | Who / when | Typical error codes |
|---|---|---|---|
| `room:kick` | `{ playerId }` (a player or spectator id) | host; a player only while the game agrees (alibi: setup) | `NOT_HOST`, `CANNOT_KICK_SELF`, `PLAYER_NOT_FOUND`, `GAME_ALREADY_STARTED` |
| `room:rename` | `{ name }` | any member (players' new nick goes to the game as `player.renamed`) | `NAME_TAKEN` |
| `room:settings` | `{ visibility? }` | host, any time | `NOT_HOST`, `INVALID_SETTINGS` |
| `room:set_role` | `{ role: "player" \| "spectator" }` | any member; same role = no-op; with a game the game must agree. Sent by the shell on the game's `role.requested` (game contract §B.3). | `GAME_FULL`, `GAME_ALREADY_STARTED` |
| `room:select_game` | `{ game }` | host, only while no game is selected | `NOT_HOST`, `GAME_ALREADY_SELECTED` |
| `room:change_game` | `{}` | host; closes the game session (`session.closed`, waited for, so selecting the game again gets a fresh session), `game` → null | `NOT_HOST` |
| `room:leave` | `{}` | any member; removes the member for good (ack first, then the server closes all the member's sockets). A player of a running game stays there as permanently away (reason `left`). | – |

Transport errors: `INVALID_PAYLOAD`, `UNAUTHORIZED`, `INTERNAL`.

| Push | Audience | Payload |
|---|---|---|
| `room:state` | room, after every change (also presence) | `RoomSummary` |
| `game:token` | one member: on connect, to everyone after `room:select_game`, to the member after `room:set_role` | `{ game, role, token }` – the member's game JWT (game contract §B.2) and its role; the shell remounts the game only when `game` or `role` differs from the token it holds (a reconnect keeps the mounted game) |
| `room:kicked` | the kicked member's sockets (then disconnected) | – |

**`RoomSummary`** – `code`, `hostId`, `game` (`GameId` or null = game picker), `players[]` and `spectators[]` (`id`, `name`, `presence` = `online` / `offline` / `away`; players in join order), `settings` (`visibility` `private` / `public`; default `DEFAULT_ROOM_SETTINGS` = private). Watching is always allowed. The platform never stores the game's own phase.

### A.3 Public room list – namespace `/rooms`

Unauthenticated (no token, same `/socket.io` path), read-only: no client commands.

| Event | When | Payload |
|---|---|---|
| `rooms:list` | on connect; then after any room change (create, join, leave, role, settings, game selected/changed, delete, presence removal), throttled to one broadcast per `PUBLIC_ROOMS_THROTTLE_MS` = 1000 ms | `PublicRoom[]` – full list |

**`PublicRoom`** – `code`, `hostName`, `game` (or null), `playerCount`, `maxPlayers` (from the catalog, null without a game), `spectatorCount`. Listed: every room with `visibility = public`, whatever the game's phase (the platform does not know it). Order: free seat first (`maxPlayers` null counts as free), then `playerCount` desc, then code.

### A.4 Error codes (`packages/platform-contracts/src/errors.ts`)

`INVALID_PAYLOAD`, `UNAUTHORIZED`, `ROOM_NOT_FOUND`, `NAME_TAKEN`, `INTERNAL`, `PLAYER_ALREADY_JOINED`, `PLAYER_NOT_FOUND`, `NOT_HOST`, `CANNOT_KICK_SELF`, `INVALID_SETTINGS`, `GAME_ALREADY_SELECTED`, and the game's refusals `GAME_FULL`, `GAME_ALREADY_STARTED` (passed through unchanged). Status map: `apps/platform-api/src/shared/app-error.ts`; texts EN+PL: `apps/platform-web/src/shared/errors/i18n.ts`.
