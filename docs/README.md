# Documentation – Party Games

Reference documentation of the **current state** of the repository. It describes what *is*, not what is planned – the backlog lives only in the `todo.md` files.

## Three sets of documents

| Set | Where | Covers |
|---|---|---|
| **Platform** | `docs/` (this folder) | The repository as a whole (stack, layers, lint, commands, Definition of Done, deployment, CI) and the platform: shell, rooms, members and roles, presence, public list, choice of game |
| **All games** | [`docs/games/README.md`](games/README.md) | What the platform does for a game and what a game must implement: the platform ↔ game contract (session API, game token, `ctx`, shell ↔ game events), theme and language, shared UI and CSS, adding a game |
| **One game** | `games/<id>/docs/` | That game only: rules, features, decisions, architecture, its own API, tests, its backlog and history. The Last Alibi: [`games/alibi/docs/README.md`](../games/alibi/docs/README.md) |

**Scope rule.** Work on a game's mechanics changes only that game's docs. `docs/` and `docs/games/` change only when the platform, the repository setup or the platform ↔ game contract changes (`packages/game-sdk`, `packages/ui`, `packages/platform-contracts`, `apps/*`). If a game task seems to need a change there, it is a platform/contract change: stop and agree it with the owner first.

## Map (platform)

| Document | Answers | Read when |
|---|---|---|
| [`product/overview.md`](product/overview.md) | What the platform is, for whom, out of scope, glossary | Always first |
| [`product/features.md`](product/features.md) | Everything the platform does, screen by screen (`FR-*` ids) | Changing or testing shell / room behaviour |
| [`product/decisions.md`](product/decisions.md) | Platform decisions with reasons (`PD-*`) | Before "fixing" something that looks odd |
| [`technical/architecture.md`](technical/architecture.md) | Stack, packages and layers (lint), platform modules, URLs, connection, membership, presence, binding technical requirements, configuration, deployment, CI | Before larger code work anywhere |
| [`technical/protocol.md`](technical/protocol.md) | Platform HTTP endpoints, room socket, public list, error codes | Changing platform contracts |
| [`technical/adr.md`](technical/adr.md) | Repository, platform and contract decisions (`ADR-*`) | Before changing a structural choice |
| [`technical/testing.md`](technical/testing.md) | Commands, Definition of Done, platform tests, e2e conventions of all suites | Writing tests, finishing a task |
| [`games/README.md`](games/README.md) | The common rules and contract of every game | Touching the contract or building a game |
| [`todo.md`](todo.md) | Open platform backlog (in Polish) | Planning platform work |
| `todo-plan.md` | Agent task plan of the current batch – exists only while a batch is implemented | Implementing a planned task |
| [`history/`](history/) | Completed batches (`NN-<topic>/`) – **not current**; batches 01–08 cover platform and The Last Alibi together | Archaeology only |

## Sources of truth

When documents and code disagree, the order is:

1. **Code + tests** (the behaviour that ships).
2. A game's `game-rules.md` → "Implementation clarifications" (binding rule spec of that game).
3. The other current documents (platform, all games, one game).
4. `history/` folders – never authoritative.

Exact values (option lists, defaults, limits) are defined once in code; documents quote them and name the constant.

## Ids

Each set of documents numbers its entries **independently**:

- **Platform** (`docs/`): plain ids, continuing the old sequence – the next are `ADR-29`, `PD-42`, `FR-<AREA>-<next>`.
- **A game** (`games/<id>/docs/`): new ids carry the game's prefix and start at 1 – The Last Alibi: `ALIBI-ADR-1`, `ALIBI-PD-1`, `ALIBI-FR-<AREA>-1`. So a bare `ADR-30` in a commit or comment always means the platform.
- **Ids from before the split** (`FR-*`, `PD-1…41`, `ADR-1…28`) keep their numbers, whichever document they now live in (e.g. PD-12 and ADR-21 are in `games/alibi/docs/`) – they are referenced from code comments, commits and history.

Never renumber; mark removed entries as *superseded*.

## Work lifecycle (todo → plan → docs → history)

The platform (`docs/`) and every game (`games/<id>/docs/`) each have their own `todo.md`, optional `todo-plan.md` and `history/`. Work that spans both is written in the platform's `todo.md`, with the game's part pointed to from the game's `todo.md`.

1. **Requirements** – new work goes into the right `todo.md` (Polish), as numbered items with decisions.
2. **Plan (optional)** – a bigger batch is split into agent tasks in the matching `todo-plan.md` (template: [`history/03-house-rules-and-game-ux/plan.md`](history/03-house-rules-and-game-ux/plan.md)). The **last task of every plan is the documentation update** (step 4).
3. **Implement** – tick `[x]` in `todo.md` / `todo-plan.md` while working.
4. **Update the docs** – before a batch counts as done, describe the result in the current docs. Write the state, not the change history ("the notebook has …", not "we added …"):

   | What changed | Update |
   |---|---|
   | Shell / room behaviour | `product/features.md` (new `FR-*` ids) |
   | A game's behaviour, rule, option or default | that game's docs (`games/<id>/docs/README.md` has its own table) |
   | A platform choice, a "won't do" | `product/decisions.md` – new `PD-*` |
   | Platform endpoint, room command/event, error code | `technical/protocol.md` |
   | Session API, game token, `ctx`, shell ↔ game event, shared UI/CSS rule | `games/README.md` (+ an ADR for a structural choice) |
   | New package, layer rule, dependency, infrastructure | `technical/architecture.md`; a structural choice also gets an `ADR-*` in `technical/adr.md` |
   | Test approach, DoD, platform hot spot | `technical/testing.md` |
   | Scope of the platform | `product/overview.md` |
   | Run/deploy/env vars, CI | root `README.md` + `technical/architecture.md` §7 |

5. **Archive** – when every item is done: move `todo.md` (the done part) and `todo-plan.md` into a new folder `history/NN-<short-topic>/` of the same scope as `todo.md` and `plan.md` (next number), add the archive banner, add a row to that `history/README.md` (date, last commit, where it is now described), and leave only the open items in `todo.md`.

Small changes outside a batch skip steps 1–2 and 5, but step 4 always applies, in the same commit as the code.

## Maintaining these docs

- **Language:** English. Exception: `todo.md` files and archived `history/*/todo.md` are in Polish.
- **Do not keep ticked items in `todo.md`** after the batch is archived; their substance lives in the docs.
- Keep each fact in one place and link to it instead of copying. A game's docs link to the platform's for anything that is the same for every game.
