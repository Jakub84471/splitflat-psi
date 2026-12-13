# Dziennik decyzji – Zadanie grupowe (Wariant A)

**Projekt:** SplitFlat • **Zespół:** Jakub Kalinowski (84471), Mateusz Gorczyński (84465)  
**Raport:** [Wariant A – Awaria na produkcji](wariant-a-awaria-na-produkcji.md) • **Slajdy:** [prezentacja.md](prezentacja.md) / [prezentacja-wariant-a.pptx](prezentacja-wariant-a.pptx)

---

## 1. Role w zespole (2 osoby)

| Osoba | Role | Zakres pracy |
|---|---|---|
| **Jakub Kalinowski (84471)** | Moderator + Incident Commander | Pre-mortem (backend), ryzyka techniczne STRIDE (`R-01`, `R-02`, `R-04`, `R-05`, `R-07`, `R-08`), techniczna część symulacji i runbooka, Issues `SEC-01..03`, `OPS-01`. |
| **Mateusz Gorczyński (84465)** | Strażnik czasu + Protokolant + Comms Lead | Pre-mortem (front/procesy), ryzyka procesowe i RODO (`R-03`, `R-06`, `R-09`, `R-10`), mapa 5×5, komunikaty do klienta, analiza RODO 72 h, Issue `OPS-02`, slajdy. |

---

## 2. Przyjęte założenia

* **Założenie:** Klientem B2B przy 5 000 użytkowników (~1 500 mieszkań) jest operator akademików *AkademikPlus Sp. z o.o.*
* **Założenie:** Aplikacja działa w docelowej architekturze z Zadania 2 (Node.js + PostgreSQL + cache + API AI), bez prawdziwych przelewów bankowych (`US-12` poza zakresem).
* **Założenie:** Zespół utrzymaniowy liczy 2 osoby bez działu SOC 24/7, więc procedury muszą być krótkie i zautomatyzowane.
* **Założenie:** Dla klienta B2B jesteśmy podmiotem przetwarzającym (procesorem), a dla użytkowników B2C administratorem danych (RODO).

---

## 3. Kluczowe decyzje (w tym spór zespołu)

| ID | Decyzja | Rozstrzygnięcie i uzasadnienie |
|---|---|---|
| **D-01** | Wybór wariantu | **Wariant A** – najlepiej pasuje do realnych luk w naszym kodzie (`server.js`, `public/index.html`) i przygotowuje nas pod Zadanie 3 (audyt) i Zadanie 4 (testy/CI). |
| **D-02** | **Spór w zespole:** Wyłączyć aplikację od razu o 18:05 (`503`), czy zostawić online na 5–10 min, żeby diagnozować na żywo? | **Jakub** chciał chwilowo zostawić ruch, by złapać błąd na żywo; **Mateusz** naciskał na natychmiastowe wyłączenie. **Rozstrzygnięcie: wyłączamy od razu.** 30 min przerwy technicznej kosztuje znacznie mniej niż dalszy wyciek danych osobowych (kary UODO + zerwanie umowy z klientem). Reguła wpisana na stałe do runbooka. |
| **D-03** | Rollback czy szybki hotfix w piątek wieczorem? | **Rollback** do wersji sprzed `17:20` + unieważnienie sesji. Hotfix w stresie bez testów zwiększa ryzyko kolejnej awarii. |
| **D-04** | Zgłoszenie RODO (72 h) | **TAK (art. 33 RODO)** – wyciek danych rozliczeniowych i nicków/e-maili innych lokatorów przez 47 min; termin biegnie też przez weekend. |

---

## 4. Użycie AI

* **Do czego użyliśmy AI:** klasyfikacja ryzyk w STRIDE, zredagowanie runbooka, szablonu komunikatu, sprawdzenie art. 33/34 RODO i ułożenie krótkich slajdów.
* **Co poprawiliśmy / odrzuciliśmy:**
  1. Odrzuciliśmy ogólnikowe ryzyka (karty PCI-DSS, klaster Kubernetes) i powiązaliśmy tabelę z realnym kodem SplitFlat (`innerHTML`, `invite_code`, brak `flat_id`).
  2. Uprościliśmy runbook z 5 ról dyżurnych do realistycznych 2 ról (Jakub + Mateusz).
  3. Dopisaliśmy rozróżnienie procesor (B2B) vs administrator (B2C) oraz fakt, że weekend nie zatrzymuje 72 h RODO.
