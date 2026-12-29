# Testing and Definition of Done

Repository-wide commands and Definition of Done, plus the platform's tests. Each game describes its own tests in `games/<id>/docs/testing.md` (The Last Alibi: [`games/alibi/docs/testing.md`](../../games/alibi/docs/testing.md)).

## Commands

```bash
pnpm install
pnpm --filter @mystery-game/game --filter @mystery-game/contracts --filter @party-games/game-sdk --filter @party-games/platform-contracts build   # dist packages, before api/web/typecheck
pnpm format        # Prettier + Tailwind class sorting: write (`pnpm format:check` only checks; *.md is not formatted)
pnpm lint          # builds the dist packages, then ESLint: independence, layer + feature boundaries
pnpm typecheck
pnpm test          # Vitest: ui, game-sdk, game-dev-host, platform-api, platform-web, alibi game/api/web
pnpm build
pnpm test:e2e      # builds the dist packages, then the game e2e (games/alibi/e2e), then the platform e2e (apps/e2e)
```

Single package/file: `pnpm --filter <package name> test -- <pattern>` (e.g. `@mystery-game/game`, `@mystery-game/api`, `@mystery-game/web`, `@party-games/platform-api`, `@party-games/platform-web`, `@party-games/game-sdk`).
One e2e suite: `pnpm --filter @mystery-game/game-e2e e2e` or `pnpm --filter @mystery-game/e2e e2e`. First e2e run: `pnpm --filter @mystery-game/e2e exec playwright install chromium`.

## Definition of Done

A change is done when:
1. `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e` are all green – **both e2e suites** (report failures with output; never claim success without running them). The e2e suites run in CI on every pull request to `main` (jobs `e2e (game)` and `e2e (platform)`); locally run only the specs you touched.
2. New UI text exists in EN and PL; new colours are tokens in both themes; it works on both viewports and both themes.
3. No boundary violations, no rule duplication in the UI.
4. Docs updated where behaviour, rules, contracts or decisions changed – the platform's in `docs/`, a game's in `games/<id>/docs/` (see [`../README.md`](../README.md#maintaining-these-docs)).

## Test levels

| Level | Tool | Location | What | Required for |
|---|---|---|---|---|
| Domain (rooms) | Vitest | `apps/platform-api/src/modules/rooms/domain/test` | Pure room rules (join, roles, names, host fallback, limits) | Every room rule change |
| Contract | Vitest | `packages/game-sdk/test` | Sign → verify round trip, wrong secret / expiry, schemas | Contract changes |
| API (platform) | Vitest + `@nestjs/testing` + `socket.io-client` | `apps/platform-api/test` | HTTP, room commands, presence, public list, membership flow against an **HTTP fake of the game API** | Every platform API change |
| Web | Vitest + Testing Library + jsdom | next to the code (`*.test.ts(x)`) in `apps/platform-web`, `packages/ui`, `packages/game-dev-host` | Pure selectors, deduction, notebook model, complex components, i18n key completeness | Logic in components/selectors |
| E2E (platform) | Playwright | `apps/e2e/tests/<feature>.spec.ts` | Platform scenarios with the real alibi game: room → game, roles, presence, preferences, MF | Every shell UI change and the room ↔ game path |

Game levels (domain, game API, game e2e): the game's testing doc.

Web component helpers: `renderWithRoom` (`apps/platform-web/src/test/renderWithRoom.tsx`) renders inside the room context. Game helpers: the game's testing doc.

**jsdom cannot sign JWTs with `jose`** (cross-realm `Uint8Array`): web tests build a fake token by hand (pattern in `packages/game-dev-host/src/devHost.test.ts`). Node tests (APIs, game-sdk) sign normally.

## E2E conventions (all suites)

- Projects: `mobile-chromium` (iPhone 13) and `desktop-chromium` (1440×900); some layout tests use 360×780.
- **Platform suite** (`apps/e2e`, `@mystery-game/e2e`): four webServers – platform-api :3100 (`E2E_PLATFORM_API_PORT`, `PRESENCE_GRACE_MS=5000`), alibi-api :3120 (`E2E_ALIBI_API_PORT`), alibi-web dev :5194 (`E2E_ALIBI_WEB_PORT`), platform-web dev :5174 (`E2E_WEB_PORT`, proxies everything). At most 2 workers: with more parallel browsers the dev servers' module requests stall and the game never mounts. Fixtures create N members in one room (separate browser contexts); Page Objects `JoinPage`, `RoomPage`, `GamePage` (the game inside the shell).
- Both suites use `ENABLE_TEST_API=1`. Deterministic game setup via the alibi scenario API ([`games/alibi/docs/protocol.md` §C.6](../../games/alibi/docs/protocol.md#c6-test-scenario-api)) – in the platform suite the session id is the room code and players are referenced by their real nicknames. There is no platform test API.
- Select with `getByRole` / `getByLabel` using **EN** names (tests run in `en-US`); `data-testid` only as a last resort.
- Privacy checks also assert that private text is **absent** from other players' DOM.
- `games/alibi/e2e` may import only alibi `contracts` and `game-sdk`; `apps/e2e` only `platform-contracts`, `game-sdk` and alibi `contracts`.

## Current suites

Domain (rooms): `rooms`. API (platform): `commands`, `presence`, `public-rooms`, `rooms`.
E2E (platform): `lobby`, `module-federation`, `preferences`, `presence`, `public-rooms`, `room-access`, `room-flow`, `spectators`.

## Areas that need extra care (regression hot spots)

1. **Host never lost:** host leaves while only spectators remain, host away (any state), spectating host leaves – the room keeps a present host (and the game gets `host.changed`) or is deleted when no member is left (`session.closed`) (`apps/platform-api/test`).
2. **Public list freshness:** every change of an entry (create, join, leave, role, settings incl. visibility, game selected/changed, delete, presence removal) reaches `/rooms` subscribers; a room switched to private disappears; entries carry no names but the host's (`apps/platform-api/test/public-rooms.test.ts`).
3. **Membership and presence mapping:** joining through the link during setup → player; when the game refuses → spectator (or the game's code with spectators off); kick / role switch during play refused with the game's code; "Change game" and the last member leaving close the session; a late event for a closed session is ignored; after the grace period a player is removed in setup but becomes `away` during play (platform tests use an HTTP fake of the game API, `apps/platform-api/test`; game side `games/alibi/api/test/sessions.test.ts`, `presence.test.ts`).
4. **Module Federation:** one React instance (no "invalid hook call"), the game's CSS does not restyle the shell (one CSS build, ADR-28), a role change does not remount the game (`apps/e2e/tests/module-federation.spec.ts`).
