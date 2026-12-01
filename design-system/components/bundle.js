/* @ds-bundle: {"format":4,"namespace":"Skafferi","components":[]} */
/* Skafferiappen – egna ikoner och illustrationer.
   Ikoner: 24x24, fyllda, tvåtonade. Huvudform i currentColor, andra tonen (klass "s") i currentColor med 38 % opacitet.
   Illustrationer: platta, färgglada former utan konturer, färger via klasser il-* (se bundle.css).
   Användning i HTML:  <i class="sk-i" data-icon="egg"></i>   <span class="sk-ill" data-ill="fridge"></span>
   Skafferi.mount() byter ut sådana element mot SVG. Skafferi.iconFor("Ägg", "dairy") väljer ikon för en vara. */
(function () {
  var I = {
    /* ---------- Navigering och handlingar ---------- */
    home: '<path class="s" d="M5 10.2 12 4.5l7 5.7V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M12 2.6c.3 0 .6.1.9.3l8.4 6.8a1.2 1.2 0 1 1-1.5 1.9L12 5.3l-7.8 6.3a1.2 1.2 0 1 1-1.5-1.9l8.4-6.8c.3-.2.6-.3.9-.3z"/><rect x="9.5" y="13.5" width="5" height="7.5" rx="1.6"/>',
    grid: '<rect x="3" y="3" width="8" height="8" rx="2.6"/><rect class="s" x="13" y="3" width="8" height="8" rx="2.6"/><rect class="s" x="3" y="13" width="8" height="8" rx="2.6"/><rect x="13" y="13" width="8" height="8" rx="2.6"/>',
    cart: '<path class="s" d="M5.2 6h15.1a1 1 0 0 1 1 1.2l-1.4 7a2 2 0 0 1-2 1.6H8.4a2 2 0 0 1-2-1.7z"/><path d="M2.5 3.2h2.2c.8 0 1.5.6 1.6 1.4l1.5 11c.1.6.6 1 1.2 1h10a1.2 1.2 0 1 1 0 2.4H9a3.6 3.6 0 0 1-3.6-3.1L4 5.6H2.5a1.2 1.2 0 1 1 0-2.4z"/><circle cx="9.5" cy="21" r="1.8"/><circle cx="17.5" cy="21" r="1.8"/>',
    pot: '<rect class="s" x="8.3" y="1.5" width="2.2" height="4" rx="1.1"/><rect class="s" x="13.5" y="1.5" width="2.2" height="4" rx="1.1"/><rect class="s" x="4" y="8" width="16" height="3" rx="1.5"/><rect class="s" x="10.5" y="6.3" width="3" height="2.5" rx="1"/><path d="M5 12.5h14V17a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><rect x="2" y="13" width="4" height="2.4" rx="1.2"/><rect x="18" y="13" width="4" height="2.4" rx="1.2"/>',
    store: '<path class="s" d="M4 11h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M5.2 3h13.6l2.6 5.4a2.5 2.5 0 0 1-4.6 1.8 2.6 2.6 0 0 1-4.8 0 2.6 2.6 0 0 1-4.8 0 2.5 2.5 0 0 1-4.6-1.8z"/><rect x="9.5" y="14" width="5" height="7" rx="1.4"/>',
    plus: '<rect x="10.6" y="4" width="2.8" height="16" rx="1.4"/><rect x="4" y="10.6" width="16" height="2.8" rx="1.4"/>',
    minus: '<rect x="4" y="10.6" width="16" height="2.8" rx="1.4"/>',
    close: '<rect x="10.6" y="3.5" width="2.8" height="17" rx="1.4" transform="rotate(45 12 12)"/><rect x="10.6" y="3.5" width="2.8" height="17" rx="1.4" transform="rotate(-45 12 12)"/>',
    check: '<path d="M9.6 17.8c-.3 0-.7-.1-.9-.4l-4.3-4.3a1.3 1.3 0 1 1 1.8-1.8l3.4 3.4 7.9-7.9a1.3 1.3 0 1 1 1.8 1.8l-8.8 8.8c-.2.3-.6.4-.9.4z"/>',
    "chevron-right": '<path d="M9 5.2a1.3 1.3 0 0 1 1.8 0l5.9 5.9c.5.5.5 1.3 0 1.8l-5.9 5.9a1.3 1.3 0 0 1-1.8-1.8l5-5-5-5a1.3 1.3 0 0 1 0-1.8z"/>',
    "chevron-down": '<path d="M5.2 9a1.3 1.3 0 0 1 1.8 0l5 5 5-5a1.3 1.3 0 0 1 1.8 1.8l-5.9 5.9c-.5.5-1.3.5-1.8 0l-5.9-5.9a1.3 1.3 0 0 1 0-1.8z"/>',
    "arrow-up-right": '<path d="M8 5.5h9.2c.7 0 1.3.6 1.3 1.3V16a1.3 1.3 0 1 1-2.6 0V9.9l-8.6 8.6a1.3 1.3 0 0 1-1.8-1.8l8.6-8.6H8a1.3 1.3 0 1 1 0-2.6z"/>',
    search: '<circle class="s" cx="10.5" cy="10.5" r="6.5"/><path d="M10.5 2.5a8 8 0 0 1 6.3 12.9l4.4 4.4a1.4 1.4 0 0 1-2 2l-4.4-4.4A8 8 0 1 1 10.5 2.5zm0 2.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4z"/>',
    barcode: '<rect class="s" x="2" y="3" width="20" height="18" rx="4.5"/><rect x="5.5" y="7" width="2" height="10" rx="1"/><rect x="9" y="7" width="1.2" height="10" rx=".6"/><rect x="11.4" y="7" width="2.4" height="10" rx="1"/><rect x="15" y="7" width="1.2" height="10" rx=".6"/><rect x="17.3" y="7" width="1.6" height="10" rx=".8"/>',
    receipt: '<path class="s" d="M5 2.5h14v19l-2.3-1.5-2.4 1.5-2.3-1.5-2.4 1.5-2.3-1.5L5 21.5z"/><rect x="8" y="6.5" width="8" height="2.2" rx="1.1"/><rect x="8" y="10.8" width="8" height="2.2" rx="1.1"/><rect x="8" y="15" width="5" height="2.2" rx="1.1"/>',
    clock: '<circle class="s" cx="12" cy="12" r="9.5"/><rect x="10.8" y="6" width="2.4" height="7.4" rx="1.2"/><rect x="10.8" y="11" width="6" height="2.4" rx="1.2"/>',
    calendar: '<rect class="s" x="3" y="5" width="18" height="16" rx="4"/><path d="M7 5h10a4 4 0 0 1 4 4v1H3V9a4 4 0 0 1 4-4z"/><rect x="7" y="2.5" width="2.4" height="5" rx="1.2"/><rect x="14.6" y="2.5" width="2.4" height="5" rx="1.2"/><rect x="7" y="13" width="3.2" height="3.2" rx="1"/>',
    sparkle: '<path d="M12 2.5c.5 0 .9.3 1 .8l1.1 4.3a3 3 0 0 0 2.2 2.2l4.3 1.1a1 1 0 0 1 0 2l-4.3 1.1a3 3 0 0 0-2.2 2.2l-1.1 4.3a1 1 0 0 1-2 0l-1.1-4.3a3 3 0 0 0-2.2-2.2l-4.3-1.1a1 1 0 0 1 0-2l4.3-1.1a3 3 0 0 0 2.2-2.2l1.1-4.3c.1-.5.5-.8 1-.8z"/>',
    trash: '<rect class="s" x="5" y="7" width="14" height="14" rx="3"/><rect x="3" y="4.5" width="18" height="2.6" rx="1.3"/><rect x="9" y="2.3" width="6" height="3" rx="1.2"/><rect x="9" y="10.5" width="2" height="7" rx="1"/><rect x="13" y="10.5" width="2" height="7" rx="1"/>',
    household: '<circle class="s" cx="16.5" cy="8.5" r="3"/><path class="s" d="M15.6 13.6a5.6 5.6 0 0 1 6.4 5.5c0 .8-.6 1.4-1.4 1.4h-3.4a8 8 0 0 0-1.6-6.9z"/><circle cx="9" cy="8" r="3.6"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0c0 .8-.7 1.5-1.5 1.5H4c-.8 0-1.5-.7-1.5-1.5z"/>',
    warning: '<circle class="s" cx="12" cy="12" r="9.5"/><rect x="10.8" y="6" width="2.4" height="8" rx="1.2"/><circle cx="12" cy="17.2" r="1.5"/>',

    /* ---------- Platser ---------- */
    fridge: '<rect class="s" x="5" y="2" width="14" height="20" rx="3.5"/><rect x="5" y="9" width="14" height="2"/><rect x="7.5" y="4.3" width="2.2" height="3.2" rx="1.1"/><rect x="7.5" y="12.8" width="2.2" height="5" rx="1.1"/>',
    freezer: '<circle class="s" cx="12" cy="12" r="5"/><rect x="10.8" y="2" width="2.4" height="20" rx="1.2"/><rect x="10.8" y="2" width="2.4" height="20" rx="1.2" transform="rotate(60 12 12)"/><rect x="10.8" y="2" width="2.4" height="20" rx="1.2" transform="rotate(-60 12 12)"/>',
    pantry: '<rect x="6" y="2.5" width="12" height="4" rx="1.6"/><path class="s" d="M7 7.5h10a2 2 0 0 1 2 2V19a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9.5a2 2 0 0 1 2-2z"/><rect x="8" y="11.5" width="8" height="6" rx="1.6"/>',
    spice: '<path d="M8.5 2.5h7c.8 0 1.5.7 1.5 1.5v4H7V4c0-.8.7-1.5 1.5-1.5z"/><path class="s" d="M7.8 9h8.4l1.3 3.2V20a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7.8z"/><rect x="9" y="13.5" width="6" height="4.5" rx="1.2"/>',
    fruitbowl: '<circle class="s" cx="8.8" cy="8.8" r="4"/><circle class="s" cx="15.6" cy="8.3" r="3.6"/><path d="M2.5 11.5h19c.6 0 1 .5 1 1.1A10.6 10.6 0 0 1 12 21.5 10.6 10.6 0 0 1 1.5 12.6c0-.6.4-1.1 1-1.1z"/>',
    cabinet: '<rect class="s" x="3" y="3" width="18" height="18" rx="3.5"/><rect x="11" y="3" width="2" height="18"/><rect x="7.4" y="9.5" width="2.2" height="5" rx="1.1"/><rect x="14.4" y="9.5" width="2.2" height="5" rx="1.1"/>',

    /* ---------- Kategorier ---------- */
    dairy: '<rect class="s" x="9" y="1.8" width="6" height="3.6" rx="1"/><path class="s" d="M6 9.5 9 5.2h6l3 4.3z"/><path d="M6 9.5h12V20a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/>',
    meat: '<path d="M14.5 2.5a7 7 0 0 1 5 11.9 7 7 0 0 1-6.6 1.9l-3.2 3.2a2.3 2.3 0 1 1-3.4 1.8 2.3 2.3 0 1 1 1.8-3.4l3.2-3.2A7 7 0 0 1 14.5 2.5z"/>',
    fish: '<path class="s" d="M18.5 12 22.5 7.5v9z"/><path class="s" d="M9 6.4 12.5 3h3.5l-2 3.8z"/><path d="M1.8 12C4.4 8 7.9 6 11.5 6c4 0 7 2.6 8.5 6-1.5 3.4-4.5 6-8.5 6-3.6 0-7.1-2-9.7-6z"/>',
    produce: '<path class="s" d="M20.5 3.5C11 3 4 8 4.5 16c0 1 .3 2 .8 2.7C13.5 19.5 20 13 20.5 3.5z"/><path d="M3.3 21.3a1.2 1.2 0 0 1-.5-1.7C7 13.5 11 10.3 15.6 8.3a1.2 1.2 0 1 1 1 2.2c-4.2 1.9-8 4.9-12 10.4-.3.5-.9.6-1.3.4z"/>',
    grains: '<rect x="11" y="9" width="2" height="13" rx="1"/><ellipse cx="12" cy="5" rx="2.2" ry="3.2"/><ellipse class="s" cx="8.6" cy="9.6" rx="2" ry="3" transform="rotate(-40 8.6 9.6)"/><ellipse class="s" cx="15.4" cy="9.6" rx="2" ry="3" transform="rotate(40 15.4 9.6)"/><ellipse cx="8.6" cy="14.6" rx="2" ry="3" transform="rotate(-40 8.6 14.6)"/><ellipse cx="15.4" cy="14.6" rx="2" ry="3" transform="rotate(40 15.4 14.6)"/>',
    chili: '<path class="s" d="M15.9 7c.2-2.1 1.4-3.7 3.4-4.4l.9 1.6c-1.4.5-2.2 1.6-2.3 3z"/><path d="M5 19.5c6.5.5 12-3.5 13.3-9.6.4-1.9-1.6-3.6-3.4-3C12.5 7.8 11.6 13 4.6 16.6c-1.3.7-1 2.8.4 2.9z"/>',
    bread: '<path class="s" d="M5 11h14v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M3 9.5A6.5 6.5 0 0 1 9.5 3h5A6.5 6.5 0 0 1 21 9.5c0 1.4-1.1 2.5-2.5 2.5h-13A2.5 2.5 0 0 1 3 9.5z"/>',
    bottle: '<rect x="9.5" y="1.8" width="5" height="3" rx="1"/><path class="s" d="M10 5h4v2.5l2.4 3c.4.5.6 1.1.6 1.8V20a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-7.7c0-.7.2-1.3.6-1.8L10 7.5z"/><rect x="7" y="13" width="10" height="5" rx="1"/>',
    other: '<circle class="s" cx="12" cy="12" r="10"/><circle cx="7.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="16.5" cy="12" r="1.8"/>',

    /* ---------- Vanliga varor ---------- */
    egg: '<path class="s" d="M16 4.5c2.8.3 5 4.5 5 8 0 3.4-2.4 5.9-5.4 6.3a8.6 8.6 0 0 0 .4-9.6 15 15 0 0 0-2.5-3.4c.7-.8 1.5-1.3 2.5-1.3z"/><path d="M9.5 3C13 3 16 8.5 16 13a6.5 6.5 0 0 1-13 0C3 8.5 6 3 9.5 3z"/>',
    milk: '<rect class="s" x="9" y="1.8" width="6" height="3.6" rx="1"/><path class="s" d="M6 9.5 9 5.2h6l3 4.3z"/><path d="M6 9.5h12V20a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/>',
    cheese: '<path class="s" d="M3 10 16 4l5 6z"/><path fill-rule="evenodd" d="M3 10h18v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 12.8a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zm7.5 2.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>',
    butter: '<rect class="s" x="3" y="5" width="18" height="4" rx="2"/><path d="M4.2 10.5h15.6l-1.1 8.7a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8z"/>',
    yogurt: '<rect class="s" x="4.5" y="2.5" width="15" height="3.5" rx="1.5"/><path d="M5.6 7.5h12.8l-1.3 12.7a2 2 0 0 1-2 1.8H8.9a2 2 0 0 1-2-1.8z"/>',
    apple: '<path class="s" d="M12 7c-.2-2 .8-4 3-4.5.3 2.2-.9 4-3 4.5z"/><path d="M12 7.5c1.5-1 3.5-1.6 5.3-.6 3.4 1.9 3.5 7.4 1 11.3-1.6 2.4-3.4 3.6-5 3-.8-.3-1.8-.3-2.6 0-1.6.6-3.4-.6-5-3-2.5-3.9-2.4-9.4 1-11.3 1.8-1 3.8-.4 5.3.6z"/>',
    banana: '<rect class="s" x="3" y="2" width="3" height="4" rx="1"/><path d="M4 5.5c.8 7.5 5.5 13 13.5 13.3 1.4 0 2.9-.3 4-1 .5-.3.3-1-.3-1-6.6-.6-11.5-5.5-13.3-11.8C7.5 3.5 4 3.4 4 5.5z"/>',
    carrot: '<path class="s" d="M15.6 8.4C15 5 16.2 2.6 18 2c.4 2-.2 4.4-1.8 6.4zm0 0c3.5-.5 5.9.7 6.5 2.5-2 .4-4.4-.2-6.4-1.8z"/><path d="M16.3 7.7a3.6 3.6 0 0 1 0 5.1L6 21.3a1.6 1.6 0 0 1-2.3-2.3L11.2 7.7a3.6 3.6 0 0 1 5.1 0z"/>',
    onion: '<path class="s" d="M11 1.8h2l-.3 4.2h-1.4z"/><path d="M12 5c4.5 3 8 5.6 8 9.5a6.5 6.5 0 0 1-6.5 6.5h-3A6.5 6.5 0 0 1 4 14.5C4 10.6 7.5 8 12 5z"/><rect class="s" x="9.5" y="21" width="5" height="1.8" rx=".9"/>',
    tomato: '<path class="s" d="M12 2.5l1.7 2.7 3.1-.5-1.9 2.6H9.1L7.2 4.7l3.1.5z"/><path d="M12 6.3c4.9 0 8.5 3.3 8.5 7.6S16.9 21.5 12 21.5s-8.5-3.3-8.5-7.6S7.1 6.3 12 6.3z"/>',
    sausage: '<circle class="s" cx="4" cy="17.5" r="2"/><circle class="s" cx="20" cy="6.5" r="2"/><rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-34 12 12)"/>',
    pasta: '<rect class="s" x="6.3" y="2" width="2" height="20" rx="1" transform="rotate(-10 7.3 12)"/><rect class="s" x="11" y="2" width="2" height="20" rx="1"/><rect class="s" x="15.7" y="2" width="2" height="20" rx="1" transform="rotate(10 16.7 12)"/><rect x="4.5" y="12" width="15" height="4.5" rx="2.25"/>',
    can: '<rect class="s" x="5" y="2.5" width="14" height="19" rx="3"/><rect x="5" y="8" width="14" height="8.5"/>',

    /* ---------- Måltider och receptfilter ---------- */
    breakfast: '<rect class="s" x="9" y="2" width="2" height="4" rx="1"/><rect class="s" x="12.5" y="2" width="2" height="4" rx="1"/><rect class="s" x="14" y="10" width="7.5" height="7" rx="3.5"/><path d="M3 8.5h14v6.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><rect x="2" y="20" width="16" height="2" rx="1"/>',
    lunch: '<rect class="s" x="12" y="1.5" width="2" height="11" rx="1" transform="rotate(25 13 7)"/><rect class="s" x="15.5" y="2.5" width="2" height="10" rx="1" transform="rotate(35 16.5 7.5)"/><path d="M2.5 11.5h19c.6 0 1 .5 1 1.1A10.6 10.6 0 0 1 12 21.5 10.6 10.6 0 0 1 1.5 12.6c0-.6.4-1.1 1-1.1z"/>',
    dinner: '<circle class="s" cx="14" cy="12" r="8.5"/><circle cx="14" cy="12" r="4.6"/><rect x="2" y="3" width="2.2" height="18" rx="1.1"/><rect x="1" y="3" width="4.2" height="6" rx="1.5"/>',
    snack: '<path class="s" d="M12 7c-.2-2 .8-4 3-4.5.3 2.2-.9 4-3 4.5z"/><path d="M12 7.5c1.5-1 3.5-1.6 5.3-.6 3.4 1.9 3.5 7.4 1 11.3-1.6 2.4-3.4 3.6-5 3-.8-.3-1.8-.3-2.6 0-1.6.6-3.4-.6-5-3-2.5-3.9-2.4-9.4 1-11.3 1.8-1 3.8-.4 5.3.6z"/>',
    evening: '<path class="s" d="M18 2.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/><path d="M19.5 14.8A8.5 8.5 0 0 1 9.2 4.5a8.5 8.5 0 1 0 10.3 10.3z"/>',
    lunchbox: '<rect class="s" x="8.5" y="2.5" width="7" height="4" rx="2"/><rect class="s" x="3" y="6" width="18" height="4" rx="2"/><rect x="3" y="11" width="18" height="10" rx="3"/>',
    healthy: '<path class="s" d="M20.5 3.5C11 3 4 8 4.5 16c0 1 .3 2 .8 2.7C13.5 19.5 20 13 20.5 3.5z"/><path d="M3.3 21.3a1.2 1.2 0 0 1-.5-1.7C7 13.5 11 10.3 15.6 8.3a1.2 1.2 0 1 1 1 2.2c-4.2 1.9-8 4.9-12 10.4-.3.5-.9.6-1.3.4z"/>',
    protein: '<path d="M14.5 2.5a7 7 0 0 1 5 11.9 7 7 0 0 1-6.6 1.9l-3.2 3.2a2.3 2.3 0 1 1-3.4 1.8 2.3 2.3 0 1 1 1.8-3.4l3.2-3.2A7 7 0 0 1 14.5 2.5z"/>',
    weekend: '<path class="s" d="M19 13.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/><path d="M10 2.5c.5 0 .9.3 1 .8l1 3.8a3 3 0 0 0 2.1 2.1l3.8 1a1 1 0 0 1 0 2l-3.8 1a3 3 0 0 0-2.1 2.1l-1 3.8a1 1 0 0 1-2 0l-1-3.8a3 3 0 0 0-2.1-2.1l-3.8-1a1 1 0 0 1 0-2l3.8-1A3 3 0 0 0 8 7.1l1-3.8c.1-.5.5-.8 1-.8z"/>',
    quick: '<circle class="s" cx="12" cy="13" r="8.5"/><rect x="9.5" y="1.5" width="5" height="2.4" rx="1.2"/><rect x="10.8" y="8" width="2.4" height="6.5" rx="1.2"/>'
  };

  /* Illustrationer: viewBox 200x160 (hero 400x180). Rena former, inga ansikten. */
  var L = {
    fridge: '<svg viewBox="0 0 200 160"><rect class="il-shade" x="58" y="18" width="112" height="170" rx="24"/><rect class="il-w" x="50" y="10" width="112" height="170" rx="24"/><rect class="il-shade" x="50" y="66" width="112" height="7"/><rect class="il-k" x="66" y="30" width="8" height="24" rx="4"/><rect class="il-k" x="66" y="88" width="8" height="40" rx="4"/><rect class="il-y" x="112" y="26" width="30" height="34" rx="4" transform="rotate(6 127 43)"/><rect class="il-shade" x="117" y="36" width="20" height="4" rx="2" transform="rotate(6 127 38)"/><rect class="il-shade" x="117" y="45" width="14" height="4" rx="2" transform="rotate(6 124 47)"/><circle class="il-r" cx="128" cy="25" r="6"/><circle class="il-o" cx="102" cy="96" r="9"/><rect class="il-b" x="122" y="104" width="18" height="18" rx="5"/><circle class="il-g" cx="140" cy="88" r="7"/></svg>',
    freezer: '<svg viewBox="0 0 200 160"><rect class="il-w" x="70" y="58" width="64" height="64" rx="16" transform="rotate(-12 102 90)"/><rect class="il-shade" x="80" y="68" width="22" height="8" rx="4" transform="rotate(-12 91 72)"/><rect class="il-w" x="120" y="92" width="56" height="56" rx="14" transform="rotate(10 148 120)"/><rect class="il-shade" x="130" y="102" width="18" height="7" rx="3.5" transform="rotate(10 139 105)"/><rect class="il-w" x="40" y="112" width="48" height="48" rx="12" transform="rotate(8 64 136)"/><g class="il-b" transform="translate(150 42)"><rect x="-3" y="-24" width="6" height="48" rx="3"/><rect x="-3" y="-24" width="6" height="48" rx="3" transform="rotate(60)"/><rect x="-3" y="-24" width="6" height="48" rx="3" transform="rotate(-60)"/></g><circle class="il-y" cx="58" cy="44" r="5"/><circle class="il-p" cx="182" cy="84" r="4"/></svg>',
    pantry: '<svg viewBox="0 0 200 160"><rect class="il-br" x="24" y="134" width="190" height="12" rx="6"/><rect class="il-o" x="40" y="58" width="44" height="12" rx="5"/><path class="il-w" d="M42 70h40v52a12 12 0 0 1-12 12H54a12 12 0 0 1-12-12z"/><path class="il-y" d="M42 92h40v30a12 12 0 0 1-12 12H54a12 12 0 0 1-12-12z"/><rect class="il-r" x="96" y="32" width="50" height="14" rx="6"/><path class="il-w" d="M98 46h46v76a12 12 0 0 1-12 12h-22a12 12 0 0 1-12-12z"/><path class="il-r" d="M98 80h46v42a12 12 0 0 1-12 12h-22a12 12 0 0 1-12-12z"/><rect class="il-w" x="108" y="94" width="26" height="18" rx="5"/><rect class="il-g" x="158" y="72" width="36" height="11" rx="5"/><path class="il-w" d="M160 83h32v39a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z"/><path class="il-g" d="M160 104h32v18a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z"/></svg>',
    spice: '<svg viewBox="0 0 200 160"><rect class="il-br" x="20" y="136" width="190" height="10" rx="5"/><rect class="il-k" x="46" y="60" width="34" height="16" rx="6"/><path class="il-r" d="M44 78h38l4 10v38a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10V88z"/><rect class="il-w" x="50" y="98" width="26" height="18" rx="5"/><rect class="il-k" x="98" y="38" width="34" height="16" rx="6"/><path class="il-y" d="M96 56h38l4 10v60a10 10 0 0 1-10 10h-26a10 10 0 0 1-10-10V66z"/><rect class="il-w" x="102" y="84" width="26" height="18" rx="5"/><rect class="il-k" x="150" y="74" width="30" height="14" rx="6"/><path class="il-g" d="M148 90h34l4 8v28a10 10 0 0 1-10 10h-22a10 10 0 0 1-10-10V98z"/><rect class="il-w" x="154" y="104" width="22" height="16" rx="5"/></svg>',
    fruit: '<svg viewBox="0 0 200 160"><path class="il-y" d="M60 66c10-26 36-38 64-32 4 1 4 6 0 7-24 5-42 18-52 34z"/><circle class="il-r" cx="88" cy="88" r="26"/><path class="il-g" d="M90 62c2-12 10-18 20-18-1 11-9 18-20 18z"/><circle class="il-o" cx="134" cy="92" r="24"/><circle class="il-g" cx="160" cy="78" r="14"/><path class="il-b" d="M30 100h160a4 4 0 0 1 4 4.5C188 140 148 160 110 160s-78-20-84-55.5a4 4 0 0 1 4-4.5z"/><rect class="il-shade" x="44" y="112" width="132" height="8" rx="4"/></svg>',
    recipe: '<svg viewBox="0 0 200 160"><rect class="il-w" x="78" y="10" width="12" height="34" rx="6" transform="rotate(-8 84 27)"/><rect class="il-w" x="104" y="2" width="12" height="40" rx="6" transform="rotate(6 110 22)"/><rect class="il-w" x="130" y="14" width="12" height="30" rx="6" transform="rotate(-4 136 29)"/><rect class="il-r" x="46" y="58" width="128" height="16" rx="8"/><rect class="il-r" x="98" y="48" width="24" height="14" rx="6"/><path class="il-o" d="M52 78h116v42a32 32 0 0 1-32 32H84a32 32 0 0 1-32-32z"/><rect class="il-o" x="26" y="86" width="30" height="14" rx="7"/><rect class="il-o" x="164" y="86" width="30" height="14" rx="7"/><rect class="il-shade" x="66" y="92" width="88" height="8" rx="4"/><path class="il-g" d="M172 46c-4-12 0-22 10-26 3 11-1 21-10 26z"/></svg>',
    receipt: '<svg viewBox="0 0 200 160"><path class="il-w" d="M66 12h80v140l-13-8-14 8-13-8-14 8-13-8-13 8z"/><rect class="il-l" x="80" y="34" width="52" height="8" rx="4"/><rect class="il-shade" x="80" y="54" width="40" height="7" rx="3.5"/><rect class="il-shade" x="80" y="70" width="48" height="7" rx="3.5"/><rect class="il-shade" x="80" y="86" width="34" height="7" rx="3.5"/><rect class="il-o" x="80" y="106" width="52" height="10" rx="5"/><path class="il-k" d="M40 30v-8a12 12 0 0 1 12-12h8v8h-8a4 4 0 0 0-4 4v8zM172 30v-8a12 12 0 0 0-12-12h-8v8h8a4 4 0 0 1 4 4v8zM40 122v8a12 12 0 0 0 12 12h8v-8h-8a4 4 0 0 1-4-4v-8zM172 122v8a12 12 0 0 1-12 12h-8v-8h8a4 4 0 0 0 4-4v-8z"/><path class="il-y" d="M176 52l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></svg>',
    store: '<svg viewBox="0 0 200 160"><rect class="il-y" x="58" y="10" width="20" height="90" rx="10" transform="rotate(-14 68 55)"/><rect class="il-shade" x="62" y="24" width="12" height="5" rx="2.5" transform="rotate(-14 68 26)"/><rect class="il-shade" x="64" y="40" width="12" height="5" rx="2.5" transform="rotate(-14 70 42)"/><path class="il-g" d="M126 12c-10 18-10 40-2 60h10c-4-20-2-40 4-58z"/><path class="il-g" d="M140 22c-2 18 0 36 6 50h-8c-6-16-6-34 2-50z"/><rect class="il-b" x="92" y="30" width="30" height="50" rx="5"/><path class="il-w" d="M92 30l6-10h18l6 10z"/><rect class="il-w" x="98" y="46" width="18" height="14" rx="3"/><path class="il-br" d="M44 66h112l-8 82a12 12 0 0 1-12 11H64a12 12 0 0 1-12-11z"/><rect class="il-shade" x="54" y="66" width="92" height="10" rx="5"/></svg>',
    "empty-list": '<svg viewBox="0 0 200 160"><rect class="il-br" x="54" y="18" width="92" height="132" rx="16"/><rect class="il-w" x="64" y="32" width="72" height="108" rx="10"/><rect class="il-k" x="82" y="10" width="36" height="16" rx="6"/><circle class="il-g" cx="80" cy="60" r="7"/><rect class="il-shade" x="94" y="56" width="32" height="8" rx="4"/><circle class="il-g" cx="80" cy="86" r="7"/><rect class="il-shade" x="94" y="82" width="26" height="8" rx="4"/><circle class="il-shade" cx="80" cy="112" r="7"/><rect class="il-shade" x="94" y="108" width="30" height="8" rx="4"/><path class="il-y" d="M164 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle class="il-p" cx="36" cy="100" r="6"/></svg>',
    "empty-pantry": '<svg viewBox="0 0 200 160"><path class="il-br" d="M40 70h120v70a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10z"/><path class="il-y" d="M40 70l-18-22h70l8 22z"/><path class="il-y" d="M160 70l18-22h-70l-8 22z"/><rect class="il-shade" x="40" y="70" width="120" height="12"/><rect class="il-w" x="80" y="100" width="40" height="18" rx="5"/><path class="il-g" d="M100 66c-4-16 2-30 16-36 2 15-4 29-16 36z"/><path class="il-g" d="M98 66c-12-8-16-20-12-32 11 6 15 19 12 32z"/><circle class="il-p" cx="170" cy="30" r="6"/></svg>',
    hero: '<svg viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice"><circle class="il-y-soft" cx="330" cy="78" r="86"/><circle class="il-y" cx="330" cy="78" r="58"/><path class="il-o" d="M0 162c90-22 180-26 260-16 50 6 100 2 140-8v62H0z"/><path class="il-r" d="M0 184c110-16 230-14 400-4v20H0z"/><rect class="il-br" x="210" y="134" width="182" height="8" rx="4"/><rect class="il-w" x="226" y="94" width="26" height="40" rx="8"/><rect class="il-g" x="228" y="86" width="22" height="10" rx="4"/><rect class="il-w" x="262" y="78" width="32" height="56" rx="9"/><rect class="il-b" x="264" y="70" width="28" height="11" rx="4"/><rect class="il-b" x="262" y="104" width="32" height="20"/><rect class="il-w" x="304" y="104" width="24" height="30" rx="7"/><rect class="il-r" x="306" y="96" width="20" height="10" rx="4"/><path class="il-g" d="M357 120c-14 0-20-10-18-24 10 2 16 10 18 24zm0 0c2-16 10-26 24-26-1 15-10 24-24 26z"/><rect class="il-w" x="346" y="120" width="22" height="14" rx="4"/></svg>'
  };

  var NS = "http://www.w3.org/2000/svg";

  /* Ger SVG-koden för en ikon (sträng). */
  function iconSvg(name) {
    var body = I[name] || I.other;
    return '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">' + body + "</svg>";
  }

  /* Väljer ikon för en vara: först varunamnet, sedan kategorin. */
  var WORDS = [
    [/ägg/i, "egg"], [/mjölk|grädde|fil\b/i, "milk"], [/ost/i, "cheese"], [/smör|bregott/i, "butter"],
    [/yoghurt|kvarg|kesella/i, "yogurt"], [/äpple|päron/i, "apple"], [/banan/i, "banana"], [/morot|morötter/i, "carrot"],
    [/lök/i, "onion"], [/tomat|krossade/i, "can"], [/kyckling|kött|färs|fläsk/i, "meat"], [/korv/i, "sausage"],
    [/pasta|spaghetti|nudlar|makaroner/i, "pasta"], [/lax|fisk|torsk|räkor/i, "fish"], [/bröd|knäcke|tortilla/i, "bread"],
    [/ris|havre|mjöl|gryn/i, "grains"], [/burk|bönor|kikärt/i, "can"], [/juice|läsk|öl|vin|vatten|kaffe/i, "bottle"],
    [/chili|krydd|salt|peppar|sås/i, "chili"], [/sallad|spenat|gurka|broccoli|paprika/i, "produce"]
  ];
  var CAT = { dairy: "dairy", meat: "meat", fish: "fish", produce: "produce", dry: "grains", spice: "chili", frozen: "freezer", bread: "bread", drink: "bottle", other: "other" };
  function iconFor(name, category) {
    for (var i = 0; i < WORDS.length; i++) if (WORDS[i][0].test(name || "")) return WORDS[i][1];
    return CAT[category] || "other";
  }

  /* Byter ut <i data-icon> och <span data-ill> mot SVG inom root. */
  function mount(root) {
    root = root || document;
    root.querySelectorAll("[data-icon]").forEach(function (el) {
      if (el.firstChild) return;
      el.innerHTML = iconSvg(el.getAttribute("data-icon"));
    });
    root.querySelectorAll("[data-ill]").forEach(function (el) {
      if (el.firstChild) return;
      el.innerHTML = L[el.getAttribute("data-ill")] || "";
      var svg = el.querySelector("svg");
      if (svg) svg.setAttribute("aria-hidden", "true");
    });
  }

  window.Skafferi = { icons: I, illustrations: L, iconSvg: iconSvg, iconFor: iconFor, mount: mount };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { mount(); });
  else mount();
  /* Fångar element som läggs till senare (t.ex. av en förhandsvisnings skript). */
  if (window.MutationObserver) new MutationObserver(function () { mount(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
