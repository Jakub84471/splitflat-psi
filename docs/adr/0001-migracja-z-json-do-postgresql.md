# ADR-0001: Migracja z płaskiego pliku JSON do relacyjnej bazy PostgreSQL i zapis kwot w groszach

* **Status:** Zaakceptowana
* **Data:** 2026-12-13
* **Autorzy:** Jakub Kalinowski 84471, Mateusz Gorczyński 84465
* **Powiązane wymagania:** `NFR-01` (wydajność < 500 ms), `NFR-02` (bezpieczeństwo, izolacja mieszkań / anty-IDOR, RODO), `US-01`, `US-02`, `US-05`, `US-06`, `US-08`, `US-09`
* **Zmiana względem MVP:** **Tak** (zastępuje dotychczasowe składowanie danych w pliku `mvp-data.json`)

---

## Kontekst

W prototypie MVP ([`server.js`](../../server.js)) cały stan aplikacji jest zapisywany w jednym płaskim pliku `mvp-data.json` przy użyciu synchronicznych operacji `fs.readFileSync` i `fs.writeFileSync`. Ponadto:
1. Kwoty są przechowywane jako liczby zmiennoprzecinkowe JavaScript (`Number(amount)`) i dzielone w locie przez `data.users.length` – co powoduje błędy zaokrągleń (np. `100 / 3 = 33.3333...`) oraz nie pozwala na podział kwotowy i wykluczanie lokatorów (`US-05`).
2. Równoległe żądania zapisu prowadzą do wyścigu (Lost Update) lub uszkodzenia struktury JSON.
3. Brakuje relacji, transakcji, indeksów i separacji danych pomiędzy wieloma mieszkaniami (`US-02`, `NFR-02`).
4. Rosnąca liczba wydatków powoduje liniowy wzrost czasu odczytu i parsowania całego pliku przy każdym żądaniu, co przy 1000+ wydatkach w wielu mieszkaniach łamie wymaganie `NFR-01` (< 500 ms).

---

## Decyzja

Rezygnujemy z przechowywania danych w pliku `mvp-data.json` na rzecz **relacyjnej bazy danych PostgreSQL** (z dostępem przez pulę połączeń `pg` oraz zapytaniami parametryzowanymi chroniącymi przed SQL Injection) zgodnie ze schematem ERD z [`docs/architektura.md`](../architektura.md).

Dodatkowo przyjmujemy **dwie twarde zasady modelowania danych**:
1. **Wszystkie kwoty pieniężne przechowujemy wyłącznie jako liczby całkowite (`INTEGER`) wyrażone w groszach** (`amount_grosze`, `share_grosze`). Zapis wydatku (`EXPENSES`) oraz odpowiadających mu udziałów (`EXPENSE_SHARES`) zawsze odbywa się w **jednej atomowej transakcji ACID**, z walidacją `SUM(share_grosze) = amount_grosze`.
2. **Dostęp do każdego zasobu mieszkania jest izolowany na poziomie zapytań i kluczy obcych** poprzez tabelę łączącą `FLAT_MEMBERSHIPS` (z indeksem `UNIQUE (flat_id, user_id)`), co wymusza kontrolę uprawnień przed odczytem lub modyfikacją danych (`NFR-02`).

### Rozważane alternatywy
* **Pozostawienie pliku JSON z blokadą plikową (`proper-lockfile`):** Odrzucone – nie rozwiązuje problemu wydajności przy filtrowaniu (`US-09`), braku zapytań agregujących, braku integralności referencyjnej i utrudnia skalowanie poza pojedynczy proces.
* **Baza SQLite w pliku lokalnym:** Rozważana jako lekki etap przejściowy dla lokalnego developmentu i testów; odrzucona jako docelowa baza produkcyjna ze względu na blokadę jednego pisarza (`SQLITE_BUSY`) przy współbieżnym zapisie z wielu mieszkań oraz trudniejsze skalowanie poziome kontenera Backend API.
* **Baza dokumentowa NoSQL (np. MongoDB):** Odrzucone – model SplitFlat jest naturalnie silnie relacyjny (użytkownicy ↔ mieszkania ↔ wydatki ↔ udziały ↔ spłaty ↔ audyt), a spójność finansowa i `JOIN`/agregacje po `flat_id` są prostsze i bezpieczniejsze w relacyjnym SQL.

---

## Konsekwencje

### Pozytywne
* **Integralność finansowa (ACID + grosze):** Eliminacja błędów zaokrągleń zmiennoprzecinkowych oraz gwarancja, że nigdy nie powstanie wydatek bez udziałów ani udziały niezgadzające się z kwotą główną (`US-05`).
* **Spełnienie `NFR-01` (< 500 ms):** Indeksy złożone `(flat_id, created_at DESC)` i `(flat_id, category_id)` pozwalają błyskawicznie filtrować historię (`US-09`) i wyliczać salda netto (`US-04`) nawet dla tysięcy rekordów.
* **Spełnienie `NFR-02` (Bezpieczeństwo):** Parametryzowane zapytania SQL chronią przed SQL Injection, klucze obce i `FLAT_MEMBERSHIPS` wspierają ochronę przed IDOR, a identyfikatory UUID utrudniają zgadywanie URL-i.
* **Gotowość do dalszego rozwoju:** Naturalne wsparcie dla spłat (`SETTLEMENTS`), miękkiego usuwania i logów edycji (`EXPENSE_AUDIT_LOGS`, `US-08`).

### Negatywne / koszty do zaakceptowania
* **Większa złożoność uruchomienia środowiska:** Wymaga uruchomienia instancji PostgreSQL (np. przez Docker Compose w środowisku lokalnym oraz bazę zarządzaną na produkcji) zamiast samego `node server.js`.
* **Konieczność zarządzania migracjami schematu:** Każda zmiana w tabelach wymaga wersjonowanego pliku migracji SQL.
* **Dodatkowa konwersja na warstwie API/UI:** Backend i frontend muszą konsekwentnie przeliczać grosze (`INTEGER`) na złotówki prezentowane użytkownikowi (np. `4250` → `42,50 zł`).
