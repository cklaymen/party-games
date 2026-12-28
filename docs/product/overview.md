# Product overview – Party Games

## What it is

**Party Games** is an online platform for party games played in the browser. The platform (the **shell**) owns everything that is the same for every game: nickname, theme and language, **rooms** with invite links, players and spectators, presence, the public room list and the choice of game. Each game is an independent app (its own API and web) loaded into the shell; today the catalog has one game.

People meet in a **room** identified by a numeric code or invite link. Rooms are private by default; the host can make a room **public** so it appears on the home screen's live room list. Members are **players** or **spectators** (public view only). The room bar (one collapsible line: code, game, player count; expanded: invite link, members, room settings, "Change game", "Leave room") stays on screen above the game. A room has one address, `/room/<code>`; `/games/<game>` creates a room with that game. With one game in the catalog, creating a room selects it at once. Everyone enters as a spectator and becomes a player when the game accepts them (each game decides how – The Last Alibi: by picking a character in its setup).

The games: **The Last Alibi** (2–6 players) – [`games/alibi/docs/overview.md`](../../games/alibi/docs/overview.md).

## Product goals (requirements)

- **Games are independent:** a game owns only its mechanics; rooms, people and presence are the platform's ([`../games/README.md`](../games/README.md)).
- **Fair and private:** servers decide everything; the platform never sees game state.
- **Mobile first**, comfortable on a 360 px wide phone, responsive on desktop.
- **No accounts:** a nickname is enough; a page refresh or a short disconnection does not lose your seat.
- **Light / dark / system theme** and **Polish / English** interface.
- **Accessible:** every control has a role and accessible name; animations respect `prefers-reduced-motion`.
- **Absent members do not block a room:** after a grace period they leave, or the game treats them as away.

## Out of scope (current platform)

Accounts and login, matchmaking and searching/filtering the public room list, room names, chat (also for spectators), ranking/statistics and game history (later in the platform), transferring the host role manually, persistence across server restarts (all state is in memory).

## Glossary

| Term | Meaning |
|---|---|
| **Platform / shell** | Party Games: the page around the games (header, home, room bar) and `platform-api`. |
| **Game catalog** | The games the platform offers (`GAMES` in `platform-contracts`): id, min/max players, remote entry. Today: The Last Alibi (2–6). |
| **Room** | A platform table with a 4–6 digit code (generated codes have 6 digits) and invite link `/room/<code>`; holds the members, room settings and at most one selected game. |
| **Game session** | One running instance of a game for a room (session id = room code), opened when the game is selected and closed by "Change game" or when the room is deleted. |
| **Member** | Anyone in a room: a player or a spectator. Nicknames are unique among all members. |
| **Spectator** | A member who watches: sees only the public game state, never any cards. Becomes a player only when the game accepts (Alibi: in setup). |
| **Public room** | A room with `visibility = public`: listed on the home screen. Private rooms are reachable by code/link only. |
| **Host** | The room creator (or the next present member if the host leaves or is away). Manages room settings, chooses/changes the game, starts the game, sets house rules, starts a new game from the end screen, removes members. May be a spectator. |
| **Presence** | `online` / `offline` (disconnected < grace period) / `away` (longer); detected by the platform, applied by the game. |
| **Game token** | A JWT signed by the platform (member id, nickname, role, session, game) that a member's browser uses to talk to the game API. |
