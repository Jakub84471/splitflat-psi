# Dziennik wykorzystania AI

Zgodnie z zasadami projektu dokumentuję użycie narzędzi AI na każdym etapie prac wraz z weryfikacją i odrzuconymi propozycjami.

## Zadanie 1: Wymagania i backlog po rundzie inwestorskiej

* **Do czego użyto AI:** Pomoc w sformalizowaniu wymagań niefunkcjonalnych oraz wygenerowaniu szablonu kryteriów akceptacji w składni Gherkin (`Given / When / Then`) dla zdefiniowanych przypadków użycia aplikacji SplitFlat.
* **Co odrzucono lub poprawiono (z uzasadnieniem):**
  1. **Odrzucono propozycję dodania User Story dla OCR skanowania paragonów ze zdjęcia:** AI zaproponowało rozpoznawanie tekstu ze zdjęć paragonów jako funkcję *Must Have*. Odrzuciłem to, ponieważ przetwarzanie obrazów i parsowanie pozycji z paragonów różnych sieci handlowych jest zbyt podatne na błędy i wykracza poza realistyczny zakres czasowy projektu (zastąpiono lżejszą kategoryzacją na podstawie tytułu wpisu).
  2. **Poprawiono priorytetyzację MoSCoW dla powiadomień e-mail/push:** Model zaproponował automatyczne wysyłanie maili przypominających o długach jako *Must Have*. Zmieniłem to na wizualny wskaźnik w interfejsie (*Could Have*, US-11), aby uniknąć konieczności utrzymywania serwera SMTP i ryzyka trafiania powiadomień do spamu.
  3. **Doprecyzowano wymaganie NFR-02:** AI podało ogólny zapis „aplikacja musi być bezpieczna i zgodna z RODO”. Przepisałem to na konkretne, weryfikowalne wymagania: hashowanie haseł (bcrypt), ochrona przed IDOR oraz rezygnacja z wpisywania cudzych adresów e-mail przy zapraszaniu do mieszkania.
