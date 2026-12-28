# Protocol – The Last Alibi game API

The wire contract between the browser and `alibi-api` (`/games/alibi/api`, `/games/alibi/socket.io`). Zod schemas in `games/alibi/contracts/src` (`game/`, `rooms/`, `settings/`, `replay/`, `events.ts`, `errors.ts`, `testing/`) are the single source of truth; this page is a readable map of them. The session API the platform calls and the game token are the common game contract: [`docs/games/README.md`](../../../docs/games/README.md) (§B).

Non-2xx HTTP bodies are always `{ code: ErrorCode }`. Socket commands take an ack callback receiving `CommandResult` = `{ ok: true } | { ok: false, code }`; state changes are not returned in the ack, they arrive as pushes. **Payloads never contain the caller's identity** – it comes from the handshake token.

---

## C. Alibi game API (`/games/alibi/api`, `/games/alibi/socket.io`)

### C.1 HTTP

| Method & path | Body / headers | Response | Errors |
|---|---|---|---|
| `GET /games/alibi/api/health` | – | `{ status: "ok" }` | – |
| Session API (game contract §B.1) | bearer `PLATFORM_SECRET` | | |
| `GET /games/alibi/api/sessions/:id/replay` | `Authorization: Bearer <member JWT>` (player or spectator; `sessionId` claim must match) | `ReplayResponse` (§C.3) | `UNAUTHORIZED` (401), `REPLAY_NOT_AVAILABLE` (409: game in progress, or setup without a previous game) |
| `POST /games/alibi/api/testing/sessions` | game contract §B.4 | | `ENABLE_TEST_API=1` only |
| `POST /games/alibi/api/testing/sessions/:id/scenario` | `Scenario` (§C.6) | – | `ENABLE_TEST_API=1` only |

### C.2 Game socket

Connect with `io({ path: "/games/alibi/socket.io", auth: { token: <JWT> } })`. Refused (`connect_error` `UNAUTHORIZED`) for a bad signature or expiry, `game !== "alibi"`, an unknown session, or role `player` whose `sub` is not a player of the session (a spectator token works for any id). On connect the server emits `room:state`, `game:state` (if a game runs or finished) and – to players of that game only – `game:private`. Spectator sockets join only the session channel.

| Command | Payload | Who / when | Typical error codes |
|---|---|---|---|
| `room:choose_character` | `{ characterId }` | any player, setup | `CHARACTER_TAKEN`, `GAME_NOT_IN_LOBBY` |
| `room:start` | `{}` | host, setup, ≥ 2 players all with characters | `NOT_HOST`, `NOT_ENOUGH_PLAYERS`, `CHARACTER_REQUIRED` |
| `room:settings` | partial `RoomSettings` (house rules) | host, setup | `NOT_HOST`, `GAME_NOT_IN_LOBBY`, `INVALID_SETTINGS` |
| `room:new_game` | `{}` | host, `FINISHED` → setup (same session, new game id; does not start a game) | `NOT_HOST`, `GAME_NOT_FINISHED` |
| `room:end_game` | `{}` | host, `IN_PROGRESS` → setup: ends the game early without a result (same players and characters minus those who left, new game id; countdowns cancelled; `lastResult` cleared) | `NOT_HOST`, `GAME_NOT_IN_PROGRESS` |
| `turn:roll` | `{}` | active player | `NOT_YOUR_TURN`, `ALREADY_ROLLED`, `ALREADY_MOVED`, `ALREADY_SUGGESTED`, `DISPROVE_PENDING` |
| `turn:move` | `{ to: Location }` | active player after rolling | `NOT_ROLLED`, `UNREACHABLE`, `ALREADY_SUGGESTED` |
| `turn:passage` | `{}` | active player at turn start in a corner room | `NO_SECRET_PASSAGE`, `ALREADY_ROLLED`, `ALREADY_SUGGESTED` |
| `turn:suggest` | `{ suspect, weapon }` (room = current room) | active player | `CANNOT_SUGGEST` |
| `turn:disprove` | `{ cardId }` | the current disprover | `NOT_YOUR_DISPROVE`, `CARD_NOT_MATCHING` |
| `turn:accuse` | `{ suspect, weapon, room }` | active player | `NOT_IN_ROOM`, `WRONG_ROOM`, `ACCUSE_AFTER_SUGGESTION_DISABLED`, `DISPROVE_PENDING` |
| `turn:end` | `{}` | active player | `DISPROVE_PENDING` |

