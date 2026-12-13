# SplitFlat – rozliczanie wydatków w mieszkaniu współdzielonym



**Autorzy:** Jakub Kalinowski 84471, Mateusz Gorczyński 84465

---

## O aplikacji
**SplitFlat** to lekka aplikacja webowa zaprojektowana z myślą o studentach i współlokatorach wynajmujących razem mieszkanie. Rozwiązuje problem chaosu w arkuszach kalkulacyjnych przy dzieleniu czynszu, rachunków oraz codziennych zakupów.

### Główne założenia produktu:
* **Model mieszkania:** dołączanie współlokatorów przez 6-znakowy kod zaproszenia (bez podawania cudzych adresów e-mail – zgodność z RODO).
* **Elastyczny podział kosztów:** obsługa podziału równego, kwotowego oraz wykluczania wybranych osób z konkretnego rachunku.
* **Kategoryzacja AI:** automatyczne sugerowanie kategorii wydatku na podstawie tytułu z wyraźnym oznaczeniem dla użytkownika (zgodność z AI Act) i możliwością ręcznej korekty.
* **Kompensacja długów:** czytelny widok netto („kto komu ile musi przelać na czysto”) oraz oznaczanie spłat.

---

## Struktura repozytorium i postęp prac

| Etap | Zadanie | Artefakty w repozytorium | Status |
|---|---|---|---|
| **Zadanie 1** | Wymagania i backlog po rundzie inwestorskiej | [Dokumentacja wymagań](docs/zadanie-1-wymagania.md) • Tablica w zakładce **Projects** | Zrobione |
| **Zadanie 2** | Modelowanie i architektura (UML, ERD, C4, ADR) | [Dokumentacja architektury](docs/architektura.md) • [Decyzje ADR](docs/adr/) | Zrobione |
| **Zadanie grupowe** | Praca w pokojach – Wariant A: Awaria na produkcji | [Raport i runbook](docs/zadanie-grupowe/wariant-a-awaria-na-produkcji.md) • [Dziennik decyzji](docs/zadanie-grupowe/dziennik-decyzji.md) • [Slajdy (MD)](docs/zadanie-grupowe/prezentacja.md) • [Prezentacja (PPTX)](docs/zadanie-grupowe/prezentacja-wariant-a.pptx) | Wersja robocza (PR) |
| **Zadanie 3** | Audyt krzyżowy kodu i poprawki | `docs/audyt-kodu.md` | Do zrobienia |
| **Zadanie 4** | Strategia testów, testy automatyczne i CI | `docs/strategia-testow.md` • `.github/workflows/` | Do zrobienia |
| **Zadanie 5** | Testy użyteczności (UX / dostępność) | `docs/raport-ux.md` | Do zrobienia |
| **Wspólne** | Dokumentacja użycia narzędzi AI | [Dziennik AI](DZIENNIK_AI.md) | Aktualizowany na bieżąco |

---

## Planowany stos technologiczny (MVP -> Produkt docelowy)
* **Backend:** Node.js + Express
* **Frontend:** HTML, CSS, JavaScript
* **Baza danych:** PostgreSQL (w obecnym prototypie MVP: lokalny plik `mvp-data.json`)
* **CI/CD:** GitHub Actions

---

## Uruchomienie lokalne (prototyp MVP)

Wymagania: **Node.js** (zalecane v18+) oraz **npm**.

```bash
# 1. Instalacja zależności
npm install

# 2. Uruchomienie serwera aplikacji
npm start
```

Aplikacja uruchomi się pod adresem `http://localhost:3000`. Przy pierwszym starcie automatycznie utworzy lokalny plik `mvp-data.json` (wykluczony z repozytorium w `.gitignore`) z przykładowym mieszkaniem i wydatkiem startowym.
