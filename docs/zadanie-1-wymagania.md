# Zadanie 1: Wymagania i backlog po rundzie inwestorskiej
**Projekt:** SplitFlat – aplikacja webowa do rozliczania kosztów w mieszkaniach współdzielonych  
**Autorzy:** Jakub Kalinowski 84471, Mateusz Gorczyński 84465

---

## 1. Pytania i wątpliwości z rundy inwestorskiej

| Nr | Pytanie / wątpliwość inwestora | Decyzja | Uzasadnienie i wpływ na produkt |
|---|---|---|---|
| 1 | *„W czym jesteście lepsi od Splitwise? Tam też można dzielić rachunki.”* | **Zmieniamy produkt** | Zawężamy grupę docelową wyłącznie do mieszkań studenckich i współdzielonych – dodajemy prosty model „Mieszkania” bez konieczności tworzenia osobnych grup na każdy wyjazd oraz szybkie rozliczanie stałych rachunków (czynsz, prąd, internet). |
| 2 | *„Skąd macie pewność, że AI dobrze przypisze kategorię wydatku i czy użytkownik wie, że to robi automat?”* | **Zmieniamy produkt** | Wprowadzamy wyraźne oznaczenie etykietą „Sugestia AI” oraz możliwość ręcznej zmiany kategorii jednym kliknięciem (zgodność z wymogami przejrzystości AI Act). |
| 3 | *„Czy aplikacja będzie realizować prawdziwe przelewy bankowe (BLIK / Open Banking)?”* | **Świadomie ignorujemy** | Integracja z bramkami płatniczymi i PSD2 generuje zbyt wysokie koszty prawne i techniczne na etapie rozwoju produktu. Aplikacja śledzi saldo i pozwala oznaczyć dług jako uregulowany ręcznie. |
| 4 | *„Jak zabezpieczacie dane lokatorów, jeśli ktoś doda współlokatora po adresie e-mail?”* | **Sprawdzamy fakty / Zmieniamy produkt** | Weryfikujemy wymogi RODO (minimalizacja danych). Zamiast wpisywać cudze maile do bazy bez zgody, lokator dołącza do mieszkania samodzielnie za pomocą unikalnego kodu zaproszenia. |
| 5 | *„Co jeśli rachunek nie dzieli się po równo, bo jedna osoba nie pije alkoholu albo ma większy pokój?”* | **Zmieniamy produkt** | W MVP obsługiwaliśmy tylko podział równy. Dodajemy jako priorytet *Must Have* podział kwotowy oraz możliwość wykluczenia wybranych lokatorów z konkretnego wydatku. |

---

## 2. Notatki z wywiadu z prowadzącym (rola Klienta)
* **Główny problem użytkownika:** Ludzie porzucają arkusze w Excelu, bo po miesiącu nikt nie wie, czy „50 zł za chemię” było już oddane, czy potrącone z rachunku za internet. Ekran główny musi od razu odpowiadać na pytanie: *„Ile i komu muszę przelać na czysto?”*.
* **Obsługa błędów ludzkich:** Użytkownicy często mylą kwoty przy wpisywaniu z telefonu. Musi istnieć możliwość edycji lub usunięcia wydatku, ale z prostą informacją, że wpis był modyfikowany (żeby uniknąć cichego manipulowania kwotami między lokatorami).
* **Minimalizm:** Nie rozbudowywać formularza dodawania wydatku o 15 pól – kwota, tytuł i podział mają zająć maksymalnie 10 sekund.

---

## 3. Wymagania niefunkcjonalne

1. **NFR-01 (Wydajność):** Czas ładowania widoku salda oraz przeliczenia rozliczeń dla mieszkania posiadającego do 1000 zapisanych wydatków nie może przekraczać **500 ms** po stronie API.
2. **NFR-02 (Bezpieczeństwo i RODO):** Hasła użytkowników muszą być przechowywane wyłącznie w postaci skrótów kryptograficznych (bcrypt/Argon2). Endpointy API muszą weryfikować przynależność użytkownika do danego mieszkania (brak dostępu IDOR do cudzych rozliczeń). Zbieramy minimum danych (nick, e-mail, hasło).
3. **NFR-03 (Dostępność i RWD):** Interfejs musi być w pełni responsywny na ekranach mobilnych (od szerokości **360 px**), zapewniać kontrast tekstu co najmniej **4.5:1** (WCAG AA) oraz umożliwiać dodanie nowego wydatku wyłącznie przy użyciu klawiatury.
4. **NFR-04 (Przejrzystość AI):** Każda kategoria wydatku wygenerowana automatycznie przez model językowy musi posiadać widoczne oznaczenie dla użytkownika („Kategoria nadana przez AI”) oraz nie może blokować zapisu wydatku w razie niedostępności zewnętrznego API AI.

