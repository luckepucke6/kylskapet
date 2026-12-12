# Inline-ifyllning per rad i Skanna flera (nivå Stor)

Mål: fylla i mängd (efter varans typ) och bäst före direkt på varje rad i Hittade och Okända, utan ark.

Beslut: raden fälls ut på plats, en öppen åt gången, varje val sparas direkt (`setDetails`). "Fler val" öppnar befintliga `ScanEntrySheet` (plats, kategori, typ). Okända rader kan fyllas i före Rädda; värdena följer med. Nedre panelen finns kvar; en rad som fyllts i räknas som klar.

Steg:
1. Bryt ut `QuickLevelPicker` ur `QuickEntryPanel` (drag, piltangenter) – Copilot
2. `RowInlineEditor` (nivå, antal-Stepper, vikt, ExpiryPicker) – Copilot
3. Utfällbara rader i `ScanBatchPage` – Copilot
4. Tester – Codex
5. tsc, vitest, webbläsare 1024 och 390 px, unslop – Claude

Risker: fokus i textfält stänger av skannern (blur efter val); lång lista på mobil (en öppen rad); Oöppnad-regeln för uppräkning.
