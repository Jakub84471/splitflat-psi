# Zadanie grupowe – Wariant A: Awaria na produkcji (SplitFlat)

**Zespół:** Jakub Kalinowski (84471), Mateusz Gorczyński (84465)  
**Dokumenty powiązane:** [Dziennik decyzji](dziennik-decyzji.md) • [Prezentacja (MD)](prezentacja.md) • [Prezentacja (PPTX)](prezentacja-wariant-a.pptx)

**Scenariusz:** Rok po starcie SplitFlat ma **5 000 użytkowników** (~1 500 mieszkań) i klienta B2B (*AkademikPlus Sp. z o.o.* – operator akademików). W piątek o **18:00** klient dzwoni: *„Nic nie działa, a nasi użytkownicy widzą cudze dane”*. Pracujemy na docelowej architekturze z [Zadania 2](../architektura.md) (Node.js + PostgreSQL + cache + API AI), w 2-osobowym zespole, bez prawdziwych przelewów bankowych (`US-12` poza zakresem).

---

## 1. Pre-mortem (dlaczego SplitFlat „zawiódł”?)

* **Jakub (backend / bezpieczeństwo):** brak sprawdzenia `flat_id` (IDOR), wspólny klucz cache bez `flatId`, wyczerpanie połączeń bazy lub crash Node.js (jak `JSON.parse` bez `try/catch` w [`server.js`](../../server.js)), brute-force 6-znakowego `invite_code`, brak fallbacku przy błędzie API AI.
* **Mateusz (frontend / procesy):** Stored XSS przez `innerHTML` w [`public/index.html`](../../public/index.html), ręczny deploy w piątek bez testów i rollbacku, brak monitoringu i alertów (dowiadujemy się od klienta), brak planu kontaktu z klientem i procedury RODO 72 h, manipulacja kwotami bez walidacji.

**Zgrupowane przyczyny (bez duplikatów):**
1. **Luki izolacji danych:** IDOR / błędny cache, XSS na froncie, zgadywanie kodów zaproszeń.
2. **Brak odporności na ruch:** przeciążenie bazy / crash serwera w szczycie rozliczeń, brak limitów API AI.
3. **Brak CI/CD i monitoringu:** nieprzetestowany deploy w piątek, brak alertów `5xx` i brak szybkiego rollbacku.
4. **Brak procedur kryzysowych:** niejasne role, brak gotowych komunikatów i ścieżki zgłoszenia RODO.

---

## 2. Rejestr ryzyk (STRIDE) i mapa ryzyka

Skala: **P** (Prawdopodobieństwo 1–5) × **W** (Wpływ 1–5) = **Wynik** (maks. 25).  
STRIDE: **S**poofing, **T**ampering, **R**epudiation, **I**nformation Disclosure, **D**enial of Service, **E**levation of Privilege.

| ID | STRIDE / Typ | Ryzyko w SplitFlat | P | W | Wynik | Właściciel | Działanie zapobiegawcze |
|---|---|---|---|---|---|---|---|
| **R-01** | **I / E** | Wyciek danych między mieszkaniami (IDOR / brak `flatId` w kluczu cache; w MVP brak izolacji mieszkań). | 4 | 5 | **20** | Jakub | Middleware sprawdzający `FLAT_MEMBERSHIPS`, prefiks `flat:{flatId}:` w cache, testy 2 mieszkań w CI. |
| **R-02** | **D** | Awaria lub przeciążenie serwera w szczycie rozliczeń (wyczerpanie puli DB / nieobsłużony wyjątek Node.js). | 4 | 5 | **20** | Jakub | PostgreSQL z pulą połączeń (ADR-0001), globalny error handler, `/health`, rate-limiting. |
| **R-03** | Procesowe | Deploy w piątek bez testów automatycznych i szybkiego rollbacku. | 4 | 4 | **16** | Mateusz | CI (GitHub Actions), zakaz wdrożeń w piątki po 14:00, przetestowany rollback 1 komendą. |
| **R-04** | **S / I** | Stored XSS w tytułach wydatków (`innerHTML` w `public/index.html`) – kradzież sesji lokatora. | 3 | 5 | **15** | Jakub | Zamiana `innerHTML` na `textContent`, nagłówki `helmet`/CSP, cookies `HttpOnly`. |
| **R-05** | **S / E** | Brute-force 6-znakowych kodów zaproszeń (`invite_code`) i wejście do cudzego mieszkania. | 3 | 5 | **15** | Jakub | Rate-limiting (5 prób / 15 min), kody losowane kryptograficznie, możliwość resetu kodu. |
| **R-06** | Operacyjne | Brak monitoringu i alertów `5xx` – awarię wykrywa dopiero telefon klienta. | 4 | 3 | **12** | Mateusz | Logi JSON (bez PII), Sentry + prosty alert uptime przy wzroście błędów `5xx`. |
| **R-07** | **T** | Wysłanie ujemnej kwoty lub błędnego podziału (`POST /api/expenses` bez walidacji w MVP). | 4 | 3 | **12** | Jakub | Walidacja po stronie serwera, kwoty jako `INTEGER` w groszach, transakcja ACID. |
| **R-08** | **D** | Limit `HTTP 429` lub awaria zewnętrznego API AI blokująca zapis wydatków. | 4 | 3 | **12** | Jakub | Timeout `1500 ms`, cache tytułów i fallback do kategorii „Inne” (ADR-0002, `NFR-04`). |
| **R-09** | **I** (RODO) | Wyciek PII (e-mail, nick) do zewnętrznego API LLM lub do logów aplikacji. | 3 | 4 | **12** | Mateusz | Wysyłanie do AI wyłącznie oczyszczonego tytułu wydatku, maskowanie pól w logach, hosting UE. |
| **R-10** | **R** | Cicha edycja wydatku przez lokatora bez śladu („zawsze tyle było”). | 3 | 3 | **9** | Mateusz | Tabela `EXPENSE_AUDIT_LOGS`, soft delete i znacznik „Edytowano [data]” (`US-08`). |