---

## 4. Backlog produktu (User Stories + Kryteria Akceptacji)

| ID | User Story | Kryteria akceptacji (Given / When / Then) | Priorytet (MoSCoW) | Status |
|---|---|---|---|---|
| **US-01** | **Jako** nowy użytkownik **chcę** zarejestrować konto i zalogować się do aplikacji, **aby** mieć bezpieczny dostęp do swoich rozliczeń. | **Given** niezalogowany użytkownik na ekranie rejestracji<br>**When** poda unikalny adres e-mail, nick i hasło (min. 8 znaków) oraz zatwierdzi formularz<br>**Then** konto zostaje utworzone, hasło zapisane w formie zahashowanej, a użytkownik zostaje przekierowany do panelu głównego. | **Must Have** | Zrobione w MVP |
| **US-02** | **Jako** lokator **chcę** utworzyć profil mieszkania i wygenerować kod zaproszenia, **aby** moi współlokatorzy mogli dołączyć bez podawania ich danych przeze mnie. | **Given** zalogowany użytkownik nieprzypisany do mieszkania<br>**When** kliknie „Utwórz mieszkanie” i wpisze jego nazwę<br>**Then** system tworzy mieszkanie i generuje 6-znakowy unikalny kod, po którego wpisaniu inni użytkownicy dołączają do grupy. | **Must Have** | Zrobione w MVP |
| **US-03** | **Jako** współlokator **chcę** dodać wydatek podzielony po równo między wszystkich mieszkańców, **aby** szybko zapisać wspólne zakupy. | **Given** użytkownik przypisany do mieszkania z 3 lokatorami<br>**When** wpisze tytuł „Zakupy spożywcze”, kwotę „90.00” i wybierze podział równy<br>**Then** wydatek zostaje zapisany, a każdemu z pozostałych 2 lokatorów doliczane jest 30.00 zł długu wobec płacącego. | **Must Have** | Zrobione w MVP |
| **US-04** | **Jako** współlokator **chcę** widzieć uproszczone saldo „kto komu ile wisi”, **aby** od razu wiedzieć, komu zrobić przelew na koniec miesiąca. | **Given** mieszkanie z wieloma wzajemnymi wydatkami między lokatorami A i B<br>**When** użytkownik otworzy ekran główny mieszkania<br>**Then** system wyświetla skompensowaną kwotę netto (np. „Jesteś winien Ani 42,50 zł”) zamiast listy wszystkich pojedynczych transakcji. | **Must Have** | Zrobione w MVP |
| **US-05** | **Jako** współlokator **chcę** dodać wydatek z podziałem kwotowym lub wykluczeniem wybranych osób, **aby** sprawiedliwie rozliczyć rachunki, które nie dotyczą wszystkich. | **Given** formularz dodawania wydatku na kwotę 100 zł w 3-osobowym mieszkaniu<br>**When** użytkownik odznaczy jedną osobę i wpisze ręcznie kwoty 60 zł oraz 40 zł (suma = 100 zł)<br>**Then** wydatek zapisuje się zgodnie ze wskazanymi kwotami; jeśli suma nie równa się 100 zł, system blokuje zapis i wyświetla komunikat błędu. | **Must Have** | Do zrobienia |
| **US-06** | **Jako** dłużnik lub wierzyciel **chcę** oznaczyć dług jako spłacony (w całości lub częściowo), **aby** wyzerować saldo po wykonaniu przelewu. | **Given** saldo wskazujące, że użytkownik A jest winien użytkownikowi B 50 zł<br>**When** użytkownik kliknie „Rozlicz dług” i potwierdzi spłatę 50 zł<br>**Then** w historii pojawia się wpis rozliczeniowy, a saldo między A i B zmniejsza się do 0 zł. | **Must Have** | Do zrobienia |
| **US-07** | **Jako** współlokator **chcę**, aby aplikacja automatycznie sugerowała kategorię wydatku na podstawie jego tytułu, **aby** nie tracić czasu na ręczne klikanie list. | **Given** użytkownik wpisujący tytuł „Biedronka chemia i papier”<br>**When** zapisze wydatek<br>**Then** usługa AI przypisuje kategorię (np. „Dom i chemia”) i wyświetla ją z etykietą „Sugestia AI”, umożliwiając użytkownikowi zmianę kategorii. | **Should Have** | Do zrobienia |
| **US-08** | **Jako** autor wydatku **chcę** edytować jego kwotę lub usunąć błędny wpis z zapisaniem informacji o zmianie, **aby** poprawić literówkę bez utraty zaufania współlokatorów. | **Given** istniejący wydatek dodany przez użytkownika<br>**When** użytkownik zmieni kwotę z 45 zł na 54 zł i zapisze zmianę<br>**Then** salda zostają przeliczone na nowo, a przy wpisie pojawia się znacznik „Edytowano [data]”. | **Should Have** | Do zrobienia |
| **US-09** | **Jako** współlokator **chcę** filtrować listę wydatków po miesiącu oraz kategorii, **aby** sprawdzić, ile w danym miesiącu wydaliśmy na rachunki lub jedzenie. | **Given** historia z 20 wydatkami z różnych miesięcy i kategorii<br>**When** użytkownik wybierze filtr „Listopad” oraz kategorię „Rachunki”<br>**Then** lista wyświetla wyłącznie wydatki spełniające oba kryteria oraz ich łączną sumę. | **Should Have** | Do zrobienia |
| **US-10** | **Jako** współlokator **chcę** wyeksportować miesięczne zestawienie wydatków do pliku CSV, **aby** móc je zarchiwizować lub przesłać właścicielowi mieszkania. | **Given** widok historii wydatków za wybrany miesiąc<br>**When** użytkownik kliknie „Eksportuj CSV”<br>**Then** przeglądarka pobiera plik `.csv` zawierający datę, tytuł, kategorię, kwotę, osobę płacącą i podział. | **Could Have** | Do zrobienia |
| **US-11** | **Jako** lokator opłacający stałe rachunki **chcę**, aby system oznaczał w interfejsie nierozliczone wydatki starsze niż 14 dni, **aby** delikatnie przypomnieć współlokatorom o uregulowaniu zaległości. | **Given** nierozliczony wydatek dodany 15 dni temu<br>**When** użytkownik otworzy listę wydatków<br>**Then** przy pozycji wyświetla się wizualna plakietka „Oczekuje ponad 14 dni”. | **Could Have** | Do zrobienia |
| **US-12** | **Jako** użytkownik **chcę** inicjować bezpośredni przelew bankowy z poziomu aplikacji przez API banku, **aby** nie otwierać aplikacji bankowej. | *Poza zakresem obecnej wersji produktu (decyzja po rundzie inwestorskiej).* | **Won't Have** | Poza zakresem |

