# Dziennik wykorzystania AI

Zgodnie z zasadami projektu dokumentujemy użycie narzędzi AI na każdym etapie prac wraz z weryfikacją i odrzuconymi propozycjami.

## Zadanie 1: Wymagania i backlog po rundzie inwestorskiej

* **Do czego użyto AI:** Pomoc w sformalizowaniu wymagań niefunkcjonalnych oraz wygenerowaniu szablonu kryteriów akceptacji w składni Gherkin (`Given / When / Then`) dla zdefiniowanych przypadków użycia aplikacji SplitFlat.
* **Co odrzucono lub poprawiono (z uzasadnieniem):**
  1. **Odrzucono propozycję dodania User Story dla OCR skanowania paragonów ze zdjęcia:** AI zaproponowało rozpoznawanie tekstu ze zdjęć paragonów jako funkcję *Must Have*. Odrzuciliśmy to, ponieważ przetwarzanie obrazów i parsowanie pozycji z paragonów różnych sieci handlowych jest zbyt podatne na błędy i wykracza poza realistyczny zakres czasowy projektu (zastąpiono lżejszą kategoryzacją na podstawie tytułu wpisu).
  2. **Poprawiono priorytetyzację MoSCoW dla powiadomień e-mail/push:** Model zaproponował automatyczne wysyłanie maili przypominających o długach jako *Must Have*. Zmieniliśmy to na wizualny wskaźnik w interfejsie (*Could Have*, US-11), aby uniknąć konieczności utrzymywania serwera SMTP i ryzyka trafiania powiadomień do spamu.
  3. **Doprecyzowano wymaganie NFR-02:** AI podało ogólny zapis „aplikacja musi być bezpieczna i zgodna z RODO”. Przepisaliśmy to na konkretne, weryfikowalne wymagania: hashowanie haseł (bcrypt), ochrona przed IDOR oraz rezygnacja z wpisywania cudzych adresów e-mail przy zapraszaniu do mieszkania.

## Zadanie 2: Modelowanie i architektura

* **Do czego użyto AI:** Pomoc w zaprojektowaniu diagramów UML (przypadki użycia), ERD oraz C4 (Context i Container) w składni Mermaid, weryfikacja spójności modelu danych z backlogiem z Zadania 1, porównanie ERD z aktualnym plikiem `mvp-data.json` w `server.js` oraz zredagowanie dwóch dokumentów ADR i analizy wąskich gardeł przy 100× wzroście ruchu.
* **Co odrzucono lub poprawiono (z uzasadnieniem):**
  1. **Odrzucono architekturę mikroserwisową na diagramie C4 (osobne serwisy: Auth, Expenses, Settlements, AI):** AI zasugerowało rozbicie backendu na kilka niezależnych mikroserwisów z brokerem RabbitMQ. Odrzuciliśmy to, ponieważ dla aplikacji studenckiej rozwijanej przez 2-osobowy zespół modułowy monolit w Node.js + Express i jedna baza PostgreSQL są znacznie prostsze w utrzymaniu, debugowaniu i testowaniu, a jednocześnie z zapasem spełniają wymaganie wydajnościowe `NFR-01` (< 500 ms).
  2. **Poprawiono typ danych dla kwot w diagramie ERD (z `FLOAT`/`DECIMAL` na `INTEGER` w groszach):** Wstępna propozycja modelu wykorzystywała typ zmiennoprzecinkowy dla pola `amount`. Zmieniliśmy to na liczby całkowite w groszach (`amount_grosze`, `share_grosze`), aby całkowicie wyeliminować błędy zaokrągleń znane z obecnego MVP (`exp.amount / data.users.length`) i zagwarantować ścisłą zgodność sumy udziałów z kwotą główną (`US-05`).
  3. **Dodano tabelę `EXPENSE_AUDIT_LOGS` i rozdzielono analizę skalowania 100× na MVP vs wersję docelową:** Pierwotny szkic ERD zawierał wyłącznie kolumnę `updated_at`, bez historii zmian kwot, a analiza skalowania dotyczyła tylko bazy danych. Rozszerzyliśmy schemat o tabelę audytu (zgodnie z notatką z wywiadu z klientem o zapobieganiu cichym manipulacjom) oraz dodaliśmy w analizie 100× konkretne awarie obecnego prototypu (`fs.writeFileSync` / race condition w `mvp-data.json`) i limity API AI w wersji docelowej.

## Zadanie grupowe (praca w pokojach): Wariant A – Awaria na produkcji

* **Do czego użyto AI:** Klasyfikacja ryzyk SplitFlat w modelu STRIDE, zredagowanie runbooka SEV-1, szablonu komunikatu, weryfikacja art. 33/34 RODO (72 h) oraz przygotowanie krótkiej prezentacji (szczegóły w [dzienniku decyzji](docs/zadanie-grupowe/dziennik-decyzji.md)).
* **Co odrzucono lub poprawiono:** Odrzuciliśmy ogólnikowe ryzyka niepasujące do SplitFlat (np. PCI-DSS, Kubernetes) i zastąpiliśmy je lukami naszego kodu (`innerHTML`, brak `flat_id`, `invite_code`), uprościliśmy runbook z 5 ról do 2-osobowego zespołu oraz doprecyzowaliśmy bieg 72 h RODO w weekend.


