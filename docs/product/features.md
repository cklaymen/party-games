# Features – what the platform offers

Functional reference of the **Party Games platform** (the shell `apps/platform-web` and `apps/platform-api`), grouped by screen. What a game shows inside the room is described by the game itself – The Last Alibi: [`games/alibi/docs/features.md`](../../games/alibi/docs/features.md). Each requirement has a stable id (`FR-<AREA>-<n>`, numbering: [`../README.md` → Ids](../README.md#ids)); section numbers and ids are kept from the former joint document, so some numbers are missing here (they live in the game's features). Reasons behind choices: [`decisions.md`](decisions.md); wire-level details: [`../technical/protocol.md`](../technical/protocol.md) and the game contract [`../games/README.md`](../games/README.md).

Code locations are given as hints (`feature folder` or file) so a reader – human or AI – can jump to the implementation.

---

## 1. Global (every screen)

The **shell** (`apps/platform-web`) is the page; the game (`games/alibi/web`) is mounted into it with Module Federation (ADR-23) and also runs standalone with the dev host (ADR-24).

| Id | Requirement | Where |
|---|---|---|
| FR-APP-1 | Three URLs: `/` (home), `/room/<code>` (the room – game picker or the selected game; its only address and the invite link) and `/games/<game>` (e.g. `/games/alibi`: creates a room with that game – at once with a remembered nickname, otherwise after a nickname form "New room: {game}" – then `/room/<code>`). History API router, no routing library. | `platform-web/src/shared/lib/router`, `app/screens.tsx` |
| FR-APP-2 | Shell header: square **Party Games** logo ("PARTY" above "GAMES", same width; a link home, "Party Games – home", on every screen; inside a room it first asks "Leave room" and confirming is the same as the room bar's "Leave room"), inside a room the nickname button, the language switch (**EN / PL**, default from `navigator.language`) and the theme switch (**Light / Dark / System**, default System). | `platform-web/src/app/AppHeader.tsx`, `features/theme`, `features/locale`, `features/nickname` |
| FR-APP-3 | Theme choice is stored in `localStorage` (`theme`) and applied before first paint by an inline script in the shell's `index.html` (no flash). The user's choice overrides the system preference. The game gets the theme through `data-theme` on `<html>` (same tokens). | `platform-web/src/features/theme` |
| FR-APP-4 | Language is stored in `localStorage`; `<html lang>` follows it. The shell passes it to the game (`ctx.settings`), which follows changes live. All UI text exists in EN and PL. | `platform-web/src/features/locale`, `game-slot/store.ts`, per-feature `i18n.ts` |
| FR-APP-5 | Server errors arrive as codes and are shown translated (EN/PL) – platform codes by the shell, game codes by the game. | `platform-web/src/shared/errors`, `games/alibi/web/src/shared/errors` |
| FR-APP-6 | The app keeps working when `localStorage`/`sessionStorage` throws (private mode etc.); only persistence is lost. | `packages/ui/src/storage.ts` and every store |
| FR-APP-7 | Animations run only under `prefers-reduced-motion: no-preference`; otherwise static colours/borders remain. | `packages/ui/src/styles.css`, `games/alibi/web/src/styles.css` |
| FR-APP-9 | **One tooltip behaviour** in the HTML UI (`@party-games/ui` → `Tooltip`): hover shows / leave hides (mouse), click or tap pins it, a second click, `Escape` or a press outside closes it; the bubble is linked with `aria-describedby`. Used by the Cards table headers and hand marker and by the setting explanations; the board's SVG tooltips follow the same rules. | `packages/ui/src/ui/Tooltip.tsx` |
| FR-APP-10 | The game is loaded only when a room has it selected; if the remote cannot be loaded the slot shows "The game could not be loaded. Please reload the page." A new game token (role change) is pushed to the game (`ctx.session`); the game reconnects without remounting. Shell and game share one CSS build (ADR-28). | `platform-web/src/features/game-slot` |

## 2. Home screen (join / create)

| Id | Requirement |
|---|---|
| FR-HOME-1 | Enter a nickname (2–24 characters, trimmed) and **Create room** – the server generates a 6-digit code and makes you host. The only game of the catalog (The Last Alibi) is selected at once, so you land in its setup at `/room/<code>` – as a spectator, like everyone: you become a player by picking a character (FR-LOBBY-8). |
| FR-HOME-2 | Or enter a **room code** (4–6 digits, digits-only input) and **Join room** (as a spectator, FR-HOME-5). |
| FR-HOME-3 | The last nickname is remembered in `localStorage` (`nickname`) and pre-filled. |
| FR-HOME-4 | Opening an invite link (`/room/<code>`) without a session shows "Join room {code}" (nickname only) with one **Join** button and a "Create a new room instead" option. The screen checks the room first (`GET /api/rooms/:code`); a malformed or unknown code reports `ROOM_NOT_FOUND` and disables Join. |
| FR-HOME-5 | Everyone joins a room as a **spectator** (also its creator), in every phase of the game; a member becomes a player in the game (Alibi: by picking a character, FR-LOBBY-8). Joining is refused with 20 spectators (`GAME_FULL`). The nickname must be unique among all members of that room (`NAME_TAKEN`, case-insensitive; the same nickname in another room is fine). |
| FR-HOME-7 | Below the nickname form: the live **public room list** (§16). |
| FR-HOME-6 | The footer shows the **build version**: UTC build time `YYYY-MM-DDTHH:MMZ`, optionally followed by the short commit hash (`2026-11-16T14:32Z (13c8392)`); `dev` when running `pnpm dev`. Computed at build time (`__APP_VERSION__` in `apps/platform-web/vite.config.ts`, `GIT_SHA` build arg in Docker). |

## 3. Session and reconnection

| Id | Requirement |
|---|---|
| FR-SES-1 | Creating/joining returns a platform **session token**; it identifies the member (player or spectator) for every room request and the room socket. Nicknames are never identity. With a game selected the room socket also delivers the member's **game token** (JWT with id, nickname and role), which the game uses for its own socket. |
| FR-SES-2 | The session is stored per room code in `sessionStorage` (this tab) with a `localStorage` fallback, so a refresh – or reopening the link after closing the tab – restores the member; the game then restores the character, hand and notebook. Two tabs in the same browser can be two different members. |
| FR-SES-3 | A fresh tab at `/` does not silently adopt another tab's room (the "last room" pointer is tab-only). |
| FR-SES-4 | While the room socket reconnects the room bar shows "Reconnecting…"; after reconnecting both servers push the full current state. |
| FR-SES-5 | **Change nickname** inside a room (header button → dialog); duplicates in the room are rejected (`NAME_TAKEN`). A player's new nickname also appears in the game. |
| FR-SES-6 | **Leave room** (room bar, at any time) removes the member from the room, forgets the session in this browser and returns home. A player who leaves a running game stays in it as permanently away (turns skipped). Kicked members return home with a notice. |

## 4. Room

### 4.0 Room (shell)

Code: `apps/platform-web/src/features/room`, API `apps/platform-api/src/modules/rooms`.

| Id | Requirement |
|---|---|
| FR-ROOM-1 | A room is shown as the **room bar** (region "Room", always visible, also during a game) above the content area. **Collapsed** it is one line: `#<code>`, the game's name (or "Choosing a game"), the game's own controls (`ctx.slots.bar`, e.g. Rules), then on the right the visibility (lock / globe icon, "Private" / "Public" from `sm`), the **player count** (users icon) and **spectator count** (eye icon) – each opens a popover with the members (FR-LOBBY-1) on hover or click – and the expand button (arrow, tooltip "Room settings", `aria-expanded`, accessible name "#<code> <game> Players: n"). A click on empty line space also toggles. **Expanded**: the actions **Share** (QR-code icon: copies the invite link `/room/<code>` and opens "Share room" with the link's QR code – always dark on white, in both themes – the room code `#<code>` under it and, when the copy worked, the success alert "Link copied to clipboard" – shared `Alert` from `@party-games/ui`; the dialog stays open when the bar collapses because play starts), **Change game** (host, when a game is selected), the game's controls (`ctx.slots.panel`, e.g. the host's **End game**, FR-END-5) and **Leave room**, centred in one row; below them a centred column (same width as the game's setup screen) with the room settings (FR-ROOM-4). **Expanded** in the picker and during the game's setup; it **collapses when play starts** (the game's `game.status`, ADR-27; also after a reload mid-game) and expands again when the game returns to setup. The user can toggle it any time. |
| FR-ROOM-2 | **Content area:** without a game – the **game picker** "Choose a game": one card per catalog game with its name and "{min}–{max} players" (min/max from the `GAMES` catalog; the game enforces them). Only the host can choose ("Play The Last Alibi"); others see "Waiting for the host to choose a game." With a game – the game itself (setup → play → end screen). There is no separate room lobby. The picker and the Alibi setup screen start right under the bars (`ScreenLayout top`), without the centring gap of the home screen. |
| FR-ROOM-3 | **Change game** (host, confirmation "The current game ends for everyone and the room returns to the game choice."): the game session is closed and everyone returns to the picker. Choosing a game again adds the players in join order; those the game refuses (over its maximum) become spectators. |
| FR-ROOM-4 | **Room settings** in the expanded room bar, as compact label–control rows without a heading: only **Visibility** (`private` / `public`, default private – public rooms are listed on the home screen, §16). The host edits it at any time; others see it read-only. It has an info button ("About: {setting}"). Not a game rule: the rules summary does not list it. Watching is always allowed (a public room from the list, a private one through the link, also during a game). |
| FR-LOBBY-1 | **Members** (popovers of the room bar counts, FR-ROOM-1): players ("Players (n/max)") with host badge, "(you)" and presence (offline / away), one per line; spectators ("Spectators (n)", or "No spectators") likewise. The game setup screen itself lists the players with their chosen characters and presence (no spectators, no room code). |
| FR-LOBBY-7 | If the host leaves or becomes away, the first present player becomes host, or – with no players left – the first present spectator, at any time (PD-37); the game follows (`host.changed`). When the last member (player or spectator) leaves, the room is deleted and the game session closed. |

## 14. Presence and absent players

| Id | Requirement |
|---|---|
| FR-PRES-1 | Presence per member across all their room sockets/tabs, kept by the platform: `online`, `offline` (disconnected for less than the grace period), `away` (longer). Grace period 30 s (`PRESENCE_GRACE_MS`, default `DEFAULT_GRACE_MS`). Changes of players are sent to the game (`player.presence`), which shows and applies them (PD-36). |
| FR-PRES-2 | **No game or game setup:** a member disconnected longer than the grace period is removed from the room (in setup the game removes the player first). |
| FR-PRES-4 | Presence is visible in the room bar's member lists, the setup player list and the players bar. |
| FR-PRES-5 | **Spectators:** a spectator disconnected longer than the grace period is removed from the room at any time; spectators never affect turns or timers. |
| FR-PRES-6 | **Host:** when the host becomes away, the first present player (else the first present spectator) becomes host at any time, so Start and "New game" are always available. Players who left the room during the game are dropped when "New game" is pressed. |

## 15. Privacy guarantees

| Id | Guarantee |
|---|---|
| FR-PRIV-8 | Public room list entries contain no names except the host's and nothing from the game except which game it is. The platform never receives game state. |

The platform never receives game state; the game's own guarantees (hands, envelope, shown cards, replay) are in the game's features.

## 16. Public room list (home screen)

Code: `apps/platform-web/src/features/public-rooms` (`usePublicRooms` connects to the `/rooms` namespace), API `apps/platform-api/src/modules/public-rooms`.

| Id | Requirement |
|---|---|
| FR-ROOMS-1 | The home screen subscribes to the unauthenticated `/rooms` namespace and shows the list live: full list on connect, then the full list again after any change of a room (at most once per second). No polling. |
| FR-ROOMS-2 | Every room with `visibility = public` is listed, whatever the game's phase (PD-35): rooms with a free seat first (no game counts as free), then by player count, then code. Empty state: "No public rooms – create your own". |
| FR-ROOMS-3 | An entry shows "{host}'s room", the code, the game ("The Last Alibi", or "Choosing a game"), players `n/max` (max from the catalog) and "{n} watching". No house rules. |
| FR-ROOMS-4 | One **Join** button per entry. It uses the nickname from the form above (2–24 characters; disabled otherwise) and joins as a spectator (FR-HOME-5); errors (`GAME_FULL`, `NAME_TAKEN`, `ROOM_NOT_FOUND` when the room vanished) are shown translated. |

## 17. Spectators

| Id | Requirement |
|---|---|
| FR-SPEC-1 | A member is a **player** or a **spectator** (a platform role). Everyone joins as a spectator (FR-HOME-5), at any time. Max 20 spectators (`MAX_SPECTATORS`). |
| FR-SPEC-4 | The host may be a spectator and still manages the room and the game (room settings, start, house rules, kick, "New game", "Change game"). |
| FR-SPEC-5 | The host can remove a spectator at any time (room bar). |
| FR-SPEC-6 | Spectators can change their nickname (unique among all members, FR-SES-5) and leave the room (FR-SES-6); presence: FR-PRES-5; privacy: FR-PRIV-6. |