### Mapa ryzyka (P × W)
🔴 Krytyczne (16–25) • 🟠 Wysokie (10–15) • 🟡 Średnie (5–9) • 🟢 Niskie (1–4)

| P \ W | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **5** | 🟡 5 | 🟠 10 | 🟠 15 | 🔴 20 | 🔴 25 |
| **4** | 🟢 4 | 🟡 8 | 🟠 **12**: `R-06`, `R-07`, `R-08` | 🔴 **16**: `R-03` | 🔴 **20**: **`R-01`**, **`R-02`** |
| **3** | 🟢 3 | 🟡 6 | 🟡 **9**: `R-10` | 🟠 **12**: `R-09` | 🟠 **15**: `R-04`, `R-05` |
| **2** | 🟢 2 | 🟢 4 | 🟡 6 | 🟡 8 | 🟠 10 |
| **1** | 🟢 1 | 🟢 2 | 🟢 3 | 🟢 4 | 🟡 5 |

**Trzy największe ryzyka:**
1. **`R-01` (20 pkt):** Bezpośredni wyciek cudzych danych (RODO 72 h, utrata klienta B2B) – w obecnym MVP brakuje separacji mieszkań.
2. **`R-02` (20 pkt):** Pełna niedostępność w szczycie rozliczeń na początku miesiąca / w piątek wieczorem.
3. **`R-03` (16 pkt):** Mnożnik powyższych – jeden nieprzetestowany piątkowy deploy potrafi jednocześnie wywołać `R-01` i `R-02`.

---

## 3. Symulacja incydentu (piątek, 18:00)

**Przyczyna:** O `17:20` wrzucono ręcznie „poprawkę wydajności” z globalnym kluczem cache `'state_summary'` (bez `flatId` → mieszanie danych mieszkań) oraz błędem wyczerpującym pulę połączeń PostgreSQL (`503`).

| Godz. | Kto | Co robi |
|---|---|---|
| **18:00** | **Mateusz** (Comms) | Odbiera telefon klienta, zbiera fakty (od kiedy, jakie ekrany), nie zgaduje przyczyny, obiecuje update za 15 min. |
| **18:05** | **Jakub + Mateusz** | Krótki spór (zostawić online czy wyłączyć?) → decyzja: **priorytet to zatrzymanie wycieku** → Jakub włącza tryb serwisowy (HTTP 503). |
| **18:09** | **Jakub** (Tech) | Sprawdza diff commita z `17:20` i logi → znajduje brak `flatId` w cache i `pool exhausted`. **Start zegara RODO (72 h → poniedziałek 18:09).** |
| **18:15** | **Mateusz** | Wysyła Komunikat #1 do klienta i na stronę statusu (wyłączono dostęp dla ochrony danych, następny update `18:45`). |
| **18:22** | **Jakub** | Robi **rollback** wersji sprzed `17:20`, czyści cache, unieważnia sesje i zabezpiecza logi z `17:20–18:07` pod raport RODO. |
| **18:35** | **Jakub + Mateusz** | Test na 2 osobnych kontach testowych (Mieszkanie A i B) – brak wycieku, odpowiedź `< 500 ms`. |
| **18:42** | **Jakub + Mateusz** | Przywrócenie ruchu i wysyłka Komunikatu #2 (usługa działa, analiza logów pod RODO w toku). |

**Co poszło źle już w samym ćwiczeniu?**
* **Brak monitoringu:** awaria trwała 40 min (`17:20–18:00`), zanim klient sam zadzwonił.
* **Strata czasu na spór o 18:05:** nie mieliśmy wcześniej spisanej zasady *„wyciek = natychmiastowy tryb serwisowy”*.
* **Brak przećwiczonego rollbacku i kill-switcha** oraz **ubogie logi** (w `server.js` brak `user_id`/`flat_id`, co utrudnia policzenie poszkodowanych kont dla UODO).

---

## 4. Plan reakcji

