# Product overview – The Last Alibi

## What it is

**The Last Alibi** is an online, real-time deduction board game for **2–6 players** ("who, with what, where"). It follows the mechanics of the classic Hasbro rulebook (2020 edition, traditional game without clue cards – see [`game-rules.md`](game-rules.md)) but has its **own identity**: its own title, neutral colour-named characters, its own artwork and board drawing. It must not be presented as Cluedo or reuse protected names/artwork.

The game runs inside a Party Games room ([`docs/product/overview.md`](../../../docs/product/overview.md)). Everyone enters as a spectator and becomes a player by picking a character in the **game setup**, where the host also sets house rules; once play starts newcomers watch. A finished game stays on an **end screen** with the solution and a step-by-step **replay** with all cards revealed; the host's "New game" brings everyone back to the setup of the same room.

## Product goals (requirements)

- **Faithful rules by default**, with deliberate, documented deviations and host-selectable house rules ([`decisions.md`](decisions.md)).
- **Fair and private:** the server decides everything; no client can see another player's cards, the envelope or cards shown to someone else.
- **Helpful but optional assistance:** a detective notebook that can deduce facts automatically (host can turn this off).
- **Paced play:** configurable turn and card-showing time limits; absent players do not block the game.
- Mobile first, both themes and languages, accessible – as every game on the platform.

## Out of scope (current game)

Bots/AI players, offline play, clue cards, joining a game already in progress **as a player** (joining as a spectator is possible), replays of games older than the last one, saved or shared (synchronised) replays.

## Glossary

Platform terms (room, member, spectator, host, presence, game token): [`docs/product/overview.md`](../../../docs/product/overview.md#glossary).

| Term | Meaning |
|---|---|
| **Game setup** | The game's phase before play (`LOBBY` in code): choose characters, set house rules, join as a player. |
| **End screen** | Game phase `FINISHED` after a win: final board, result, solution, "Review game" and (host) "New game". |
| **Replay** | Step-by-step review of the last finished game with every card revealed and "what player X knew" highlighting; each viewer navigates locally. |
| **Character / pawn** | One of six colour-named suspects (`red`, `yellow`, `white`, `green`, `blue`, `purple`). All six pawns are on the board even if unplayed. |
| **Card** | 21 cards: 6 suspects, 6 weapons, 9 rooms. |
| **Envelope** | The hidden solution: one suspect + one weapon + one room. |
| **Hand** | Cards dealt to a player. |
| **Room card** | A face-down card lying in a room (optional variant); belongs to nobody. |
| **Suggestion** | "I suspect X with Y in this room" – asks the other players to disprove. |
| **Disprove** | Showing one matching card privately to the suggester. |
| **Accusation** | Final guess of the envelope; wrong = eliminated. |
| **Eliminated** | Player who accused wrongly: no more turns, but still disproves. |
| **Summoned** | A player whose pawn was moved into a room by someone else's suggestion. |
| **Action section** | The sticky panel on the game screen showing what is happening and what I can do now. |
| **Notebook** (UI section "Cards") | The merged "my cards + notes" table with manual and automatic marks. |
| **Projection** | The server-built view of the game for everybody (public) or for one player (private). |
