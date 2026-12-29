> **Archiwum – lista zrealizowana (grudzień 2026).** Wszystkie punkty zostały wdrożone. Aktualny opis: [`docs/product/features.md`](../../product/features.md) FR-ROOM-1; [`docs/technical/architecture.md`](../../technical/architecture.md) §`features/room`. Bieżący backlog: [`docs/todo.md`](../../todo.md).

# TODO – partia 09

## Partia 09: udostępnianie pokoju kodem QR

**Cel:** łatwe zaproszenie osoby obok – telefonem skanuje kod QR i od razu jest w pokoju.

Plan: [`plan.md`](plan.md).

- [x] **Przycisk „Udostępnij” zamiast „Kopiuj link zaproszenia”** w rozwiniętym pasku pokoju (to samo miejsce), ikona kodu QR (`QrCode` z `lucide-react`).
- [x] **Jedno kliknięcie robi dwie rzeczy:**
  - kopiuje link do pokoju (`<origin>/room/<code>`) do schowka, jak dotąd;
  - otwiera okienko (`ModalDialog`) „Udostępnij pokój”.
- [x] **Okienko:**
  - kod QR z linkiem do pokoju (po zeskanowaniu otwiera się pokój – ten sam ekran co dla linku zaproszenia);
  - pod kodem QR kod pokoju `#<code>`, duży;
  - pod nim krótki komunikat „Link skopiowany do schowka” (`role="status"`); gdy schowek zawiedzie – brak komunikatu, okienko i QR działają normalnie;
  - zamknięcie: „Zamknij”, Escape, klik w tło (jak w innych okienkach).
- [x] **QR zawsze ciemny na jasnym tle z marginesem** (także w ciemnym motywie), żeby skanery go czytały.
- [x] **Biblioteka:** `qrcode.react` (`QRCodeSVG`) – mała, bez zależności, renderuje SVG.

### Dokumentacja (ostatnie zadanie planu)

`docs/product/features.md` (FR-ROOM-1), `docs/technical/architecture.md` (komponent w `features/room`). Na koniec archiwizacja do `history/NN-<temat>/` (numer według kolejności archiwizacji).