### 4.1. Runbook incydentu SEV-1
1. **Wykrycie:** alert `5xx > 2%`, brak `/health` lub zgłoszenie klienta → otworzyć notatkę incydentu i zapisać dokładną godzinę.
2. **Eskalacja:** Jakub (Incident Commander) + Mateusz (Comms & RODO). Przy podejrzeniu wycieku danych: **natychmiast tryb serwisowy (`HTTP 503`)** i kopia logów przed jakąkolwiek zmianą.
3. **Diagnoza:** `git log -n 5`, logi `5xx`, stan puli połączeń DB, weryfikacja kluczy cache / middleware `flat_id`.
4. **Naprawa:** **rollback** do ostatniej stabilnej wersji (nie hotfix w stresie), czyszczenie cache, unieważnienie sesji, test kontrolny na 2 osobnych mieszkaniach.
5. **Komunikacja:** pierwszy komunikat w **15 min**, kolejne co **30 min**, na koniec podsumowanie po przywróceniu działania.
6. **Wnioski:** spotkanie *Blameless Post-Mortem* do 48 h, domknięcie formalności RODO (do 72 h) i zadania naprawcze w backlogu.

### 4.2. Szablon komunikatu dla klienta
> **Temat:** [SplitFlat – Pilne] Przerwa techniczna i weryfikacja incydentu bezpieczeństwa  
>  
> O godzinie **[HH:MM]** otrzymaliśmy sygnał o błędnym działaniu SplitFlat i ryzyku wyświetlania danych innych mieszkań. Dla bezpieczeństwa użytkowników o **[HH:MM]** włączyliśmy tryb serwisowy i cofamy ostatnią aktualizację.  
>  
> Aplikacja nie przetwarza danych kart ani przelewów bankowych, a hasła są zahashowane (`bcrypt`). Kolejną aktualizację przekażemy o **[HH:MM + 30 min]**.  
> Kontakt: Mateusz Gorczyński, Zespół SplitFlat.

*(W komunikacie końcowym dodajemy: godzinę przywrócenia usługi, krótką przyczynę – błąd cache po aktualizacji, informację o wylogowaniu sesji i terminie przekazania raportu pod RODO.)*

### 4.3. Notatka RODO (72 godziny)
* **Czy wymaga zgłoszenia do Prezesa UODO? TAK (art. 33 RODO).**
* **Dlaczego:** Przez 47 minut inni użytkownicy mogli widzieć cudze dane osobowe i rozliczeniowe (nicki/e-maile, wydatki, mieszkania) – doszło do naruszenia poufności z realnym ryzykiem dla praw użytkowników.
* **Termin:** **72 godziny od stwierdzenia naruszenia** (`piątek 18:09 → poniedziałek 18:09`) – **weekend nie wstrzymuje biegu terminu** (możliwe zgłoszenie wstępne z art. 33 ust. 4 i uzupełnienie po analizie logów).
* **Role:** Dla klienta B2B (*AkademikPlus*) jako podmiot przetwarzający zgłaszamy incydent klientowi bez zbędnej zwłoki (do 24 h), a dla użytkowników B2C zgłaszamy sami do UODO. Jeśli wyciekły e-maile lub sesje (wysokie ryzyko) – dodatkowo zawiadamiamy poszkodowanych użytkowników (**art. 34 RODO**).

---

## 5. Zmiany dodane do backlogu (GitHub Issues)

| ID | Issue na GitHubie | Priorytet | Cel |
|---|---|---|---|
| **SEC-01** | [#13 – Middleware anty-IDOR i izolacja kluczy cache](https://github.com/Jakub84471/splitflat-psi/issues/13) | Must Have | Blokada podglądu cudzych mieszkań + testy 2 mieszkań w CI (`R-01`). |
| **SEC-02** | [#14 – Usunięcie XSS w `public/index.html` + `helmet`/CSP](https://github.com/Jakub84471/splitflat-psi/issues/14) | Must Have | Zastąpienie `innerHTML` przez `textContent` i `HttpOnly` cookies (`R-04`). |
| **OPS-01** | [#15 – Endpoint `/health`, globalny error handler i logi bez PII](https://github.com/Jakub84471/splitflat-psi/issues/15) | Must Have | Brak crashów procesu, alerty `5xx` i logi pozwalające ocenić skalę RODO (`R-02`, `R-06`, `R-09`). |
| **OPS-02** | [#16 – CI (GitHub Actions), zakaz deployów w piątek i `MAINTENANCE_MODE`](https://github.com/Jakub84471/splitflat-psi/issues/16) | Must Have | Testy przed wdrożeniem i 1-kliknięciowy kill-switch `HTTP 503` (`R-03`). |
| **SEC-03** | [#17 – Walidacja kwot + rate-limiting logowania i kodów zaproszeń](https://github.com/Jakub84471/splitflat-psi/issues/17) | Must Have | Ochrona przed ujemnymi kwotami, brute-force kodów i awarią API AI (`R-05`, `R-07`, `R-08`). |
