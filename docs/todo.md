# TODO

Otwarty backlog **platformy i całego repozytorium** / wymagania bieżącej partii prac. Backlog gry The Last Alibi: [`games/alibi/docs/todo.md`](../games/alibi/docs/todo.md). Cykl życia (todo → plan → aktualizacja dokumentacji → archiwum w `history/NN-<temat>/`): [`docs/README.md` → Work lifecycle](README.md#work-lifecycle-todo--plan--docs--history). Obecny stan aplikacji: [`docs/README.md`](README.md). Zakończone partie: [`history/`](history/README.md).

## Do zrobienia – partia 09: udostępnianie pokoju kodem QR

**Cel:** łatwe zaproszenie osoby obok – telefonem skanuje kod QR i od razu jest w pokoju.

Plan: [`todo-plan.md`](todo-plan.md).

- [ ] **Przycisk „Udostępnij” zamiast „Kopiuj link zaproszenia”** w rozwiniętym pasku pokoju (to samo miejsce), ikona kodu QR (`QrCode` z `lucide-react`).
- [ ] **Jedno kliknięcie robi dwie rzeczy:**
  - kopiuje link do pokoju (`<origin>/room/<code>`) do schowka, jak dotąd;
  - otwiera okienko (`ModalDialog`) „Udostępnij pokój”.
- [ ] **Okienko:**
  - kod QR z linkiem do pokoju (po zeskanowaniu otwiera się pokój – ten sam ekran co dla linku zaproszenia);
  - pod kodem QR kod pokoju `#<code>`, duży;
  - pod nim krótki komunikat „Link skopiowany do schowka” (`role="status"`); gdy schowek zawiedzie – brak komunikatu, okienko i QR działają normalnie;
  - zamknięcie: „Zamknij”, Escape, klik w tło (jak w innych okienkach).
- [ ] **QR zawsze ciemny na jasnym tle z marginesem** (także w ciemnym motywie), żeby skanery go czytały.
- [ ] **Biblioteka:** `qrcode.react` (`QRCodeSVG`) – mała, bez zależności, renderuje SVG.

### Dokumentacja (ostatnie zadanie planu)

`docs/product/features.md` (FR-ROOM-1), `docs/technical/architecture.md` (komponent w `features/room`). Na koniec archiwizacja do `history/NN-<temat>/` (numer według kolejności archiwizacji).

## Do zrobienia – partia 06: stan w Redisie, panel administratora, logi błędów

**Cel:**
1. Deploy (restart dowolnego API) **nie przerywa trwających gier**.
2. Administrator widzi wszystkie pokoje i zakończone partie i może dyskretnie zajrzeć do pokoju.
3. Błędy serwerów i przeglądarki widać w panelu.

Wymagania są opisane pod podział platforma / gra (partia 07 – zrealizowana, [`history/07-game-platform/`](history/07-game-platform/)). Partia obejmuje platformę i grę, więc jest opisana tutaj; część Alibi wskazuje [`games/alibi/docs/todo.md`](../games/alibi/docs/todo.md).

**Zasada: maksymalnie prosto.** Redis jest zawsze (bez alternatywnej implementacji w pamięci). **Każdy serwis ma swój Redis** i nie czyta danych innego serwisu. Panel administratora jest częścią platformy i **reużywa istniejących widoków** (lista pokoi, widok widza, przegląd partii) – dokłada tylko to, czego zwykły użytkownik nie widzi.

### 1. Stan w Redisie

- [ ] **Redis zawsze, osobno dla każdego serwisu:**
  - jeden kontener w `docker-compose.yml` (trwałość AOF, wolumen);
  - każdy serwis ma własny `REDIS_URL` z osobną bazą (`platform-api`: `/0`, `alibi-api`: `/1`) i ma go jako wymagany; dev, testy API, e2e i CI też używają Redisa z kontenera;
  - fizyczny rozdział na osobne kontenery = tylko zmiana `REDIS_URL`;
  - implementacje repozytoriów w pamięci **usuwamy**; biblioteka: `ioredis`.
- [ ] **Platforma w Redisie:**
  - pokoje (członkowie, role, ustawienia, wybrana gra, sesja),
  - tokeny członków (token → pokój + członek).
- [ ] **Alibi w Redisie:** cały `Game` sesji jako JSON pod kluczem sesji (z przeglądem ostatniej partii).
- [ ] Repozytoria stają się asynchroniczne; zmieniają się tylko one i ich użytkownicy.
- [ ] **Zmiany jednego pokoju / jednej sesji po kolei:** prosta kolejka na klucz w każdym API, żeby dwa asynchroniczne odczyt-zapis się nie nadpisały. Jedna instancja każdego API.
- [ ] **Timery (Alibi):** stan gry trzyma **termin** upływu (tury / pokazania karty). Po starcie API odliczanie wraca z pozostałym czasem; jeśli termin minął, akcja wykonuje się od razu.
- [ ] **Obecność** zostaje w pamięci platformy (to stan połączeń). Po starcie platformy członkowie dostają zwykły okres łaski na ponowne połączenie.
- [ ] **Wygasanie:**
  - pokój znika, gdy wszyscy wyjdą (platforma zamyka wtedy sesję gry);
  - dodatkowo TTL **24 h** od ostatniej zmiany, i dla pokoju, i dla sesji gry (porzucone).
- [ ] **Test:** restart platformy i osobno restart Alibi w trakcie gry → gracze wracają do tej samej gry (karty, tura, timer).

### 2. Panel administratora (w platformie, reużycie widoków)

- [ ] **Dostęp:** `/admin` w shellu, hasło `ADMIN_PASSWORD` w `platform-api` (bez kont). Przeglądarka trzyma hasło w `sessionStorage` i wysyła je w nagłówku przy zapytaniach administratora. Brak zmiennej → panel wyłączony.
- [ ] **Lista pokoi = ta sama lista co na ekranie głównym** w trybie administratora:
  - dodatkowo pokoje **prywatne**;
  - przy każdej pozycji **czas utworzenia** i **czas ostatniej aktywności**;
  - szczegółów trwających gier nie ma.
- [ ] **„Obserwuj” w trybie administratora** = zwykłe dołączenie jako widz, ale do **każdego** pokoju i **incognito**:
  - platforma wydaje token widza, ale nie pokazuje administratora na liście członków ani w licznikach;
  - obok nicku przycisk **„Ujawnij się” / „Ukryj się”**, wielokrotnie; ukrycie wygląda dla innych jak wyjście widza;
  - gra nic o tym nie wie: dla niej to zwykły widz.
- [ ] **Zakończone partie** to dane gry:
  - Alibi zapisuje je w swoim Redisie w chwili końca gry (TTL **30 dni**) i udostępnia platformie listę oraz przegląd (token serwisowy);
  - panel pokazuje je jako kolejną sekcję, a „Przegląd” otwiera **ten sam widok przeglądu** gry (wszystko odkryte).
  - Rozszerzenie kontraktu gry (`game-sdk`) do doprecyzowania przy planowaniu tej partii.

### 3. Logi błędów

- [ ] **Ograniczenie pamięci Redisa (obowiązkowe):**
  - każda lista logów trzyma tylko **ostatnie 2000 wpisów** (po każdym dopisaniu przycięcie, np. `LPUSH` + `LTRIM`);
  - każde pole wpisu jest przycięte (komunikat i stack łącznie do ~4 KB), więc lista zajmuje najwyżej ~8 MB;
  - spam z przeglądarki nie może tego przekroczyć.
- [ ] **Serwery:** domyślny logger Nest zostaje (stdout → `docker logs`). Wpisy **warn/error** każde API dopisuje dodatkowo do listy w **swoim** Redisie. Alibi udostępnia swoją listę platformie (token serwisowy).
- [ ] **Przeglądarka:** shell łapie błędy całej strony, także gry, bo to ten sam dokument:
  - `window.onerror`, nieobsłużone `Promise` i `ErrorBoundary` (komunikat + „Odśwież”, EN/PL);
  - wysyłka: `POST /client-errors` platformy (komunikat, stack, adres, wersja buildu, kod pokoju, gra; pola przycięte);
  - zapis: osobna lista w Redisie platformy (te same limity).
- [ ] **Panel – logi:** prosta lista (najnowsze pierwsze), przełącznik: platforma / gra / przeglądarka; rozwinięcie pokazuje stack.
- [ ] **Rotacja `docker logs`** w compose (`json-file`, `max-size`/`max-file`).

### Poza zakresem tej partii

Wiele instancji API, konta / role administratorów, karty w trwających grach dla administratora, wyszukiwanie logów, alerty, metryki.

### Dokumentacja (ostatnie zadanie planu)

Pliki:
- platforma (`docs/`): `overview.md`, `features.md` (panel administratora, raportowanie błędów),
- `decisions.md` (nowe `PD-*`: Redis zawsze i osobno dla każdego serwisu, admin incognito, retencje 24 h / 30 dni / 2000),
- `protocol.md` (`/admin/*`, `POST /client-errors`, ukrycie/ujawnienie, rozszerzenie API sesji gry),
- `architecture.md` §7 (`REDIS_URL` na serwis, `ADMIN_PASSWORD`, compose) i `adr.md` (Redis jako jedyne źródło stanu, kolejka na klucz),
- `testing.md` (Redis w testach), root `README.md`;
- gra (`games/alibi/docs/`): `architecture.md` (Redis, terminy timerów), `protocol.md` (zakończone partie i logi dla platformy), `testing.md`;
- `docs/games/README.md`: rozszerzenie kontraktu (zakończone partie, logi, token serwisowy).

Na koniec archiwizacja do `history/NN-<temat>/` (numer według kolejności archiwizacji).

## Otwarte z wcześniejszych planów (nieprzypisane, do decyzji)

Punkty, które nie zostały zrobione w `history/02-mvp-vertical-slices/plan.md`. Nie są zobowiązaniem – przed podjęciem warto potwierdzić, czy są nadal potrzebne.

- [x] **Prettier** w repo – `pnpm format` / `pnpm format:check` (w CI), domyślne ustawienia + `prettier-plugin-tailwindcss` (sortowanie klas), bez `*.md`. ESLint ma tylko reguły architektury, więc bez konfliktu.
- [ ] **Dostępność:** testy `@axe-core/playwright` na każdym ekranie w obu motywach; focus trap w dialogach i obsługa planszy z klawiatury (sprawdzić stan obecny).
- [ ] **Testy wizualne:** zrzuty ekranu planszy i głównych widoków w obu motywach (`toHaveScreenshot`).
- [ ] **Projekt w Figmie:** eksport ekranów (mobile/desktop, oba motywy) i planszy jako SVG.
- [x] ~~**Trwałość (opcjonalnie):** PostgreSQL + Prisma …~~ → zastąpione przez partię 06 (Redis).

## Poza zakresem (świadomie)

Konta, czat, ranking (na razie – kiedyś w platformie, ADR-22), ręczne przekazanie roli gospodarza. (Pokoje publiczne i widzowie – zrealizowane w partii 05, [`history/05-public-rooms-spectators-replay/`](history/05-public-rooms-spectators-replay/); platforma gier – partia 07, [`history/07-game-platform/`](history/07-game-platform/).) Uzasadnienia: `docs/product/overview.md`, `docs/product/decisions.md`. Poza zakresem gry: [`games/alibi/docs/todo.md`](../games/alibi/docs/todo.md).
