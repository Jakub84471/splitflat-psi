# Zadanie 2: Modelowanie i architektura aplikacji SplitFlat

**Projekt:** SplitFlat – aplikacja webowa do rozliczania kosztów w mieszkaniach współdzielonych  
**Autorzy:** Jakub Kalinowski 84471, Mateusz Gorczyński 84465  
**Powiązane dokumenty:** [Wymagania i backlog (Zadanie 1)](zadanie-1-wymagania.md) • [ADR-0001](adr/0001-migracja-z-json-do-postgresql.md) • [ADR-0002](adr/0002-nieblokujaca-kategoryzacja-ai-z-fallbackiem.md)

---

## 1. Diagram przypadków użycia (UML Use Case)

Diagram obejmuje aktorów oraz wszystkie przypadki użycia wynikające z zatwierdzonego backlogu z Zadania 1 (`US-01` – `US-11`; `US-12` zostało świadomie wykluczone jako *Won't Have* po rundzie inwestorskiej).

```mermaid
flowchart LR
    Guest(["👤 Gość<br/>(niezalogowany)"])
    Tenant(["👤 Lokator<br/>(zalogowany współlokator)"])
    AI(["🤖 Zewnętrzne API AI<br/>(usługa kategoryzacji LLM)"])

    subgraph SplitFlat["System SplitFlat"]
        direction TB
        UC01(["UC-01: Rejestracja i logowanie<br/>(US-01)"])
        UC02(["UC-02: Utworzenie mieszkania i generacja kodu<br/>(US-02)"])
        UC03(["UC-03: Dołączenie do mieszkania kodem<br/>(US-02)"])
        UC04(["UC-04: Dodanie wydatku<br/>(US-03, US-05)"])
        UC04a(["UC-04a: Walidacja sumy udziałów i autoryzacji<br/>(US-05, NFR-02)"])
        UC04b(["UC-04b: Automatyczna sugestia kategorii AI<br/>(US-07, NFR-04)"])
        UC04c(["UC-04c: Ręczna korekta kategorii wydatku<br/>(US-07)"])
        UC05(["UC-05: Podgląd skompensowanego salda netto<br/>(US-04, NFR-01)"])
        UC06(["UC-06: Oznaczenie spłaty długu<br/>(US-06)"])
        UC07(["UC-07: Edycja lub usunięcie własnego wydatku<br/>(US-08)"])
        UC07a(["UC-07a: Zapis śladu modyfikacji<br/>(US-08)"])
        UC08(["UC-08: Filtrowanie historii wydatków<br/>(US-09)"])
        UC09(["UC-09: Eksport zestawienia do CSV<br/>(US-10)"])
        UC10(["UC-10: Oznaczenie zaległości pow. 14 dni<br/>(US-11)"])

        UC04 -. "«include»" .-> UC04a
        UC04b -. "«extend»" .-> UC04
        UC04c -. "«extend»" .-> UC04b
        UC07 -. "«include»" .-> UC07a
        UC10 -. "«extend»" .-> UC08
    end

    Guest --> UC01
    Tenant --> UC02
    Tenant --> UC03
    Tenant --> UC04
    Tenant --> UC05
    Tenant --> UC06
    Tenant --> UC07
    Tenant --> UC08
    Tenant --> UC09

    UC04b --> AI
```

### Opis relacji i spójności z backlogiem
* **Relacje `<<include>>`:**
  * `UC-04` → `UC-04a`: każdy zapis wydatku **musi** przejść walidację przynależności użytkownika do mieszkania (`NFR-02`, ochrona przed IDOR) oraz zgodności sumy udziałów co do grosza (`US-05`).
  * `UC-07` → `UC-07a`: każda edycja lub usunięcie wydatku **musi** zapisać ślad modyfikacji (znacznik „Edytowano [data]” i wpis audytowy – wymóg przejrzystości z wywiadu z klientem oraz `US-08`).
* **Relacje `<<extend>>`:**
  * `UC-04b` → `UC-04`: kategoryzacja przez AI rozszerza dodawanie wydatku w sposób opcjonalny i nieblokujący (`NFR-04`) – w razie błędu lub przekroczenia czasu API wydatek i tak zostaje zapisany z kategorią domyślną „Inne”.
  * `UC-04c` → `UC-04b`: użytkownik może jednym kliknięciem nadpisać sugestię AI własną kategorią (`US-07`, zgodność z AI Act).
  * `UC-10` → `UC-08`: w widoku historii wydatków nierozliczone pozycje starsze niż 14 dni otrzymują wizualną plakietkę ostrzegawczą (`US-11`).

---

## 2. Pełny scenariusz kluczowego przypadku użycia: `UC-04 – Dodanie wydatku z elastycznym podziałem i sugestią AI`

* **Powiązane wymagania:** `US-03`, `US-05`, `US-07`, `NFR-01`, `NFR-02`, `NFR-03`, `NFR-04`
* **Aktor główny:** Lokator (zalogowany członek mieszkania)
* **Aktor wspomagający:** Zewnętrzne API AI (model językowy kategoryzujący wydatki)
* **Warunki wstępne:**
  1. Użytkownik jest zalogowany (posiada aktywną, zweryfikowaną sesję).
  2. Użytkownik należy do co najmniej jednego mieszkania z minimum dwoma lokatorami (np. Ania, Jakub, Kacper).
* **Wyzwalacz:** Lokator otwiera formularz „Dodaj wydatek” (myszą lub klawiaturą zgodnie z `NFR-03`).

### Scenariusz główny (podział kwotowy z wykluczeniem lokatora + udana sugestia AI)
1. System wyświetla minimalistyczny formularz dodawania wydatku (pola: tytuł, kwota, osoba płacąca – domyślnie zalogowany użytkownik, tryb podziału: *Równy* / *Kwotowy*, lista współlokatorów z polami wyboru).
2. Lokator wpisuje tytuł: `„Biedronka chemia i papier”` oraz kwotę `100,00 zł`.
3. Lokator przełącza tryb podziału na **Kwotowy**, odznacza lokatora Kacpra (wykluczenie z wydatku) i wpisuje udziały: Jakub `60,00 zł`, Ania `40,00 zł`.
4. Klient (frontend) na bieżąco weryfikuje, że suma udziałów (`60,00 + 40,00 = 100,00 zł`) zgadza się z kwotą główną, i aktywuje przycisk **Zapisz**.
5. Lokator zatwierdza formularz. Aplikacja wysyła żądanie `POST /api/flats/:flatId/expenses` z kwotami przeliczonymi na grosze (`10000`, udziały: `6000`, `4000`).
6. Backend wykonuje `UC-04a`:
   * sprawdza sesję i potwierdza w tabeli `flat_memberships`, że zalogowany użytkownik oraz wszyscy uczestnicy podziału należą do mieszkania `:flatId` (`NFR-02`),
   * waliduje dane wejściowe (niepusty tytuł, kwota > 0, suma `share_grosze` == `amount_grosze`).
7. Backend zapisuje w jednej transakcji bazodanowej rekord w tabeli `expenses` (z tymczasową kategorią `Inne`) oraz wiersze udziałów w tabeli `expense_shares`, a następnie niezwłocznie wywołuje usługę kategoryzacji AI (`UC-04b`) z limitem czasu (timeout np. 1500 ms) – lub pobiera wynik z pamięci podręcznej dla znanych tytułów.
8. Usługa AI zwraca kategorię `„Dom i chemia”`. Backend aktualizuje wydatek, ustawiając `category_id` oraz flagę `is_ai_category = true`.
9. Backend zwraca odpowiedź `HTTP 201 Created` wraz z zapisanym wydatkiem oraz zaktualizowanym saldem netto mieszkania (w czasie < 500 ms dla części bazodanowej, zgodnie z `NFR-01`).
10. Frontend zamyka formularz, dopisuje wydatek do historii z widoczną etykietą **„Sugestia AI: Dom i chemia”** (z przyciskiem szybkiej zmiany kategorii – `UC-04c`) oraz odświeża uproszczone saldo netto (Ania jest winna Jakubowi `40,00 zł`).

### Scenariusze alternatywne i wyjątkowe
* **A1 – Podział równy (krok 3):**
  1. Lokator pozostawia domyślny tryb **Równy** dla 3 współlokatorów przy kwocie `100,00 zł` (`10000` groszy).
  2. System automatycznie dzieli kwotę w groszach: `3333`, `3333`, `3334` groszy (reszta z dzielenia `1 gr` przypisywana jest deterministycznie, np. osobie płacącej, aby suma udziałów zawsze wynosiła dokładnie `10000` gr bez błędów zmiennoprzecinkowych).
  3. Scenariusz wraca do kroku 5.
* **A2 – Niezgodna suma udziałów kwotowych (krok 4 lub 6):**
  1. Lokator wpisuje udziały `60,00 zł` i `35,00 zł` (suma `95,00 zł ≠ 100,00 zł`).
  2. Frontend blokuje przycisk **Zapisz** i wyświetla komunikat: *„Suma udziałów (95,00 zł) musi być równa kwocie wydatku (100,00 zł). Brakuje 5,00 zł.”*
  3. Jeśli żądanie ominie walidację klienta, backend odrzuca je kodem `HTTP 400 Bad Request` z opisem błędu i nie zapisuje danych w bazie.
* **A3 – Niedostępność lub przekroczenie limitu czasu zewnętrznego API AI (krok 7–8, `NFR-04`):**
  1. Zewnętrzne API AI zwraca błąd `HTTP 429`/`5xx` lub przekracza timeout.
  2. Backend loguje ostrzeżenie, ale **nie przerywa** operacji – wydatek pozostaje zapisany z domyślną kategorią `„Inne”` i flagą `is_ai_category = false`.
  3. System zwraca `HTTP 201 Created` z informacją dla interfejsu, że kategoria została przypisana domyślnie (użytkownik może ją zmienić ręcznie).
* **A4 – Ręczna korekta kategorii nadanej przez AI (po kroku 10, `UC-04c`):**
  1. Lokator uznaje, że AI błędnie sklasyfikowało wydatek, klika etykietę „Sugestia AI” i wybiera kategorię `„Zakupy spożywcze”`.
  2. Backend aktualizuje `category_id` i zmienia `is_ai_category = false` (etykieta AI znika, bo kategoria została zatwierdzona przez człowieka).
* **A5 – Próba dodania wydatku do cudzego mieszkania / brak autoryzacji (krok 6, `NFR-02`):**
  1. Żądanie dotyczy `flatId`, do którego zalogowany użytkownik nie należy (próba ataku IDOR).
  2. Middleware autoryzacji odrzuca żądanie kodem `HTTP 403 Forbidden` bez ujawniania szczegółów cudzego mieszkania.

### Warunki końcowe
* **Sukces:** Wydatek i jego udziały są trwale zapisane w relacyjnej bazie danych w jednej transakcji, salda netto lokatorów są aktualne, a pochodzenie kategorii (AI vs człowiek) jest jawnie oznaczone.
* **Błąd walidacji / autoryzacji:** Stan bazy danych pozostaje niezmieniony, a użytkownik otrzymuje czytelny komunikat błędu.

---

## 3. Diagram ERD (docelowy model danych)

Model danych zaprojektowano z myślą o relacyjnej bazie danych (PostgreSQL), z zachowaniem minimalizacji danych osobowych (RODO – `NFR-02`), precyzyjnych obliczeń finansowych (kwoty w groszach jako `INTEGER`), historii modyfikacji (`US-08`) oraz obsługi rozliczeń i kategoryzacji AI (`US-05` – `US-11`).

```mermaid
erDiagram
    USERS ||--o{ FLAT_MEMBERSHIPS : "należy do"
    FLATS ||--o{ FLAT_MEMBERSHIPS : "zawiera"
    USERS ||--o{ FLATS : "tworzy"
    FLATS ||--o{ EXPENSES : "posiada"
    USERS ||--o{ EXPENSES : "opłaca"
    CATEGORIES ||--o{ EXPENSES : "kategoryzuje"
    EXPENSES ||--|{ EXPENSE_SHARES : "dzieli się na"
    USERS ||--o{ EXPENSE_SHARES : "partycypuje w"
    EXPENSES ||--o{ EXPENSE_AUDIT_LOGS : "ma historię zmian"
    USERS ||--o{ EXPENSE_AUDIT_LOGS : "modyfikuje"
    FLATS ||--o{ SETTLEMENTS : "rejestruje spłaty"
    USERS ||--o{ SETTLEMENTS : "spłaca (dłużnik)"
    USERS ||--o{ SETTLEMENTS : "otrzymuje (wierzyciel)"

    USERS {
        uuid id PK
        varchar email UK "Unikalny e-mail (RODO: minimum danych)"
        varchar nickname "Wyświetlana nazwa lokatora"
        varchar password_hash "Skrót bcrypt/Argon2 (NFR-02)"
        timestamp created_at
    }

    FLATS {
        uuid id PK
        varchar name "Nazwa mieszkania"
        char invite_code UK "6-znakowy kod zaproszenia (US-02)"
        uuid created_by FK
        timestamp created_at
    }

    FLAT_MEMBERSHIPS {
        uuid id PK
        uuid flat_id FK
        uuid user_id FK
        varchar role "ADMIN lub MEMBER"
        timestamp joined_at
    }

    CATEGORIES {
        int id PK
        varchar name UK "Np. Rachunki, Zakupy, Dom i chemia, Inne"
        boolean is_default "Domyślna kategoria fallback (NFR-04)"
    }

    EXPENSES {
        uuid id PK
        uuid flat_id FK
        uuid paid_by_user_id FK
        int category_id FK
        varchar title "Tytuł wydatku"
        int amount_grosze "Kwota w groszach (> 0)"
        varchar split_type "EQUAL lub EXACT (US-03, US-05)"
        boolean is_ai_category "Czy aktualna kategoria pochodzi z AI (NFR-04)"
        timestamp created_at "Podstawa dla filtru i alertu >14 dni (US-09, US-11)"
        timestamp updated_at "Nullable: znacznik Edytowano [data] (US-08)"
        timestamp deleted_at "Nullable: miękkie usunięcie (soft delete)"
    }

    EXPENSE_SHARES {
        uuid id PK
        uuid expense_id FK
        uuid user_id FK
        int share_grosze "Udział lokatora w groszach; brak wiersza = wykluczenie"
    }

    EXPENSE_AUDIT_LOGS {
        uuid id PK
        uuid expense_id FK
        uuid changed_by_user_id FK
        varchar action "UPDATE lub DELETE (US-08)"
        int previous_amount_grosze
        int new_amount_grosze
        timestamp changed_at
    }

    SETTLEMENTS {
        uuid id PK
        uuid flat_id FK
        uuid from_user_id FK "Dłużnik"
        uuid to_user_id FK "Wierzyciel"
        int amount_grosze "Kwota spłaty całkowitej lub częściowej (US-06)"
        timestamp settled_at
    }
```

### Kluczowe indeksy i więzy integralności (dla `NFR-01` i `NFR-02`)
* Unikalny indeks złożony `UNIQUE (flat_id, user_id)` na tabeli `FLAT_MEMBERSHIPS` (lokator nie może dołączyć dwa razy do tego samego mieszkania; błyskawiczna weryfikacja anty-IDOR).
* Indeksy złożone `INDEX (flat_id, created_at DESC)` oraz `INDEX (flat_id, category_id)` na `EXPENSES` (szybkie filtrowanie `US-09` i obliczanie sald poniżej 500 ms dla 1000+ wydatków – `NFR-01`).
* Unikalny indeks `UNIQUE (expense_id, user_id)` na `EXPENSE_SHARES` oraz ograniczenie `CHECK (amount_grosze > 0)` i `CHECK (share_grosze > 0)`.

---

## 4. Porównanie ERD z aktualnym zapisem danych w MVP

W obecnym prototypie MVP ([`server.js`](../server.js)) wszystkie dane przechowywane są w jednym płaskim pliku JSON (`mvp-data.json`) o strukturze:

```json
{
  "flat": { "name": "Mieszkanie Studenckie #4", "inviteCode": "FLT402" },
  "users": ["Jakub", "Kacper", "Ania"],
  "expenses": [
    { "id": 1, "title": "Internet światłowód", "amount": 90, "paidBy": "Jakub", "createdAt": "2026-11-20" }
  ]
}
```

### Wykaz różnic między stanem MVP a docelowym modelem ERD

| Obszar | Stan obecny w MVP (`mvp-data.json`) | Docelowy model (ERD / PostgreSQL) | Uzasadnienie zmiany (powiązanie z Zadaniem 1) |
|---|---|---|---|
| **Warstwa składowania** | Pojedynczy plik tekstowy JSON odczytywany i nadpisywany w całości synchronicznie (`fs.readFileSync` / `fs.writeFileSync`). | Relacyjna baza danych PostgreSQL z transakcjami ACID, kluczami obcymi i indeksami. | Eliminacja wyścigów zapisu, uszkodzenia pliku oraz spełnienie `NFR-01` (< 500 ms). |
| **Użytkownicy i konta** | Zwykła tablica napisów `["Jakub", "Kacper", "Ania"]` bez ID, haseł, e-maili i sesji. | Tabela `USERS` z UUID, unikalnym `email`, `nickname` i zahashowanym hasłem `password_hash`. | Realizacja `US-01` oraz `NFR-02` (bcrypt/Argon2, RODO). |
| **Wielodostępność (wiele mieszkań)** | Pojedynczy obiekt `flat` na całą instancję aplikacji – brak obsługi wielu mieszkań. | Tabele `FLATS` + `FLAT_MEMBERSHIPS` (relacja N:M z rolą i datą dołączenia). | Realizacja `US-02` oraz kontrola dostępu zapobiegająca atakom IDOR (`NFR-02`). |
| **Reprezentacja kwot** | Liczba zmiennoprzecinkowa JS `Number(amount)` i dzielenie `exp.amount / data.users.length` (ryzyko błędów zaokrągleń, np. `100 / 3 = 33.3333...`). | Liczba całkowita `INTEGER` w groszach (`amount_grosze`, `share_grosze`). | Dokładność finansowa co do grosza wymagana w `US-05` i Peer Review (Uwaga 1). |
| **Podział wydatków** | Brak zapisu udziałów – `GET /api/state` zawsze dzieli każdy wydatek równo przez aktualną liczbę wszystkich użytkowników (`data.users.length`). Dodanie nowego lokatora wstecznie psuje stare rozliczenia! | Osobna tabela `EXPENSE_SHARES` powiązana z `EXPENSES` i `USERS` oraz pole `split_type`. | Realizacja `US-05` (podział kwotowy, wykluczanie osób) oraz zamrożenie historycznych udziałów w chwili dodania wydatku. |
| **Rozliczanie długów** | Brak jakiegokolwiek modelu spłat – dług rośnie w nieskończoność. | Tabela `SETTLEMENTS` rejestrująca spłaty całkowite i częściowe między dłużnikiem a wierzycielem. | Realizacja `US-06` i dokładne obliczanie salda netto (`US-04`). |
| **Kategorie i AI** | Brak pola kategorii i informacji o pochodzeniu kategorii. | Tabela słownikowa `CATEGORIES` + kolumny `category_id` i `is_ai_category` w `EXPENSES`. | Realizacja `US-07`, `US-09` oraz przejrzystość AI Act (`NFR-04`). |
| **Edycja i audyt zmian** | Brak możliwości edycji/usuwania; daty zapisywane tylko jako `YYYY-MM-DD` bez czasu. | Kolumny `created_at`, `updated_at`, `deleted_at` (pełny `TIMESTAMP`) + tabela `EXPENSE_AUDIT_LOGS`. | Realizacja `US-08` (znacznik „Edytowano [data]”), przeciwdziałanie cichym manipulacjom kwotami oraz alert > 14 dni (`US-11`). |
| **Identyfikatory wydatków** | `id: Date.now()` – kolizja ID przy dwóch żądaniach w tej samej milisekundzie. | `UUID` generowane po stronie bazy/aplikacji. | Gwarancja unikalności i brak przewidywalnych numerów sekwencyjnych w URL (ochrona przed enumeracją ID). |

---

## 5. Diagramy architektury C4 (docelowa wersja aplikacji)

### Poziom 1: Diagram kontekstu systemu (C4 Context)

Pokazuje system SplitFlat jako całość, jego użytkowników oraz zewnętrzny system AI. Zgodnie z decyzją z rundy inwestorskiej (`US-12` – *Won't Have*) system świadomie **nie integruje się** z zewnętrznymi bramkami płatniczymi ani bankami.

```mermaid
C4Context
    title Diagram C4 (Poziom 1: Kontekst) – SplitFlat (wersja docelowa)

    Person(tenant, "Lokator", "Student lub współlokator rozliczający wspólne wydatki, sprawdzający saldo netto i rejestrujący spłaty.")
    Person(guest, "Gość (nowy użytkownik)", "Osoba zakładająca konto lub dołączająca do mieszkania 6-znakowym kodem zaproszenia.")

    System(splitflat, "SplitFlat", "Aplikacja webowa do prowadzenia rozliczeń mieszkania współdzielonego, podziału kosztów i kompensacji długów.")

    System_Ext(ai_api, "Zewnętrzne API LLM (np. Gemini / OpenAI)", "Zewnętrzna usługa AI sugerująca kategorię wydatku na podstawie jego tytułu.")

    Rel(guest, splitflat, "Rejestruje konto i dołącza do mieszkania kodem", "HTTPS")
    Rel(tenant, splitflat, "Dodaje i edytuje wydatki, sprawdza saldo, rozlicza długi, eksportuje CSV", "HTTPS")
    Rel(splitflat, ai_api, "Wysyła sam tytuł wydatku po sugestię kategorii (bez danych osobowych)", "HTTPS / JSON")
```

> **Uwaga dot. RODO (`NFR-02`):** Do zewnętrznego API AI przesyłany jest wyłącznie zanonimizowany tytuł wydatku (np. „Biedronka chemia”) oraz zamknięta lista dozwolonych kategorii – nigdy adresy e-mail, nicki lokatorów ani kwoty.

---

### Poziom 2: Diagram kontenerów (C4 Container)

Pokazuje wewnętrzny podział docelowej aplikacji na kontenery uruchomieniowe, protokoły komunikacji oraz odpowiedzialności wynikające z wymagań funkcjonalnych i niefunkcjonalnych.

```mermaid
C4Container
    title Diagram C4 (Poziom 2: Kontenery) – SplitFlat (wersja docelowa)

    Person(tenant, "Lokator", "Korzysta z aplikacji przez przeglądarkę na telefonie (RWD >= 360px) lub komputerze.")

    System_Boundary(c1, "System SplitFlat") {
        Container(spa, "Aplikacja kliencka (Web UI)", "HTML5, CSS3, Vanilla JS (RWD / WCAG AA)", "Responsywny interfejs użytkownika: panel sald netto, formularz podziału wydatków, filtry, eksport CSV, etykiety Sugestia AI.")
        Container(api, "Backend API", "Node.js 22 + Express.js", "Logika domenowa: uwierzytelnianie (bcrypt + sesje HttpOnly), kontrola dostępu anty-IDOR, walidacja podziału w groszach, algorytm kompensacji długów, klient AI z timeoutem i fallbackiem.")
        ContainerDb(db, "Relacyjna baza danych", "PostgreSQL 16", "Przechowuje konta użytkowników, mieszkania, członkostwa, wydatki, udziały, spłaty, kategorie oraz logi edycji.")
        ContainerDb(cache, "Pamięć podręczna kategorii (Cache)", "Wewnętrzny LRU Cache / Redis (w skali)", "Buforuje znormalizowane tytuły wydatków -> kategorie, redukując liczbę wywołań zewnętrznego API AI.")
    }

    System_Ext(ai_api, "Zewnętrzne API LLM", "Klasyfikuje nieznany tytuł wydatku do jednej z predefiniowanych kategorii.")

    Rel(tenant, spa, "Obsługuje interfejs (mysz / klawiatura)", "HTTPS")
    Rel(spa, api, "Wywołuje endpointy REST API", "HTTPS / JSON")
    Rel(api, db, "Odczytuje i zapisuje dane w transakcjach ACID", "TCP / SQL (pg pool)")
    Rel(api, cache, "Sprawdza zapisaną kategorię dla tytułu wydatku", "In-memory / TCP")
    Rel(api, ai_api, "Pyta o sugestię kategorii przy cache miss (timeout 1.5s, fallback 'Inne')", "HTTPS / JSON")
```

### Jak elementy diagramu C4 realizują wymagania z Zadania 1?
* **Web UI (`NFR-03`, `US-10`, `US-11`):** lekki frontend bez ciężkich zależności, przystosowany do ekranów od 360 px i obsługi z klawiatury; generuje podgląd etykiet „Sugestia AI” i „Oczekuje ponad 14 dni” oraz inicjuje pobieranie pliku CSV.
* **Backend API (`NFR-01`, `NFR-02`, `NFR-04`):** centralny punkt walidacji (ochrona przed IDOR poprzez weryfikację `flat_memberships` na każdym żądaniu, hashowanie haseł bcrypt/Argon2, obliczenia sald netto w groszach, bezpieczna obsługa błędów zewnętrznego API AI).
* **PostgreSQL (`NFR-01`, `US-05`, `US-06`, `US-08`):** gwarantuje spójność finansową (transakcja dla `EXPENSES` + `EXPENSE_SHARES`) i szybkie zapytania agregujące dzięki indeksom po `flat_id`.
* **Cache kategorii (`NFR-01`, `NFR-04`):** przyspiesza odpowiedź dla powtarzalnych tytułów („Czynsz”, „Prąd”, „Biedronka”) i chroni przed wyczerpaniem limitów API AI.

---

## 6. Analiza skalowania: Co się zepsuje jako pierwsze, gdy użytkowników będzie 100 razy więcej?

W analizie rozróżniamy dwa scenariusze: **aktualny prototyp MVP** oraz **docelową architekturę z diagramu C4**.

### A. W aktualnym prototypie MVP (`server.js` + `mvp-data.json`)
Gdyby na obecnym prototypie pojawiło się 100× więcej użytkowników (np. wzrost z 10–30 osób do 1000–3000 aktywnych użytkowników wykonujących równoległe żądania), **jako pierwsze zepsuje się składowanie danych w pliku `mvp-data.json`**:
1. **Uszkodzenie pliku i utrata danych (Race Condition / Lost Update) – awaria natychmiastowa:** Funkcje `readData()` i `fs.writeFileSync()` w `server.js` działają bez żadnych blokad ani transakcji. Dwa równoczesne żądania `POST /api/expenses` odczytują ten sam stan pliku, a drugi zapis cicho nadpisuje wydatek pierwszego. Co więcej, przerwany lub nakładający się zapis prowadzi do niepoprawnego JSON-a – kolejne wywołanie `JSON.parse()` rzuca nieobsłużony wyjątek i **zatrzymuje cały serwer Node.js**.
2. **Zablokowanie pętli zdarzeń (Event Loop) i przekroczenie 500 ms (`NFR-01`):** Każde wywołanie `GET /api/state` i `POST /api/expenses` synchronicznie czyta, parsuje i ponownie serializuje **całą bazę wszystkich wydatków** w głównym wątku Node.js. Przy rosnącym pliku JSON czas odpowiedzi błyskawicznie przekroczy 500 ms, a aplikacja przestanie odpowiadać na kolejne żądania.
3. **Kolizja kluczy głównych (`id: Date.now()`):** Dwa wydatki dodane w tej samej milisekundzie dostaną identyczne ID.
4. **Brak izolacji danych:** Obecne MVP ma tylko jeden obiekt `flat`, więc 100× więcej użytkowników wylądowałoby w jednym wspólnym „mieszkaniu”.

### B. W docelowej architekturze (Node.js + PostgreSQL + zewnętrzne API AI)
Zakładając, że wdrożono docelową architekturę z diagramu C4 (PostgreSQL, indeksy, izolacja mieszkań) i ruch wzrasta 100-krotnie (np. z ~100 aktywnych użytkowników / 30 mieszkań do ~10 000 aktywnych użytkowników / 3 000 mieszkań oraz szczyty rozliczeń na przełomie miesiąca):

1. **Jako pierwsze zepsuje się (wąskie gardło #1): limity zapytań (Rate Limits / Quota) i opóźnienia zewnętrznego API AI (`US-07`).**
   * **Dlaczego:** Darmowe i podstawowe plany API LLM mają restrykcyjne limity zapytań na minutę (RPM) oraz tokenów na minutę (TPM). Przy 100× większej liczbie wydatków dodawanych pod koniec miesiąca (gdy wszyscy rozliczają czynsz i rachunki) API AI zacznie masowo zwracać `HTTP 429 Too Many Requests` lub wydłużać czas odpowiedzi powyżej kilku sekund.
   * **Jak architektura to amortyzuje:** Zgodnie z [ADR-0002](adr/0002-nieblokujaca-kategoryzacja-ai-z-fallbackiem.md) i `NFR-04` wydatek zapisuje się niezależnie od AI (krótki timeout + fallback do kategorii „Inne”), a warstwa cache dla powtarzalnych tytułów („Czynsz”, „Internet”, „Biedronka”) odcina większość wywołań zewnętrznych. W dalszej skali kolejnym krokiem będzie przeniesienie wywołań AI do asynchronicznej kolejki zadań (worker) zamiast żądania HTTP.

2. **Jako drugie ucierpi (wąskie gardło #2): CPU pojedynczej instancji Node.js podczas szczytów logowania/rejestracji (`bcrypt`/`Argon2`) oraz pamięć RAM przy sesjach lokalnych.**
   * **Dlaczego:** Hashowanie haseł celowo zużywa dużo czasu procesora (np. ~100–250 ms na logowanie). W jednowątkowym Node.js nagły napływ logowań nasyca pulę wątków `libuv` i wydłuża czas odpowiedzi pozostałych endpointów.
   * **Mitygacja:** Skalowanie poziome kontenera Backend API za load balancerem oraz przeniesienie sesji/cache z pamięci procesu do współdzielonego Redis.

3. **Jako trzecie ucierpi (wąskie gardło #3): przeliczanie sald w locie i historia bez paginacji w PostgreSQL.**
   * **Dlaczego:** Jeśli w mieszkaniach po latach zgromadzą się tysiące wydatków, a `GET /api/flats/:id/expenses` zwraca całą historię bez stronicowania lub za każdym razem agreguje wszystkie historyczne wiersze, zapytania zbliżą się do granicy 500 ms (`NFR-01`) i wyczerpią pulę połączeń (`pg pool`).
   * **Mitygacja:** Paginacja kursorowa historii wydatków, indeksy złożone `(flat_id, created_at DESC)`, connection pooling (np. PgBouncer) oraz opcjonalne zmaterializowane/cache'owane podsumowanie sald aktualizowane przy zapisie wydatku lub spłaty.
