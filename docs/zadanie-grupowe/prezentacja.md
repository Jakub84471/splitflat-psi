# Prezentacja – SplitFlat (Wariant A: Awaria na produkcji)

**Zespół:** Jakub Kalinowski (84471) • Mateusz Gorczyński (84465)  
**Plik do wyświetlenia:** [prezentacja-wariant-a.pptx](prezentacja-wariant-a.pptx) *(6 krótkich slajdów, ok. 4–5 min)*  
**Podział:** Slajdy 1, 2, 6 – Jakub • Slajdy 3, 4, 5 – Mateusz.

---

## Slajd 1: Wariant A – Scenariusz i założenia
* **Scenariusz:** Rok po starcie, **5 000 użytkowników** (~1 500 mieszkań), klient B2B (*AkademikPlus*).
* **Piątek, 18:00:** *„Nic nie działa, a nasi użytkownicy widzą cudze dane”*.
* **Założenia:** Node.js + PostgreSQL + cache + API AI • brak przelewów bankowych (`US-12`) • 2-osobowy zespół bez SOC 24/7.

## Slajd 2: 3 największe ryzyka (z 10 w STRIDE)
1. **`R-01` (20/25 – I/E): Wyciek między mieszkaniami** (IDOR / cache bez `flatId`) → RODO 72 h i utrata klienta.
2. **`R-02` (20/25 – D): Przeciążenie / crash serwera** → pełna niedostępność w szczycie rozliczeń.
3. **`R-03` (16/25 – Proces): Deploy bez testów i rollbacku** → mnożnik, który potrafi wywołać `R-01` i `R-02` naraz.

## Slajd 3: Symulacja piątku 18:00
* **Przyczyna:** ręczny deploy o `17:20` (klucz cache bez `flatId` + wyczerpanie puli połączeń DB).
* `18:00` **Mateusz:** odbiera telefon, zbiera fakty, update za 15 min.
* `18:05` **Tryb serwisowy (503)** – natychmiastowe zatrzymanie wycieku.
* `18:09` **Jakub:** diagnoza z diffu i logów → **start zegara RODO (72 h)**.
* `18:15–18:22` Komunikat #1 + **rollback**, czyszczenie cache, reset sesji.
* `18:35–18:42` Test 2 mieszkań → powrót usługi + Komunikat #2.

## Slajd 4: Co poszło źle + decyzja sporna
* **Co poszło źle w ćwiczeniu:**
  * Klient był naszym monitoringiem (40 min awarii bez alertu).
  * Brak przećwiczonego kill-switcha i rollbacku 1 komendą.
  * Ubogi log (`server.js` bez `user_id`/`flat_id`) utrudnia ocenę skali RODO.
* **Spór w zespole (18:05):** Zostawić online na 5 min (Jakub) vs wyłączyć od razu (Mateusz).
* **Rozstrzygnięcie:** Natychmiastowy tryb serwisowy 503 – 30 min przerwy kosztuje mniej niż dalszy wyciek i kara UODO.

## Slajd 5: Runbook SEV-1 i RODO (72 h)
* **Runbook:** Wykrycie → Kill-switch (503) → Diagnoza → Rollback + reset sesji → Komunikaty (15/30 min) → Post-Mortem (48 h).
* **RODO – czy zgłaszamy do UODO? TAK (art. 33):**
  * Naruszenie poufności danych lokatorów przez 47 min.
  * **72 h biegną też w weekend** (`piątek 18:09 → poniedziałek 18:09`).
  * B2B: pilne powiadomienie klienta (procesor); B2C: zgłoszenie do UODO (+ art. 34 przy wycieku e-maili/sesji).

## Slajd 6: Wniosek dla SplitFlat i 5 zmian w backlogu
* **Główny wniosek:** Najpierw bariery bezpieczeństwa i monitoring, dopiero potem nowe funkcje.
* **Dodane do GitHub Issues (`Must Have`):**
  * `#13 SEC-01`: Middleware anty-IDOR + prefiks `flat:{flatId}` w cache
  * `#14 SEC-02`: Usunięcie `innerHTML` (XSS) + `helmet`/CSP + `HttpOnly`
  * `#15 OPS-01`: `/health`, globalny error handler, logi JSON bez PII
  * `#16 OPS-02`: GitHub Actions CI + zakaz deployów w piątek + `MAINTENANCE_MODE`
  * `#17 SEC-03`: Walidacja kwot + rate-limiting logowania i kodów zaproszeń
