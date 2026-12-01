# BottomSheet

Ark som glider upp nerifrån – för "Ny vara" och andra snabba uppgifter som inte är egna sidor.

- 400 ms `ease-out` upp, bakgrunden mörknar till 35 % samtidigt. Stängs med krysset, tryck på bakgrunden eller svep nedåt (följer fingret, släpp under halva höjden = stäng).
- `bg`-färg, `radius-xl` upptill, ett grepp (40×5 px) högst upp.
- Fullhöjdsark för "Ny vara"; halvhöjd för små val (t.ex. "Välj datum").
- I React: motion med `drag="y"` och `AnimatePresence`, eller biblioteket vaul.
