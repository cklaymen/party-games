# Documentation – The Last Alibi

Reference documentation of the **current state** of the game The Last Alibi (`games/alibi/*`). It describes what *is*, not what is planned – the backlog lives only in [`todo.md`](todo.md).

The game runs inside the Party Games platform but is documented on its own. What is the same for every game – the platform ↔ game contract, `ctx`, theme and language, shared UI and CSS – is in [`docs/games/README.md`](../../../docs/games/README.md); the repository (commands, layers, lint, Definition of Done, deployment) and the platform in [`docs/README.md`](../../../docs/README.md).

**Scope rule.** Work on this game changes only the files in this folder (and the game's code). Platform docs (`docs/`) and the common game docs (`docs/games/`) change only together with the platform or the contract (`packages/*`, `apps/*`) – if a task here seems to need that, stop and agree it with the owner first.

## Map

| Document | Answers | Read when |
|---|---|---|
| [`overview.md`](overview.md) | What the game is, goals, out of scope, game glossary | Always first |
| [`features.md`](features.md) | Everything the game does, screen by screen (`FR-*` ids) | Changing or testing any game behaviour |
| [`game-rules.md`](game-rules.md) | Game rules; the **"Implementation clarifications"** section is binding | Touching `games/alibi/game` or anything rule-related |
| [`decisions.md`](decisions.md) | Rule and game UX decisions, deviations from the rulebook, with reasons (`PD-*`) | Before "fixing" something that looks like a deviation |
| [`architecture.md`](architecture.md) | Game modules, command pipeline, projections and privacy, timers, web design | Before larger code work in the game |
| [`protocol.md`](protocol.md) | Game HTTP endpoints, game socket commands/events, state shapes, error codes, scenario API | Changing the game's contracts, API or client communication |
| [`adr.md`](adr.md) | Game architecture decisions (`ADR-*`) | Before changing a structural choice of the game |
| [`testing.md`](testing.md) | Game test levels, helpers, game e2e suite, hot spots | Writing tests for the game |
| [`todo.md`](todo.md) | Open game backlog (in Polish) | Planning game work |
| `todo-plan.md` | Agent task plan of the current game batch – exists only while it is implemented | Implementing a planned task |
| [`history/`](history/) | Completed game batches – **not current** | Archaeology only |

## Sources of truth

1. **Code + tests** (the behaviour that ships).
2. [`game-rules.md`](game-rules.md) → "Implementation clarifications" (binding rule spec; code must follow it – a mismatch is a bug in one of them).
3. The other documents in this folder (and the platform's for what they link to).
4. `history/` – never authoritative.

Exact values (option lists, defaults, limits) are defined once in code; documents quote them and name the constant, e.g. `DEFAULT_ROOM_SETTINGS` in `games/alibi/game/src/shared/types.ts`. **Ids:** new entries here get the game's prefix and their own numbering from 1 – `ALIBI-ADR-1`, `ALIBI-PD-1`, `ALIBI-FR-<AREA>-1`; ids from before the split (`FR-*`, `PD-*`, `ADR-*`) keep their numbers. Never renumber ([`docs/README.md` → Ids](../../../docs/README.md#ids)).

## Work lifecycle

Same as the platform's ([`docs/README.md` → Work lifecycle](../../../docs/README.md#work-lifecycle-todo--plan--docs--history)), with this folder's `todo.md`, `todo-plan.md` and `history/`. Step 4 – what to update:

| What changed | Update |
|---|---|
| Anything visible or behavioural | `features.md` – extend the right section; new `ALIBI-FR-*` ids |
| A rule, a house rule, a default | `game-rules.md` → Implementation clarifications; settings table in `features.md` §4.2 |
| A choice between alternatives, a deviation from the rulebook, a "won't do" | `decisions.md` – new `ALIBI-PD-*` |
| Game socket command, event, state field, error code, endpoint, scenario field | `protocol.md` |
| New game module, pattern, dependency | `architecture.md`; a structural choice also gets an `ALIBI-ADR-*` in `adr.md` |
| Test approach, new hot spot | `testing.md` |
| Scope of the game | `overview.md` |
| Something every game would need (contract, `ctx`, shared UI) | not here – a platform/contract change (`docs/games/README.md`), agree it first |
