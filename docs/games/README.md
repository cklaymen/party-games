# Games on the platform – common rules and the game contract

What every game in `games/<id>/` must know about the Party Games platform: what the platform does for it, what the game must implement, and the contract between them (`@party-games/game-sdk`). This document is shared by all games; each game describes its own rules, features and API in `games/<id>/docs/` (The Last Alibi: [`games/alibi/docs/README.md`](../../games/alibi/docs/README.md)). Platform internals: [`../technical/architecture.md`](../technical/architecture.md). Reasons: ADR-22…28 in [`../technical/adr.md`](../technical/adr.md).

> **Scope.** This file changes only when the platform ↔ game contract changes (`packages/game-sdk`, the shell's `GameSlot`, `packages/ui`, the catalog in `packages/platform-contracts`). Work on a single game's mechanics never edits it – if a game task seems to need a change here, it is a contract change: stop and agree it first.

## A. What the platform does and what a game does

| Platform (shell + `platform-api`) | Game (`games/<id>/{game,contracts,api,web,e2e}`) |
|---|---|
| Nickname, theme, language, rooms and invite links, members and roles (player / spectator), host and host fallback, presence detection, public room list, choice of game | Its own setup (e.g. characters, house rules), play, visibility of its data, timers, end screen, replay |
| Asks the game to add / remove a player and reacts to a refusal | Decides who plays (`GAME_FULL`, `GAME_ALREADY_STARTED`, …) – seat limits live only in the game |
| Reports facts: presence, renames, host changes, session closed | Decides what a fact means for its rules (e.g. skip an away player's turn) |
| Signs a JWT per member and game | Verifies the JWT on its socket and HTTP calls; identity never from payloads |
| Never knows the game's phase or state | Reports only `game.status { playing }` to the shell |

### A.1 Rules every game follows

- **Independence (lint-enforced):** a game imports only `@party-games/game-sdk` and `@party-games/ui` besides its own packages; the platform never imports a game; a game's e2e imports only its contracts and `game-sdk`.
- **Server is authoritative** (ADR-2): the game web sends intents and renders what the game server allows; it never validates moves or decides visibility.
- **Error codes, not texts** (ADR-4): the game's server sends codes, the game's web translates them (EN + PL). The game's refusal codes for the session API are listed in `gameRefusalCodes` (`game-sdk/session.ts`); the platform passes them through unchanged.
- **Everything from the shell comes through `ctx`** (§B.3): token, member, locale, slots, events. No `window` events, no globals, no imports between micro-frontends (ADR-25).
- **Look:** shared components, i18n helpers and the storage helper from `@party-games/ui` (`ModalDialog` renders in a portal on `document.body`, so a dialog opened from `ctx.slots` stays visible when the room bar collapses); colours only as CSS tokens defined for light and dark (`data-theme` on `<html>` is set by the shell). The game's own tokens and component CSS go in `games/<id>/web/src/game.css` (no Tailwind import); its standalone page loads `games/<id>/web/src/styles.css` (ADR-28).
- **Accessibility, motion, storage:** every control has a role and accessible name; animations only under `prefers-reduced-motion: no-preference`; `localStorage` always in try/catch.
- **State:** each service keeps its own state; a game never reads the platform's data (and vice versa).

### A.2 Adding a game – checklist

1. `games/<id>/{game,contracts,api,web,e2e}` following the alibi layout, plus `games/<id>/CLAUDE.md` and `games/<id>/docs/` (README, features, rules, decisions, architecture, protocol, testing, todo, history).
2. **API:** the session API (§B.1) under `/games/<id>/api` with bearer `PLATFORM_SECRET`, JWT verification (§B.2) on the socket (`/games/<id>/socket.io`), test sessions (§B.4) only with `ENABLE_TEST_API=1`.
3. **Web:** a Module Federation remote exposing only `./mount` (`MountGame`, ADR-23) built with `base: /games/<id>/`, and a standalone entry with `startDevHost` (ADR-24).
4. **Platform side (one-time, a platform change):** an entry in `GAMES` (`packages/platform-contracts/src/games.ts`: id, min/max players, `remote`), the remote in `apps/platform-web/vite.config.ts` and `features/game-slot/remotes.ts`, `GAME_API_URL_<ID>` in platform-api, `@source` + `@import` of the game's `game.css` in the shell's `styles.css` and the game's `src/**` in `apps/platform-web/turbo.json` (ADR-28), nginx / Vite proxy routes, compose service, lint rules in `eslint.config.mjs`.
5. **Tests:** the game's own standalone e2e suite; the platform suite covers the path room → game.

## B. The game contract (`@party-games/game-sdk`)

### B.1 Session API (platform → game)

Served by every game under its own prefix (alibi: `/games/alibi/api`). `Authorization: Bearer <PLATFORM_SECRET>`; internal network only. `sessionId` = the room code (one session per room at a time). Wrong/missing bearer → 401 `UNAUTHORIZED`; bad body → 400 `INVALID_PAYLOAD`.

| Method & path | Body | Response |
|---|---|---|
| `POST /sessions` | `{ sessionId, hostId }` | 201 `{ ok: true }`; idempotent for the same `sessionId` |
| `POST /sessions/:id/players` | `{ id, nick }` | 200 \| 409 `{ code: "GAME_FULL" \| "GAME_ALREADY_STARTED" }` \| 404 `ROOM_NOT_FOUND` (unknown session). An existing player = 200, unchanged. |
| `DELETE /sessions/:id/players/:playerId?reason=left\|kicked\|spectate` | – (reason required) | 200 \| 409 `GAME_ALREADY_STARTED` \| 404 `PLAYER_NOT_FOUND`. Alibi: setup – removed for any reason; play / end screen – `left` = permanently away, other reasons refused. Removal closes that player's game sockets. |
| `POST /sessions/:id/events` | `SessionEvent` | 200 `{ ok: true }`; ignored for an unknown or closed session |

**`SessionEvent`**:
- `player.presence` `{ playerId, status: online | offline | away }` – players only; alibi: `away` during play → `resolveAway` (turn skipped, card shown); back `online` → normal turns. In setup the game does not remove an away player – the platform removes them with `DELETE …?reason=kicked`, asked again after every grace period until it succeeds or the player returns.
- `player.renamed` `{ playerId, nick }`.
- `host.changed` `{ hostId }` – the host may be a non-player (spectator); host-only game commands check it.
- `session.closed` – the game deletes the session and disconnects all its sockets.

### B.2 Player token (JWT)

The platform signs one JWT per member and game (`signGameToken`, HS256 with `PLATFORM_SECRET`, 24 h): claims `sub` (member id), `nick`, `role` (`player` / `spectator`), `sessionId`, `game`. The game verifies it (`verifyGameToken`) on its socket and HTTP calls. A token is reissued (`game:token`) when the member's role changes; a removed player's old token is refused.

### B.3 Shell → game web

The game web exposes `./mount` (Module Federation, ADR-23): `mount(el, ctx) → unmount`, where `ctx: GameHostContext` = `{ session: Observable<{ token, me: { id, nick, role } }>, settings: Observable<{ locale }>, basePath, emit, events, slots: { bar, panel } }` (a new role pushes a new `session`; the game reconnects, it is not remounted) (`basePath` = `/room/<code>`; `slots` = containers in the shell's room bar the game fills, ADR-27). The theme comes from `data-theme` on `<html>`.

Events (ADR-25), discriminated unions in `game-sdk/host.ts`:

| Direction | Event | Meaning |
|---|---|---|
| game → shell (`ctx.emit`) | `{ type: "role.requested", role }` | The member asks to become a player (Alibi: clicked a free character) or a spectator ("Give up my seat"). The shell sends `room:set_role`; on success the new `game:token` is pushed to `ctx.session` (no remount). |
| game → shell (`ctx.emit`) | `{ type: "member.kick.requested", memberId }` | The host removes a member (Alibi: Remove in the setup player list). The shell sends `room:kick`. |
| shell → game (`ctx.events`) | `{ type: "member.kick.refused", code }` | The kick was refused (e.g. `GAME_ALREADY_STARTED`); the game shows the code. |
| game → shell (`ctx.emit`) | `{ type: "game.status", playing }` | Sent on mount and on every change (Alibi: `playing` = phase is not `LOBBY`). The shell collapses the room bar while playing and expands it otherwise (ADR-27). |
| shell → game (`ctx.events`) | `{ type: "role.refused", code }` | The request was refused (`GAME_FULL`, `GAME_ALREADY_STARTED`, …); the game shows the code. |

### B.4 Test sessions (`ENABLE_TEST_API=1` only)

`POST /testing/sessions { players, spectators }` → 201 `{ sessionId, tokens: [{ id, nick, role, token }] }` (schemas in `game-sdk/testing.ts`; used by the dev host and the game e2e). Alibi: `sessionId` = 6 digits, nicks "Player N" / "Spectator N", host = the first player.
`POST /testing/sessions/:id/role { token, role }` → 200 `{ token }`: what the platform does on `role.requested` (adds / removes the token's member as a player, returns a token with the new role); 409 `{ code }` when the game refuses, 401 for a token of another session. The dev host uses it and pushes the new token to `ctx.session` (no remount, no reload).