Common to game commands: `GAME_NOT_IN_PROGRESS`, `NOT_YOUR_TURN`, `PLAYER_ELIMINATED`; transport: `INVALID_PAYLOAD`, `UNAUTHORIZED`, `INTERNAL`.

**Spectators** (role `spectator`, or any member not in `players`) may send only `room:start`, `room:settings`, `room:new_game` and `room:end_game` (still host-only); every other command returns `NOT_A_PLAYER` (flag `allowSpectator` on the handler).

| Push | Audience | Payload |
|---|---|---|
| `room:state` | session | `RoomSummary` |
| `game:state` | session | `PublicGameState` |
| `game:private` | one player | `PrivateGameState` |

### C.3 State shapes (summary)

**`RoomSummary`** (the game session, `room:state` of the game socket) – `id` (current game id, changes when a new game starts; keys the notebook), `code` (= session id = platform room code), `hostId` (may be a spectator), `maxPlayers`, `phase` (`LOBBY` = game setup / `IN_PROGRESS` / `FINISHED` – the end screen, until `room:new_game`), `players[]` (`id`, `name`, `characterId?`, `presence` as reported by the platform; players who left a running game show as `away`), `lastResult` (`winnerId`, `winnerName`, `reason`, `envelope`) or null, `settings`. Spectators are not listed: a member whose id is not in `players` is a spectator.

