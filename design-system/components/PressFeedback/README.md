# PressFeedback

Allt som går att trycka på svarar direkt: det krymper till 97 % medan fingret ligger kvar, och valda lägen byter färg mjukt.

- Skala 0.97 på 100 ms `ease-out` (plusknappen 0.92). Gäller knappar, brickor, chips, kort och rader – redan inbyggt i klasserna i `bundle.css`.
- Val: bakgrund och ram övergår på 150 ms; bocken i en vald bricka "poppar" fram med `ease-spring`.
- Ta bort webbläsarens grå tryckmarkering (`-webkit-tap-highlight-color: transparent`).
- I React med motion: `whileTap={{ scale: 0.97 }}`.
