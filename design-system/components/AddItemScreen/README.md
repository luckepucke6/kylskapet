# AddItemScreen

Skärmen "Ny vara" utan rullgardinsmenyer: stort namnfält med ikon som byts medan man skriver, platsbrickor, kategorichips, nivåväljare och datumchips.

Ordning: namn (+ snabbval) → Var ska den ligga? (ChoiceTiles) → Kategori (Chips, AI-gissad) → Hur mycket finns? (SegmentedControl + LevelIndicator/Stepper) → Bäst före (ExpiryPicker) → Spara vara.
- Skanna-knappen uppe till höger fyller i namn, kategori och bild från streckkoden.
- AI-gissningar markeras med lavendelpillret "Gissad"/"Förslag" och är förvalda men går att ändra.
- Öppnas från plusknappen i menyn som ett ark nerifrån.