> **Uwaga dotycząca stanu prototypu MVP (`server.js`):** W szybkim prototypie demonstracyjnym z rundy inwestorskiej `US-01` (konta użytkowników) oraz `US-02` (mieszkanie i kod zaproszenia `FLT402`) są zamockowane za pomocą domyślnych danych w pliku `mvp-data.json`, a `US-04` wyświetla bilans ogólny per lokator. Pełna realizacja z relacyjną bazą danych PostgreSQL, uwierzytelnianiem (`bcrypt`) i wieloma mieszkaniami została zaprojektowana w [Zadaniu 2 (Architektura)](architektura.md).

---

## 5. Przegląd backlogu (Peer Review) i wprowadzone poprawki
*(Sekcja przygotowana w ramach weryfikacji jakości wymagań przed rozpoczęciem prac projektowych – do uzupełnienia o dodatkowe uwagi zespołu partnerskiego na zajęciach)*

1. **Uwaga 1 (Niejednoznaczne kryteria w US-05):** Pierwotna wersja kryteriów akceptacji dla nierównego podziału nie określała, co dzieje się przy błędnym zaokrągleniu groszy lub niezgodnej sumie kwot cząstkowych.  
   * **Poprawka:** Doprecyzowano warunek w *Then* – system waliduje sumę po stronie klienta i serwera i blokuje zapis, jeśli suma udziałów nie zgadza się co do grosza z kwotą główną.
2. **Uwaga 2 (Zbyt wysoki priorytet eksportu CSV):** Eksport do CSV (US-10) był pierwotnie oznaczony jako *Should Have*, podczas gdy nie wpływa bezpośrednio na podstawowy problem rozliczeń.  
   * **Poprawka:** Obniżono priorytet US-10 do *Could Have*, aby skupić się w pierwszej kolejności na poprawnej edycji wydatków (US-08) i rozliczaniu długów (US-06).
3. **Uwaga 3 (Brak obsługi awarii zewnętrznego API AI w US-07):** Kryteria nie uwzględniały sytuacji, w której darmowe API modelu językowego przekroczy limit zapytań lub zwróci błąd.  
   * **Poprawka:** Dopisano wymaganie niefunkcjonalne NFR-04 gwarantujące fallback – w przypadku błędu API wydatek zapisuje się z kategorią domyślną „Inne”, bez przerywania pracy użytkownika.