**`RoomSettings`** – `accusationPlace`, `accuseAfterSuggestion`, `suggestAfterStaying`, `turnTimeLimitSec`, `disproveTimeLimitSec`, `roomCards`, `autoNotes` – house rules only (see [`features.md` §4.2](features.md#42-game-settings-house-rules)).

**`PublicGameState`** – `gameId`, `status`, `players[]` (`id`, `name`, `characterId`, `cardCount`, `eliminated`, `presence`), `turnOrder`, `turn` (`playerId`, `dice`, `hasMoved`, `pendingSuggestion` = `{ suggesterId, suggestion, disproverId }` or null), `pawns[]`, `weapons[]`, `events[]` (`{ seq, event }`, full history, oldest first), `winner`, `envelope` (only when finished), `settings`, `timer` (`kind`, `playerId`, `remainingMs`, `durationMs`) or null, `roomsWithCards[]`.

**`PrivateGameState`** – `gameId`, `playerId`, `hand`, `availableActions` (`roll`, `move`, `passage`, `suggest`, `accuse`, `end_turn`, `disprove`), `reachable[]`, `disproveRequest` (`suggesterId`, `suggestion`, `matchingCards`) or null, `seenCards[]` (`cardId`, `fromPlayerId`), `envelope` (eliminated accuser only) or null, `roomCards[]` (`roomId`, `cardId`; rooms the player has stood in).

**`ReplayResponse`** (`GET /sessions/:id/replay`) – `game` (`PublicGameState` of the finished game: status `FINISHED`, full event log, envelope, players at the end), `hands` (player id → cards), `envelope`, `roomCards[]` (`roomId`, `cardId`), `frames[]`. `frames.length = events.length + 1`: frame 0 = initial positions, frame *n* = after `events[n − 1]`. **`ReplayFrame`** – `pawns[]`, `weapons[]`, `eliminated[]` (player ids), `activePlayerId` (null before `game_started`), `lastRoll` (dice of the current turn, null until rolled), `shownCardId` (only on `card_shown` frames, from the k-th reveal), `known` (player id → cards that player knew at this step: own hand, cards shown to them, room cards seen).

**`Location`** – `{ kind: "cell", position: { row, col } }` or `{ kind: "room", roomId }` (a pawn is never "on a door").

### C.4 Game events (public log)

`game_started`, `rolled`, `moved`, `passage_used`, `suggested`, `cannot_disprove`, `card_shown` (who → to whom, **no card**), `no_one_disproved`, `accused` (with `correct`), `turn_ended`, `turn_skipped` (away), `turn_timed_out`, `disprove_timed_out` (precedes the automatic `card_shown`), `game_won` (`ACCUSATION` / `LAST_STANDING`).

Events never carry hidden card ids; the client derives the log text and notebook deductions from them.

### C.5 Error codes

Defined in `games/alibi/contracts/src/errors.ts` (`errorCodes`), mirrored from `GameErrorCode` in the domain, translated in `games/alibi/web/src/shared/errors/i18n.ts`.

- Transport / session: `INVALID_PAYLOAD`, `UNAUTHORIZED`, `ROOM_NOT_FOUND` (unknown session), `INTERNAL`.
- Setup and membership: `GAME_FULL`, `GAME_ALREADY_STARTED`, `PLAYER_NOT_FOUND`, `CHARACTER_TAKEN`, `NOT_HOST`, `NOT_ENOUGH_PLAYERS`, `CHARACTER_REQUIRED`, `GAME_NOT_IN_LOBBY`, `GAME_NOT_FINISHED`, `INVALID_SETTINGS`.
- Spectators and replay: `NOT_A_PLAYER` (403), `REPLAY_NOT_AVAILABLE` (409).
- Game: `GAME_NOT_IN_PROGRESS`, `NOT_YOUR_TURN`, `PLAYER_ELIMINATED`, `DISPROVE_PENDING`, `ALREADY_ROLLED`, `ALREADY_MOVED`, `NOT_ROLLED`, `UNREACHABLE`, `NO_SECRET_PASSAGE`, `CANNOT_SUGGEST`, `ALREADY_SUGGESTED`, `NOT_YOUR_DISPROVE`, `CARD_NOT_MATCHING`, `NOT_IN_ROOM`, `WRONG_ROOM`, `ACCUSE_AFTER_SUGGESTION_DISABLED`.

Adding a code: domain `GameErrorCode` → `errorCodes` → HTTP status in `games/alibi/api/src/shared/app-error.ts` → EN + PL translation.

### C.6 Test scenario API

`POST /games/alibi/api/testing/sessions/:id/scenario` (module loaded only with `ENABLE_TEST_API=1`; both e2e suites set it; `:id` = session id = platform room code). Applied to a **started** game; all fields optional; players referenced **by name** (nick). Schema: `games/alibi/contracts/src/testing/index.ts`.

| Field | Effect |
|---|---|
| `envelope` | Set the solution |
| `hands` | `{ playerName: CardId[] }` |
| `pawns` | `{ characterId: Location }` |
| `weapons` | `{ weaponId: RoomId }` |
| `dice` | Queue of upcoming rolls, e.g. `[[3,4],[1,1]]` |
| `activePlayer` | Make this player active with a fresh turn (the `game_started` event keeps the original `firstPlayerId`) |
| `summonedTo` | `{ playerName: RoomId }` – mark as summoned (may suggest without moving) |
| `roomCards` | `{ roomId: CardId }` – replaces dealt room cards (hands not adjusted) |
| `settings` | Override house rules of the running game |
| `timeLimitsMs` | `{ turn?, disprove? }` – override limits in ms and restart countdowns |

The replay's initial positions (`play.initial`) are set to the pawns and weapons **after** the scenario is applied, so a replay of a scenario game starts from the scenario's board.

The scenario file is append-only (hot file) – add fields, never restructure.

