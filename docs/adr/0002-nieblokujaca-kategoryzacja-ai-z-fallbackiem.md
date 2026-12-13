# ADR-0002: Nieblokująca kategoryzacja wydatków przez zewnętrzne API AI z cache i jawnym fallbackiem

* **Status:** Zaakceptowana
* **Data:** 2026-12-13
* **Autorzy:** Jakub Kalinowski 84471, Mateusz Gorczyński 84465
* **Powiązane wymagania:** `NFR-04` (przejrzystość AI i fallback), `NFR-01` (wydajność < 500 ms), `NFR-02` (minimalizacja danych RODO), `US-07` (sugestia kategorii AI + ręczna korekta)
* **Zmiana względem MVP:** **Tak** (w MVP nie było kategorii ani integracji z AI; wprowadzamy bezpieczny, odporny na awarie wzorzec integracji zamiast synchronicznego, blokującego wywołania)

---

## Kontekst

Po rundzie inwestorskiej i przeglądzie backlogu (Uwaga 3 z Peer Review w Zadaniu 1) zidentyfikowano trzy kluczowe ryzyka związane z funkcją automatycznej kategoryzacji wydatków (`US-07`):
1. **Dostępność i wydajność (`NFR-01`, `NFR-04`):** Zewnętrzne API modelu językowego (LLM) potrafi odpowiadać w 1–3 sekundy, a w darmowym lub podstawowym planie szybko osiąga limity zapytań (`HTTP 429`). Jeśli zapis wydatku zależałby od odpowiedzi AI, awaria zewnętrznego dostawcy całkowicie zablokowałaby główną funkcję aplikacji (dodanie rachunku w < 10 sekund).
2. **Przejrzystość prawna (AI Act, `NFR-04`):** Inwestor zakwestionował sytuację, w której użytkownik nie wie, że kategoria została nadana automatycznie przez AI, lub nie może łatwo poprawić błędnej klasyfikacji.
3. **Prywatność (RODO, `NFR-02`):** Przesyłanie do zewnętrznego modelu LLM pełnego obiektu wydatku (z imionami/mailami lokatorów i kwotami) naruszałoby zasadę minimalizacji danych.

---

## Decyzja

Implementujemy kategoryzację AI jako **odizolowany, nieblokujący komponent z dwustopniową ścieżką decyzyjną (Cache → API LLM z twardym timeoutem → Fallback)** oraz jawnym flagowaniem pochodzenia kategorii w bazie danych:

1. **Zapis wydatku jest niezależny od AI (Fail-Safe):** Backend zapisuje wydatek i udziały w PostgreSQL z domyślną kategorią `„Inne”` (`is_ai_category = false`), dzięki czemu podstawowy zapis zawsze kończy się szybko i niezawodnie.
2. **Pamięć podręczna (Cache) dla powtarzalnych tytułów:** Przed wywołaniem zewnętrznego API backend normalizuje tytuł (np. małe litery, usunięcie znaków specjalnych: `„Biedronka chemia”` → `biedronka chemia`) i sprawdza cache. Trafienie zwraca kategorię w < 5 ms bez zużywania limitu API.
3. **Twardy timeout i automatyczny fallback:** Przy braku wpisu w cache backend wysyła do API LLM **wyłącznie zanonimizowany tytuł wydatku oraz zamkniętą listę dozwolonych kategorii** (zero danych osobowych) z twardym limitem czasu (`1500 ms` przez `AbortController`). W razie timeoutu, błędu `429`/`5xx` lub odpowiedzi spoza dozwolonej listy system loguje incydent i pozostawia kategorię domyślną `„Inne”` (`is_ai_category = false`), nie zwracając użytkownikowi błędu zapisu.
4. **Jawne oznaczanie i ręczna korekta (AI Act):** Jeśli AI zwróci poprawną kategorię, w tabeli `EXPENSES` zapisywana jest flaga `is_ai_category = true`, a interfejs wyświetla wyraźną plakietkę **„Sugestia AI”**. Ręczna zmiana kategorii przez lokatora (`PATCH /api/flats/:flatId/expenses/:id/category`) natychmiast zmienia `is_ai_category = false`.

### Rozważane alternatywy
* **Synchroniczne wywołanie AI przed zapisem w bazie (blokujące):** Odrzucone – awaria lub spowolnienie API LLM bezpośrednio łamie `NFR-04` oraz wydłuża dodawanie wydatku powyżej limitu `NFR-01` (500 ms).
* **Uruchomienie lokalnego modelu ML/LLM na serwerze aplikacji:** Odrzucone – wymaga znacznie większych zasobów RAM/CPU (lub GPU), co jest nieopłacalne kosztowo dla lekkiej aplikacji studenckiej.
* **Wyłącznie statyczny słownik słów kluczowych bez AI:** Odrzucone – słownik nie radzi sobie z potocznymi, zróżnicowanymi tytułami wpisywanymi przez studentów (np. *„Żabka na wieczór”*, *„płyn do naczyń i worki”*), choć cache dla częstych wpisów przejmuje jego największą zaletę (szybkość i zerowy koszt przy powtórzeniach).

---

## Konsekwencje

### Pozytywne
* **100% odporności rdzenia aplikacji na awarie zewnętrzne (`NFR-04`):** Użytkownicy zawsze mogą dodać wydatek i rozliczyć mieszkanie, nawet gdy dostawca AI ma awarię lub wyczerpie się limit zapytań.
* **Zgodność z AI Act i RODO (`NFR-02`, `NFR-04`):** Każdy wpis sklasyfikowany przez AI jest trwale oznaczony w bazie (`is_ai_category`) i w UI, a poza system nie wypływają żadne dane osobowe lokatorów.
* **Kontrola kosztów i skalowalność:** Warstwa cache istotnie redukuje liczbę wywołań LLM dla powtarzalnych miesięcznych rachunków („Czynsz”, „Prąd”, „Internet”, „Biedronka”), co chroni przed szybkim wyczerpaniem limitów przy wzroście liczby użytkowników.

### Negatywne / koszty do zaakceptowania
* **Chwilowa niespójność kategorii w przypadku fallbacku lub trybu asynchronicznego:** Przy timeoutcie lub przeciążeniu API użytkownik zobaczy domyślną kategorię `„Inne”` i może chcieć poprawić ją ręcznie.
* **Konieczność utrzymania klucza API i konfiguracji środowiska:** Klucz dostępowy do API LLM musi być bezpiecznie wstrzykiwany przez zmienne środowiskowe (`.env`, nigdy w repozytorium – krytyczny punkt audytu w Zadaniu 3).
* **Zależność od jakości promptu:** Należy wymusić po stronie API odpowiedź ustrukturyzowaną (JSON / zamknięta lista kategorii) oraz walidować odpowiedź przed zapisem w bazie.
