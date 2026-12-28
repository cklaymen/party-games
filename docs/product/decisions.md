# Platform decisions

Decisions about *what* the Party Games platform does and why. Game decisions (rules, deviations from the rulebook, game UX) live with each game – The Last Alibi: [`games/alibi/docs/decisions.md`](../../games/alibi/docs/decisions.md). Architecture decisions: [`../technical/adr.md`](../technical/adr.md). Status is **Accepted** unless stated otherwise. Ids (`PD-*`) are stable and shared by both documents (one numbering); append new ones with the next free number.

Format: **Decision** · *Why* · *Consequences / where*.

---

## Shell

**PD-25 – Visible build version on the home screen.**
UTC build timestamp (minutes) plus optional short commit hash; `dev` locally. Computed at build time without git inside the Docker build (`.git` is ignored) – the hash is passed as `GIT_SHA`.
*Why:* lets testers report which build they played.

## Rooms, spectators and public list

**PD-28 – The host may be a spectator.**
The host role is independent of the member role: a spectating host manages the room (settings, start, kick, new game). When the host leaves, the first remaining player becomes host, else the first spectator; the room is deleted only when no players and no spectators remain.
*Why:* an organiser can run a table without playing; a room with only spectators left must still have someone in charge.

**PD-30 – Rooms are private by default; spectating is on by default.** *(Spectating part superseded by PD-40: watching is always allowed, `allowSpectators` is gone.)*
New rooms have `visibility = private` and `allowSpectators = on`. Both are **room** settings of the platform (room bar → "Room settings"; "Spectators can join"), not game rules, and the host may change them **at any time**, also during a game and on the end screen. `allowSpectators` matters once a game is selected: it allows joining as a spectator and the fallback to spectator when the game refuses a player.
*Why:* nobody's table appears on a public list without the host choosing it; within a room watching is harmless (public state only) and convenient. They are not game rules, so changing them mid-game is fair, and it lets the host hide a game from the public list or close it to new spectators (e.g. against trolls).

**PD-31 – Public room list without names except the host's.** *(Superseded by PD-35.)*
Public rooms are listed live on the home screen (lobby rooms; running games only with spectators allowed; never `FINISHED`). An entry shows the host's nickname, counts, phase and a settings summary – no other members' names, nothing from the game.
*Why:* enough to choose a table; the list is readable without a session, so it must not expose people who did not create the room.

## Game platform (batch 07)

**PD-32 – Party Games: the platform owns rooms and people, the game decides who plays.**
The product is a platform (shell) into which games are loaded; The Last Alibi is the first game. Nickname, theme, language, rooms, roles, invitations, the public list and presence belong to the platform; the game keeps only its setup (characters, house rules), play, end screen and replay. The platform asks the game to add or remove a player and the game accepts or refuses (`GAME_FULL`, `GAME_ALREADY_STARTED`); the catalog's min/max are only shown, the game enforces them.
*Why:* rooms, presence and spectators are the same for every party game; later chat, accounts and rankings belong there too. Letting the game decide keeps its rules (seat limits, no joining mid-play) in one place. *Where:* ADR-22.

**PD-33 – Join through the invite link until play starts.** *(Superseded by PD-39 and PD-40: one room address; everyone joins as a spectator and becomes a player in the game.)*
Anyone with the link (`/room/<code>` or `/games/alibi/<code>`) chooses a nickname and "Join" (player, default) or "Watch". During the game setup a free seat makes them a player at once. When the game refuses (full, or play has started) they become a spectator if the room allows spectators, otherwise they get the game's error. Joining as a spectator after a game is selected also needs `allowSpectators` (`SPECTATORS_DISABLED`). Kicking a player and switching roles work only while the game agrees (alibi: setup); after "New game" a spectator can become a player again.
*Why:* friends arriving late should not need a new room; the same flow works for any future game.

**PD-34 – "Change game" returns everyone to the game picker.**
The host (with a confirmation) closes the game session; the room shows the game picker. Choosing a game adds the players in join order and the extra ones become spectators. With a single game in the catalog it is selected automatically when the room is created, so there is no separate room lobby and no "Go to game" button.
*Why:* one room can host several games in a row without re-inviting people; with one game the picker would be an empty step.

**PD-35 – Public list: every public room, no house rules.**
Every room with `visibility = public` is listed, whatever the game's phase (the platform does not know it): host's nickname, game, players `n/max`, spectators and one **Join** button – no house-rules summary, no phase. A public room on the end screen is listed too; joining then follows PD-33. Supersedes PD-31 (names still: only the host's).
*Why:* the platform must not read game state; one button with the game's decision behind it is simpler than predicting what is possible.

**PD-36 – Absence: the platform states it, the game decides the effect.**
After the grace period (30 s) a spectator, or anyone in a room without a game, is removed from the room. A player of a game is first offered to the game for removal (reason `kicked`): in the game setup the game removes them and they leave the room; during play or on the end screen the game refuses, so they stay in the room as **away** and the game skips their turns and shows cards for them. A returning player continues normally. Until they return, the platform asks again after every grace period, so once the game is back in setup ("New game") the away player is removed; a failed game API call is retried the same way.
*Why:* keeps the former behaviour (PD-15) without the platform knowing the game's phase.

**PD-37 – An away host is replaced at any time.**
When the host becomes away (or leaves), the first present player becomes host, else the first present spectator – in any state of the room, not only on the end screen. The game is told (`host.changed`), so start, house rules and "New game" follow the new host.
*Why:* a room must never be stuck without someone able to start or change the game; the platform cannot tell which game phase needs a host.

**PD-38 – "Leave room" at any time.**
The room bar has "Leave room" in every state. The member is removed from the room for good and the browser forgets the session; a player of a running game stays in it as permanently away (turns skipped). The last member leaving deletes the room and closes the game session.
*Why:* the room bar is always visible, so leaving is always possible; the game's rule decides what a departure means mid-play.

## Room address, roles and room bar (batch 08)

**PD-39 – One room address: `/room/<code>`.**
A room always lives at `/room/<code>`, also with a game selected; it is the invite link and the game's `basePath`. `/games/<game>` (e.g. `/games/alibi`) is an entry point that creates a room with that game – at once with a remembered nickname, otherwise after a nickname form – and then opens `/room/<code>`. The old `/games/<game>/<code>` and the URL replacement on game changes are gone.
*Why:* one link to share and bookmark, no URL jumping when the host changes the game; a game can still be linked to directly (a "play Alibi" link) without exposing room codes.

**PD-40 – Everyone joins as a spectator; roles come from the game's choice.**
Every member enters a room as a spectator, also its creator; there is no role on the join request and no role toggle in the room bar. A member becomes a player by what the game offers (Alibi: clicking a free character; "Give up my seat" goes back), through the shell's `room:set_role`; the game may refuse (`GAME_FULL`, `GAME_ALREADY_STARTED`) and shows the reason. Watching is always allowed (`allowSpectators` and `SPECTATORS_DISABLED` are gone): a public room from the list, a private one through the link, also during a game.
*Why:* picking a character is the natural "I play" in a party game; a separate role choice before seeing the table was confusing and duplicated the game's own seat rules. Watching only ever shows the public state, so a setting to forbid it added little. Supersedes PD-33 and the spectating part of PD-30. *Where:* ADR-25.

**PD-41 – A collapsible room bar.**
The room bar collapses to one line (`#<code>`, game or "Choosing a game", player count); expanded it shows members, actions (copy link, change game, leave) and the settings (only Visibility). Collapsed by default with a game, expanded in the game picker.
*Why:* during a game the board needs the space; the room details are needed mostly while gathering people.
