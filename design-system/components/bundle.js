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
    settings: '<g><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(0 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(45 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(90 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(135 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(180 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(225 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(270 12 12)"/><rect x="10.6" y="1.6" width="2.8" height="4.4" rx="1.1" transform="rotate(315 12 12)"/></g><path fill-rule="evenodd" d="M12 4.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 0 1 0-14.8zm0 4.4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>',
    edit: '<rect class="s" x="2.5" y="20" width="19" height="2" rx="1"/><path d="M15.6 3.4a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L9.4 19.6 4 20l.4-5.4z"/>',
    filter: '<path d="M3.5 4h17c.8 0 1.3 1 .8 1.6L14.5 13v6.3c0 .4-.2.7-.6.9l-3 1.4c-.7.3-1.4-.2-1.4-.9V13L2.7 5.6C2.2 5 2.7 4 3.5 4z"/>',
    info: '<circle class="s" cx="12" cy="12" r="9.5"/><circle cx="12" cy="7.5" r="1.5"/><rect x="10.8" y="10.5" width="2.4" height="7" rx="1.2"/>',
    help: '<circle class="s" cx="12" cy="12" r="9.5"/><path d="M12 6c2.4 0 4.2 1.6 4.2 3.7 0 1.6-1 2.6-2.2 3.3-.8.5-1 .8-1 1.5v.5h-2.4v-.7c0-1.5.7-2.3 1.9-3 .9-.5 1.3-1 1.3-1.6 0-.9-.8-1.5-1.8-1.5-1.1 0-1.8.6-2 1.6l-2.4-.4C8 7.4 9.7 6 12 6z"/><circle cx="12" cy="17.6" r="1.4"/>',
    heart: '<path d="M12 20.5c-.3 0-.6-.1-.8-.3C6.4 16.3 3 13.3 3 9.2 3 6.3 5.2 4 8 4c1.6 0 3 .8 4 2 1-1.2 2.4-2 4-2 2.8 0 5 2.3 5 5.2 0 4.1-3.4 7.1-8.2 11-.2.2-.5.3-.8.3z"/>',
    bell: '<path class="s" d="M9 19h6a3 3 0 0 1-6 0z"/><path d="M12 2.5c3.6 0 6.5 2.9 6.5 6.5v4l1.7 3c.4.7-.1 1.5-.9 1.5H4.7c-.8 0-1.3-.8-.9-1.5l1.7-3V9c0-3.6 2.9-6.5 6.5-6.5z"/>',
    camera: '<path class="s" d="M8.5 4h7l1.5 2.5h2.5A2.5 2.5 0 0 1 22 9v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18V9a2.5 2.5 0 0 1 2.5-2.5H7z"/><circle cx="12" cy="13" r="4.2"/>',
    user: '<path class="s" d="M3.5 20a8.5 8.5 0 0 1 17 0c0 .8-.7 1.5-1.5 1.5H5c-.8 0-1.5-.7-1.5-1.5z"/><circle cx="12" cy="7.5" r="4.5"/>',
    sort: '<rect x="3" y="5" width="18" height="2.6" rx="1.3"/><rect x="3" y="10.7" width="12" height="2.6" rx="1.3"/><rect x="3" y="16.4" width="6.5" height="2.6" rx="1.3"/>',
    undo: '<path d="M9 4.5c.5.5.5 1.2 0 1.7L7.2 8H14a6.5 6.5 0 0 1 0 13h-3a1.2 1.2 0 1 1 0-2.4h3a4.1 4.1 0 0 0 0-8.2H7.2L9 12.2a1.2 1.2 0 1 1-1.7 1.7l-3.8-3.8c-.5-.5-.5-1.2 0-1.7l3.8-3.9c.5-.5 1.2-.5 1.7 0z"/>',
    list: '<circle cx="4.5" cy="6" r="1.8"/><circle cx="4.5" cy="12" r="1.8"/><circle cx="4.5" cy="18" r="1.8"/><rect class="s" x="8.5" y="4.8" width="13" height="2.4" rx="1.2"/><rect class="s" x="8.5" y="10.8" width="13" height="2.4" rx="1.2"/><rect class="s" x="8.5" y="16.8" width="13" height="2.4" rx="1.2"/>',
    sun: '<circle cx="12" cy="12" r="4.8"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(0 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(45 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(90 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(135 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(180 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(225 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(270 12 12)"/><rect class="s" x="10.9" y="1.5" width="2.2" height="3.6" rx="1.1" transform="rotate(315 12 12)"/>',
    moon: '<path class="s" d="M18 2.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/><path d="M19.5 14.8A8.5 8.5 0 0 1 9.2 4.5a8.5 8.5 0 1 0 10.3 10.3z"/>',

    /* ---------- Platser ---------- */
    fridge: '<rect class="s" x="5" y="2" width="14" height="20" rx="3.5"/><rect x="5" y="8.6" width="14" height="1.8"/><rect x="7.4" y="4.3" width="2.2" height="2.8" rx="1.1"/><rect x="7.4" y="12" width="2.2" height="5.5" rx="1.1"/><rect x="6.5" y="21" width="2.5" height="1.5" rx=".7"/><rect x="15" y="21" width="2.5" height="1.5" rx=".7"/>',
    freezer: '<rect class="s" x="4" y="2" width="16" height="20" rx="3.5"/><g transform="translate(12 7.2)"><rect x="-.9" y="-3.6" width="1.8" height="7.2" rx=".9"/><rect x="-.9" y="-3.6" width="1.8" height="7.2" rx=".9" transform="rotate(60)"/><rect x="-.9" y="-3.6" width="1.8" height="7.2" rx=".9" transform="rotate(-60)"/></g><rect x="4" y="12.3" width="16" height="1.8"/><rect x="4" y="16.9" width="16" height="1.8"/><rect x="10" y="14.6" width="4" height="1.6" rx=".8"/><rect x="10" y="19.3" width="4" height="1.6" rx=".8"/>',
    pantry: '<rect class="s" x="3" y="2.5" width="18" height="18.5" rx="3"/><rect x="3" y="9.6" width="18" height="1.8"/><rect x="3" y="15.6" width="18" height="1.8"/><rect x="5.8" y="5" width="3.4" height="4.6" rx="1"/><rect x="10.5" y="6" width="3" height="3.6" rx="1"/><rect x="14.8" y="4.4" width="3.4" height="5.2" rx="1"/><rect x="5.8" y="12" width="4.4" height="3.6" rx="1"/><rect x="12" y="12.6" width="6" height="3" rx="1"/><rect x="5" y="21" width="2.6" height="1.6" rx=".8"/><rect x="16.4" y="21" width="2.6" height="1.6" rx=".8"/>',
    spice: '<rect class="s" x="2.5" y="3" width="19" height="16" rx="2.5"/><rect x="2" y="18.2" width="20" height="2.6" rx="1.3"/><rect x="5" y="7" width="4" height="2.4" rx="1"/><rect x="5" y="10" width="4" height="8.2" rx="1.2"/><rect x="10" y="5.5" width="4" height="2.4" rx="1"/><rect x="10" y="8.5" width="4" height="9.7" rx="1.2"/><rect x="15" y="8" width="4" height="2.4" rx="1"/><rect x="15" y="11" width="4" height="7.2" rx="1.2"/>',
    fruitbowl: '<path class="s" d="M5.2 10.5C6 6 9.3 3.5 13 3.8c.5 0 .6.7.1.8C10.4 5.4 8.7 7.6 8 10.5z"/><circle class="s" cx="12.2" cy="8.4" r="3.3"/><circle class="s" cx="17.3" cy="8.9" r="2.8"/><path d="M2.5 11.5h19c.6 0 1 .5 1 1.1A10.6 10.6 0 0 1 12 21.5 10.6 10.6 0 0 1 1.5 12.6c0-.6.4-1.1 1-1.1z"/>',
    cabinet: '<rect class="s" x="3" y="3" width="18" height="18" rx="3.5"/><rect x="11" y="3" width="2" height="18"/><rect x="7.4" y="9.5" width="2.2" height="5" rx="1.1"/><rect x="14.4" y="9.5" width="2.2" height="5" rx="1.1"/>',
    snowflake: '<circle class="s" cx="12" cy="12" r="5"/><rect x="10.8" y="2" width="2.4" height="20" rx="1.2"/><rect x="10.8" y="2" width="2.4" height="20" rx="1.2" transform="rotate(60 12 12)"/><rect x="10.8" y="2" width="2.4" height="20" rx="1.2" transform="rotate(-60 12 12)"/>',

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
    potato: '<path d="M7 5c3-2.5 8-2.2 11 .8 3 3 3.2 8.5.5 11.7-2.8 3.4-8.5 4.6-12.2 2C2.6 17 2.2 11.5 4 8.5 4.8 7 5.7 6 7 5z"/>',
    garlic: '<path class="s" d="M11 2h2l.4 4.6h-2.8z"/><path d="M12 6c4 1.5 7 4.8 7 8.6a6.4 6.4 0 0 1-6.4 6.4h-1.2A6.4 6.4 0 0 1 5 14.6C5 10.8 8 7.5 12 6z"/>',
    lemon: '<path class="s" d="M15 3.5c1.8-1.2 4-1 5.5.2-1 1.6-3 2.4-5 2z"/><path d="M4 12.5c0-4.4 3.6-7.5 8-7.5 2.4 0 4.6.9 6.1 2.4l1.6-.6-.5 1.7c.5 1.2.8 2.5.8 4 0 4.4-3.6 7.5-8 7.5-2.4 0-4.6-.9-6.1-2.4l-1.6.6.5-1.7c-.5-1.2-.8-2.5-.8-4z"/>',
    avocado: '<path class="s" d="M12 2.5c3 0 5 4 6.3 8 1.6 5-1.5 11-6.3 11s-7.9-6-6.3-11C7 6.5 9 2.5 12 2.5z"/><circle cx="12" cy="14.5" r="3.6"/>',
    cucumber: '<rect x="2" y="8.8" width="20" height="6.4" rx="3.2" transform="rotate(-35 12 12)"/><rect class="s" x="19.2" y="2.3" width="2.4" height="3" rx="1" transform="rotate(-35 20.4 3.8)"/>',
    bellpepper: '<path class="s" d="M11 2h2.2v4H11z"/><path d="M7.5 6.5c1.5-.8 3-.6 4.5.3 1.5-.9 3-1.1 4.5-.3 2.9 1.6 3.4 5.6 2.6 9-.8 3.5-3 5.8-5.4 5.3-.6-.1-1.1-.3-1.7-.3s-1.1.2-1.7.3c-2.4.5-4.6-1.8-5.4-5.3-.8-3.4-.3-7.4 2.6-9z"/>',
    broccoli: '<path class="s" d="M9.5 12h5l1.2 9.5H8.3z"/><circle cx="7.5" cy="9.5" r="4"/><circle cx="16.5" cy="9.5" r="4"/><circle cx="12" cy="6.5" r="4.3"/><circle cx="12" cy="11" r="3.4"/>',
    mushroom: '<path class="s" d="M8.5 13.5h7l-.8 6.5a2 2 0 0 1-2 1.8h-1.4a2 2 0 0 1-2-1.8z"/><path d="M2.5 12a9.5 8 0 0 1 19 0c0 .8-.7 1.5-1.5 1.5H4c-.8 0-1.5-.7-1.5-1.5z"/>',
    berries: '<rect class="s" x="11" y="1.5" width="2" height="4" rx="1"/><circle class="s" cx="12" cy="8.5" r="4.5"/><circle cx="7.5" cy="15.2" r="4.5"/><circle cx="16.5" cy="15.2" r="4.5"/>',
    rice: '<path class="s" d="M4.5 11.5a7.5 6.5 0 0 1 15 0z"/><path d="M2.5 11.5h19c.6 0 1 .5 1 1.1A10.6 10.6 0 0 1 12 21.5 10.6 10.6 0 0 1 1.5 12.6c0-.6.4-1.1 1-1.1z"/>',
    flour: '<path class="s" d="M7 2.5h10l-1 4H8z"/><path d="M8 6.5h8c1.7 2 3 4.8 3 8v4.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-4.5c0-3.2 1.3-6 3-8z"/>',
    oil: '<rect class="s" x="10" y="1.8" width="4" height="3" rx="1"/><path d="M10 5h4v3l1.6 2c.3.4.4.8.4 1.3V20a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-8.7c0-.5.1-.9.4-1.3L10 8z"/>',
    juice: '<rect class="s" x="13.4" y="1" width="2" height="6.5" rx="1" transform="rotate(20 14.4 4.2)"/><path class="s" d="M6 7l2-3h8l2 3z"/><path d="M6 7h12v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/>',
    coffee: '<rect class="s" x="9" y="2" width="2" height="4" rx="1"/><rect class="s" x="12.5" y="2" width="2" height="4" rx="1"/><rect class="s" x="14" y="10" width="7.5" height="7" rx="3.5"/><path d="M3 8.5h14v6.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><rect x="2" y="20" width="16" height="2" rx="1"/>',
    chocolate: '<rect class="s" x="5" y="2.5" width="14" height="10.5" rx="2.5"/><rect x="6.8" y="4.3" width="4.6" height="3.4" rx="1"/><rect x="12.6" y="4.3" width="4.6" height="3.4" rx="1"/><path d="M5 12.5h14v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/>',
    cereal: '<rect class="s" x="4.5" y="2.5" width="15" height="19" rx="2"/><rect x="4.5" y="2.5" width="15" height="5" rx="2"/><circle cx="12" cy="14.5" r="4"/>',
    honey: '<rect x="6.5" y="3" width="11" height="3.5" rx="1.5"/><path class="s" d="M7 7h10c1.7 1.5 2.5 3.6 2.5 6v5.5A2.5 2.5 0 0 1 17 21H7a2.5 2.5 0 0 1-2.5-2.5V13c0-2.4.8-4.5 2.5-6z"/><path d="M7.5 7h9v3.5a1.5 1.5 0 0 1-3 0 1.5 1.5 0 0 1-3 0 1.5 1.5 0 0 1-3 0z"/>',
    icecream: '<path class="s" d="M7 11h10l-4.2 10.2c-.3.7-1.3.7-1.6 0z"/><path d="M12 3a4.6 4.6 0 0 1 4.6 4.4A3 3 0 0 1 17 13H7a3 3 0 0 1 .4-5.6A4.6 4.6 0 0 1 12 3z"/>',
    pizza: '<path class="s" d="M2.8 5.2c6-4 12.4-4 18.4 0l-1 1.9C14.9 3.7 9.1 3.7 3.8 7.1z"/><path d="M3.8 7.1C9.1 3.7 14.9 3.7 20.2 7.1L12 21.5z"/>',
    peas: '<path class="s" d="M5 3h14l-1 3 1 3v10.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9l1-3z"/><circle cx="9" cy="14" r="2.2"/><circle cx="13.2" cy="12" r="2.2"/><circle cx="14.6" cy="16.6" r="2.2"/>',
    mince: '<rect class="s" x="2.5" y="12" width="19" height="7.5" rx="2.5"/><path d="M5 13c0-3 3-5.5 7-5.5s7 2.5 7 5.5z"/>',
    coldcuts: '<circle class="s" cx="9" cy="12" r="6.5"/><circle cx="15" cy="12" r="6.5"/>',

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
    fridge: '<svg viewBox="0 0 200 160"><rect class="il-shade" x="70" y="14" width="110" height="170" rx="22"/><path class="il-w" d="M62 12 24 28v146l38 6z"/><path class="il-shade" d="M62 12 24 28v146l38 6z"/><path class="il-ice" d="M32 52l24-8v18l-24 8z"/><rect class="il-o" x="36" y="38" width="8" height="20" rx="3"/><rect class="il-g" x="46" y="34" width="7" height="22" rx="3"/><path class="il-ice" d="M32 104l24-6v18l-24 6z"/><rect class="il-y" x="38" y="92" width="12" height="16" rx="3"/><rect class="il-w" x="62" y="8" width="110" height="172" rx="22"/><rect class="il-ice" x="74" y="20" width="86" height="170" rx="12"/><rect class="il-w" x="74" y="64" width="86" height="6"/><rect class="il-w" x="74" y="112" width="86" height="6"/><path class="il-b" d="M82 34l4-8h12l4 8z"/><rect class="il-b" x="82" y="34" width="20" height="30" rx="3"/><rect class="il-w" x="85" y="42" width="14" height="9" rx="2"/><path class="il-y" d="M108 64V48l28-9v25z"/><rect class="il-k" x="140" y="36" width="14" height="6" rx="2"/><rect class="il-r" x="140" y="41" width="14" height="23" rx="4"/><rect class="il-y" x="80" y="100" width="40" height="12" rx="4"/><ellipse class="il-w" cx="88" cy="96" rx="6" ry="8"/><ellipse class="il-w" cx="100" cy="95" rx="6" ry="8"/><ellipse class="il-w" cx="112" cy="96" rx="6" ry="8"/><circle class="il-r" cx="140" cy="99" r="13"/><path class="il-g" d="M140 86c3-4 8-5 12-3-3 4-8 5-12 3z"/><rect class="il-g" x="80" y="126" width="46" height="16" rx="8"/><rect class="il-o" x="130" y="128" width="26" height="12" rx="6"/><circle class="il-w" cx="178" cy="40" r="3"/><circle class="il-w" cx="186" cy="58" r="2"/></svg>',
    freezer: '<svg viewBox="0 0 200 160"><rect class="il-shade" x="58" y="14" width="110" height="174" rx="20"/><rect class="il-w" x="50" y="6" width="110" height="176" rx="20"/><rect class="il-ice" x="62" y="20" width="86" height="36" rx="9"/><rect class="il-k" x="89" y="44" width="32" height="5" rx="2.5"/><rect class="il-p" x="70" y="54" width="34" height="22" rx="5"/><rect class="il-w" x="70" y="54" width="34" height="7" rx="3"/><path class="il-g" d="M108 76V58l6-4h14l6 4v18z"/><circle class="il-w" cx="117" cy="66" r="3"/><circle class="il-w" cx="125" cy="70" r="3"/><rect class="il-o" x="136" y="50" width="16" height="26" rx="3"/><rect class="il-ice" x="54" y="72" width="102" height="42" rx="10"/><rect class="il-k" x="89" y="102" width="32" height="5" rx="2.5"/><rect class="il-ice" x="62" y="122" width="86" height="40" rx="9"/><rect class="il-k" x="89" y="150" width="32" height="5" rx="2.5"/><g class="il-b" transform="translate(172 30)"><rect x="-3" y="-20" width="6" height="40" rx="3"/><rect x="-3" y="-20" width="6" height="40" rx="3" transform="rotate(60)"/><rect x="-3" y="-20" width="6" height="40" rx="3" transform="rotate(-60)"/></g><g class="il-b" transform="translate(36 120)"><rect x="-2" y="-12" width="4" height="24" rx="2"/><rect x="-2" y="-12" width="4" height="24" rx="2" transform="rotate(60)"/><rect x="-2" y="-12" width="4" height="24" rx="2" transform="rotate(-60)"/></g><circle class="il-w" cx="186" cy="70" r="3"/><circle class="il-ice" cx="30" cy="70" r="4"/></svg>',
    pantry: '<svg viewBox="0 0 200 160"><path class="il-br" d="M44 10 16 22v148l28 8z"/><path class="il-shade" d="M44 10 16 22v148l28 8z"/><circle class="il-y" cx="38" cy="96" r="4"/><rect class="il-br" x="44" y="6" width="128" height="178" rx="14"/><rect class="il-y-soft" x="54" y="16" width="108" height="168" rx="8"/><rect class="il-br" x="54" y="64" width="108" height="7"/><rect class="il-br" x="54" y="118" width="108" height="7"/><rect class="il-o" x="62" y="28" width="26" height="9" rx="3"/><rect class="il-w" x="64" y="36" width="22" height="28" rx="6"/><rect class="il-y" x="64" y="48" width="22" height="16" rx="6"/><rect class="il-b" x="94" y="26" width="22" height="38" rx="4"/><rect class="il-w" x="98" y="36" width="14" height="14" rx="3"/><path class="il-w" d="M124 64V38l4-10h20l4 10v26z"/><rect class="il-r" x="130" y="44" width="16" height="9" rx="2"/><rect class="il-r" x="62" y="88" width="20" height="30" rx="3"/><rect class="il-w" x="62" y="96" width="20" height="11"/><rect class="il-g" x="86" y="92" width="20" height="26" rx="3"/><rect class="il-w" x="86" y="99" width="20" height="9"/><rect class="il-k" x="112" y="78" width="26" height="8" rx="3"/><rect class="il-w" x="112" y="85" width="26" height="33" rx="6"/><rect class="il-y-soft" x="112" y="98" width="26" height="20" rx="6"/><rect class="il-o" x="142" y="80" width="16" height="38" rx="2"/><path class="il-b" d="M62 142h64a32 18 0 0 1-64 0z"/><circle class="il-y" cx="78" cy="138" r="9"/><circle class="il-y" cx="96" cy="136" r="10"/><circle class="il-y" cx="112" cy="139" r="8"/><path class="il-br" d="M172 10l26 12v148l-26 8z"/><path class="il-shade" d="M172 10l26 12v148l-26 8z"/></svg>',
    spice: '<svg viewBox="0 0 200 160"><rect class="il-br" x="20" y="18" width="10" height="128" rx="5"/><rect class="il-br" x="186" y="18" width="10" height="128" rx="5"/><rect class="il-shade" x="20" y="56" width="176" height="4" rx="2"/><rect class="il-shade" x="20" y="114" width="176" height="4" rx="2"/><rect class="il-k" x="38" y="22" width="24" height="8" rx="3"/><rect class="il-w" x="38" y="29" width="24" height="41" rx="6"/><rect class="il-r" x="38" y="44" width="24" height="26" rx="6"/><rect class="il-w" x="42" y="48" width="16" height="8" rx="2"/><rect class="il-k" x="68" y="22" width="24" height="8" rx="3"/><rect class="il-w" x="68" y="29" width="24" height="41" rx="6"/><rect class="il-y" x="68" y="44" width="24" height="26" rx="6"/><rect class="il-w" x="72" y="48" width="16" height="8" rx="2"/><rect class="il-k" x="98" y="22" width="24" height="8" rx="3"/><rect class="il-w" x="98" y="29" width="24" height="41" rx="6"/><rect class="il-g" x="98" y="44" width="24" height="26" rx="6"/><rect class="il-w" x="102" y="48" width="16" height="8" rx="2"/><rect class="il-k" x="128" y="22" width="24" height="8" rx="3"/><rect class="il-w" x="128" y="29" width="24" height="41" rx="6"/><rect class="il-br" x="128" y="44" width="24" height="26" rx="6"/><rect class="il-w" x="132" y="48" width="16" height="8" rx="2"/><rect class="il-k" x="158" y="22" width="24" height="8" rx="3"/><rect class="il-w" x="158" y="29" width="24" height="41" rx="6"/><rect class="il-o" x="158" y="44" width="24" height="26" rx="6"/><rect class="il-w" x="162" y="48" width="16" height="8" rx="2"/><rect class="il-br" x="20" y="70" width="176" height="9" rx="4.5"/><rect class="il-k" x="38" y="86" width="24" height="8" rx="3"/><rect class="il-w" x="38" y="93" width="24" height="39" rx="6"/><rect class="il-o" x="38" y="108" width="24" height="24" rx="6"/><rect class="il-k" x="68" y="86" width="24" height="8" rx="3"/><rect class="il-w" x="68" y="93" width="24" height="39" rx="6"/><rect class="il-l" x="68" y="108" width="24" height="24" rx="6"/><rect class="il-k" x="98" y="86" width="24" height="8" rx="3"/><rect class="il-w" x="98" y="93" width="24" height="39" rx="6"/><rect class="il-r" x="98" y="108" width="24" height="24" rx="6"/><rect class="il-k" x="134" y="80" width="18" height="14" rx="6"/><path class="il-k" d="M130 94h26l-3 38h-20z"/><rect class="il-br" x="138" y="72" width="10" height="10" rx="3"/><path class="il-g" d="M164 132c-10-2-14-12-10-24 9 4 13 14 10 24zm0 0c2-12 10-20 22-20-1 12-10 20-22 20z"/><rect class="il-br" x="20" y="132" width="176" height="9" rx="4.5"/></svg>',
    fruit: '<svg viewBox="0 0 200 160"><path class="il-y" d="M44 88c4-34 34-56 70-54 5 0 6 7 1 8-28 6-48 22-58 48z"/><rect class="il-br" x="108" y="30" width="10" height="8" rx="3" transform="rotate(10 113 34)"/><circle class="il-l" cx="150" cy="62" r="10"/><circle class="il-l" cx="166" cy="70" r="10"/><circle class="il-l" cx="156" cy="80" r="10"/><circle class="il-l" cx="172" cy="88" r="9"/><rect class="il-g" x="156" y="46" width="4" height="12" rx="2"/><path class="il-g" d="M100 40c-8 0-12 10-12 22 0 8-6 14-6 24 0 10 8 16 18 16s18-6 18-16c0-10-6-16-6-24 0-12-4-22-12-22z"/><circle class="il-r" cx="72" cy="84" r="24"/><rect class="il-br" x="70" y="54" width="4" height="10" rx="2"/><path class="il-g" d="M74 60c4-8 12-10 18-6-5 7-12 8-18 6z"/><circle class="il-o" cx="130" cy="88" r="24"/><circle class="il-shade" cx="122" cy="80" r="3"/><circle class="il-shade" cx="136" cy="94" r="3"/><path class="il-b" d="M24 98h152c2.4 0 4.3 2.1 4 4.5C174 138 140 158 100 158S26 138 20 102.5c-.3-2.4 1.6-4.5 4-4.5z"/><rect class="il-w" x="40" y="112" width="120" height="8" rx="4" opacity=".5"/></svg>',
    recipe: '<svg viewBox="0 0 200 160"><rect class="il-w" x="78" y="10" width="12" height="34" rx="6" transform="rotate(-8 84 27)"/><rect class="il-w" x="104" y="2" width="12" height="40" rx="6" transform="rotate(6 110 22)"/><rect class="il-w" x="130" y="14" width="12" height="30" rx="6" transform="rotate(-4 136 29)"/><rect class="il-r" x="46" y="58" width="128" height="16" rx="8"/><rect class="il-r" x="98" y="48" width="24" height="14" rx="6"/><path class="il-o" d="M52 78h116v42a32 32 0 0 1-32 32H84a32 32 0 0 1-32-32z"/><rect class="il-o" x="26" y="86" width="30" height="14" rx="7"/><rect class="il-o" x="164" y="86" width="30" height="14" rx="7"/><rect class="il-shade" x="66" y="92" width="88" height="8" rx="4"/><path class="il-g" d="M172 46c-4-12 0-22 10-26 3 11-1 21-10 26z"/></svg>',
    receipt: '<svg viewBox="0 0 200 160"><path class="il-w" d="M66 12h80v140l-13-8-14 8-13-8-14 8-13-8-13 8z"/><rect class="il-l" x="80" y="34" width="52" height="8" rx="4"/><rect class="il-shade" x="80" y="54" width="40" height="7" rx="3.5"/><rect class="il-shade" x="80" y="70" width="48" height="7" rx="3.5"/><rect class="il-shade" x="80" y="86" width="34" height="7" rx="3.5"/><rect class="il-o" x="80" y="106" width="52" height="10" rx="5"/><path class="il-k" d="M40 30v-8a12 12 0 0 1 12-12h8v8h-8a4 4 0 0 0-4 4v8zM172 30v-8a12 12 0 0 0-12-12h-8v8h8a4 4 0 0 1 4 4v8zM40 122v8a12 12 0 0 0 12 12h8v-8h-8a4 4 0 0 1-4-4v-8zM172 122v8a12 12 0 0 1-12 12h-8v-8h8a4 4 0 0 0 4-4v-8z"/><path class="il-y" d="M176 52l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></svg>',
    store: '<svg viewBox="0 0 200 160"><rect class="il-y" x="58" y="10" width="20" height="90" rx="10" transform="rotate(-14 68 55)"/><rect class="il-shade" x="62" y="24" width="12" height="5" rx="2.5" transform="rotate(-14 68 26)"/><rect class="il-shade" x="64" y="40" width="12" height="5" rx="2.5" transform="rotate(-14 70 42)"/><path class="il-g" d="M126 12c-10 18-10 40-2 60h10c-4-20-2-40 4-58z"/><path class="il-g" d="M140 22c-2 18 0 36 6 50h-8c-6-16-6-34 2-50z"/><rect class="il-b" x="92" y="30" width="30" height="50" rx="5"/><path class="il-w" d="M92 30l6-10h18l6 10z"/><rect class="il-w" x="98" y="46" width="18" height="14" rx="3"/><path class="il-br" d="M44 66h112l-8 82a12 12 0 0 1-12 11H64a12 12 0 0 1-12-11z"/><rect class="il-shade" x="54" y="66" width="92" height="10" rx="5"/></svg>',
    "empty-list": '<svg viewBox="0 0 200 160"><rect class="il-br" x="54" y="18" width="92" height="132" rx="16"/><rect class="il-w" x="64" y="32" width="72" height="108" rx="10"/><rect class="il-k" x="82" y="10" width="36" height="16" rx="6"/><circle class="il-g" cx="80" cy="60" r="7"/><rect class="il-shade" x="94" y="56" width="32" height="8" rx="4"/><circle class="il-g" cx="80" cy="86" r="7"/><rect class="il-shade" x="94" y="82" width="26" height="8" rx="4"/><circle class="il-shade" cx="80" cy="112" r="7"/><rect class="il-shade" x="94" y="108" width="30" height="8" rx="4"/><path class="il-y" d="M164 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle class="il-p" cx="36" cy="100" r="6"/></svg>',
    "empty-pantry": '<svg viewBox="0 0 200 160"><path class="il-br" d="M40 70h120v70a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10z"/><path class="il-y" d="M40 70l-18-22h70l8 22z"/><path class="il-y" d="M160 70l18-22h-70l-8 22z"/><rect class="il-shade" x="40" y="70" width="120" height="12"/><rect class="il-w" x="80" y="100" width="40" height="18" rx="5"/><path class="il-g" d="M100 66c-4-16 2-30 16-36 2 15-4 29-16 36z"/><path class="il-g" d="M98 66c-12-8-16-20-12-32 11 6 15 19 12 32z"/><circle class="il-p" cx="170" cy="30" r="6"/></svg>',
    welcome: '<svg viewBox="0 0 200 160"><rect class="il-w" x="118" y="16" width="56" height="48" rx="8"/><rect class="il-ice" x="124" y="22" width="20" height="36" rx="4"/><rect class="il-ice" x="148" y="22" width="20" height="36" rx="4"/><rect class="il-w" x="20" y="34" width="56" height="108" rx="12"/><rect class="il-shade" x="20" y="68" width="56" height="4"/><rect class="il-k" x="28" y="44" width="5" height="16" rx="2.5"/><rect class="il-k" x="28" y="80" width="5" height="24" rx="2.5"/><rect class="il-br" x="76" y="96" width="112" height="46" rx="6"/><rect class="il-shade" x="76" y="96" width="112" height="8" rx="4"/><path class="il-r" d="M96 76h40v12a10 10 0 0 1-10 10h-20a10 10 0 0 1-10-10z"/><rect class="il-r" x="92" y="70" width="48" height="8" rx="4"/><rect class="il-w" x="104" y="50" width="6" height="16" rx="3"/><rect class="il-w" x="118" y="44" width="6" height="22" rx="3"/><rect class="il-w" x="152" y="76" width="18" height="20" rx="4"/><path class="il-g" d="M161 76c-8-2-10-10-6-18 7 3 9 10 6 18zm0 0c1-9 7-14 15-13-1 8-7 13-15 13z"/><path class="il-y" d="M180 14l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle class="il-p" cx="96" cy="26" r="5"/></svg>',
    scan: '<svg viewBox="0 0 200 160"><rect class="il-k" x="58" y="6" width="84" height="152" rx="16"/><rect class="il-w" x="64" y="16" width="72" height="132" rx="10"/><rect class="il-k" x="76" y="58" width="4" height="40" rx="1.5"/><rect class="il-k" x="84" y="58" width="2" height="40" rx="1.5"/><rect class="il-k" x="89" y="58" width="6" height="40" rx="1.5"/><rect class="il-k" x="98" y="58" width="2" height="40" rx="1.5"/><rect class="il-k" x="103" y="58" width="4" height="40" rx="1.5"/><rect class="il-k" x="110" y="58" width="2" height="40" rx="1.5"/><rect class="il-k" x="115" y="58" width="6" height="40" rx="1.5"/><rect class="il-k" x="124" y="58" width="3" height="40" rx="1.5"/><rect class="il-r" x="70" y="76" width="60" height="4" rx="2"/><path class="il-k" d="M72 50v-6a4 4 0 0 1 4-4h6v4h-6v6zM128 50v-6a4 4 0 0 0-4-4h-6v4h6v6zM72 106v6a4 4 0 0 0 4 4h6v-4h-6v-6zM128 106v6a4 4 0 0 1-4 4h-6v-4h6v-6z"/><rect class="il-g" x="80" y="124" width="40" height="12" rx="6"/><path class="il-b" d="M150 74l6-10h18l6 10z"/><rect class="il-b" x="150" y="74" width="30" height="62" rx="4"/><rect class="il-w" x="155" y="88" width="20" height="16" rx="3"/><path class="il-y" d="M34 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></svg>',
    success: '<svg viewBox="0 0 200 160"><circle class="il-y-soft" cx="100" cy="82" r="60"/><circle class="il-g" cx="100" cy="82" r="42"/><path d="M84 84l10 10 22-24" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><rect class="il-r" x="30" y="30" width="10" height="5" rx="2" transform="rotate(30 35 32)"/><rect class="il-b" x="160" y="26" width="10" height="5" rx="2" transform="rotate(-25 165 28)"/><rect class="il-o" x="172" y="104" width="10" height="5" rx="2" transform="rotate(40 177 106)"/><rect class="il-l" x="20" y="110" width="10" height="5" rx="2" transform="rotate(-35 25 112)"/><circle class="il-p" cx="44" cy="70" r="4"/><circle class="il-y" cx="158" cy="64" r="4"/><circle class="il-b" cx="150" cy="140" r="3"/><circle class="il-r" cx="54" cy="138" r="3"/></svg>',
    weekplan: '<svg viewBox="0 0 200 160"><rect class="il-shade" x="40" y="26" width="132" height="126" rx="14"/><rect class="il-w" x="32" y="18" width="132" height="126" rx="14"/><path class="il-r" d="M46 18h104a14 14 0 0 1 14 14v10H32V32a14 14 0 0 1 14-14z"/><rect class="il-k" x="56" y="8" width="8" height="20" rx="4"/><rect class="il-k" x="132" y="8" width="8" height="20" rx="4"/><rect class="il-shade" x="44" y="52" width="24" height="22" rx="5"/><rect class="il-shade" x="72" y="52" width="24" height="22" rx="5"/><rect class="il-shade" x="100" y="52" width="24" height="22" rx="5"/><rect class="il-shade" x="128" y="52" width="24" height="22" rx="5"/><rect class="il-shade" x="44" y="80" width="24" height="22" rx="5"/><rect class="il-shade" x="72" y="80" width="24" height="22" rx="5"/><rect class="il-shade" x="100" y="80" width="24" height="22" rx="5"/><rect class="il-shade" x="128" y="80" width="24" height="22" rx="5"/><rect class="il-shade" x="44" y="108" width="24" height="22" rx="5"/><rect class="il-shade" x="72" y="108" width="24" height="22" rx="5"/><rect class="il-shade" x="100" y="108" width="24" height="22" rx="5"/><rect class="il-shade" x="128" y="108" width="24" height="22" rx="5"/><circle class="il-o" cx="56" cy="63" r="7"/><circle class="il-g" cx="112" cy="63" r="7"/><circle class="il-y" cx="84" cy="91" r="7"/><circle class="il-p" cx="140" cy="91" r="7"/><circle class="il-b" cx="56" cy="119" r="7"/><path class="il-o" d="M150 112h34v18a10 10 0 0 1-10 10h-14a10 10 0 0 1-10-10z"/><rect class="il-o" x="146" y="106" width="42" height="7" rx="3.5"/></svg>',
    notifications: '<svg viewBox="0 0 200 160"><path class="il-y" d="M100 18c22 0 40 18 40 40v26l12 20c2 4 0 8-5 8H53c-5 0-7-4-5-8l12-20V58c0-22 18-40 40-40z"/><path class="il-br" d="M84 120h32a16 16 0 0 1-32 0z"/><rect class="il-shade" x="70" y="96" width="60" height="6" rx="3"/><circle class="il-r" cx="136" cy="30" r="16"/><rect class="il-w" x="133" y="20" width="6" height="13" rx="3"/><circle class="il-w" cx="136" cy="39" r="3"/><rect class="il-o" x="22" y="46" width="22" height="6" rx="3" transform="rotate(-20 33 49)"/><rect class="il-o" x="18" y="70" width="20" height="6" rx="3"/><rect class="il-o" x="158" y="70" width="20" height="6" rx="3"/><rect class="il-o" x="156" y="46" width="22" height="6" rx="3" transform="rotate(20 167 49)"/></svg>',
    "empty-search": '<svg viewBox="0 0 200 160"><rect class="il-br" x="116" y="96" width="18" height="56" rx="9" transform="rotate(-40 125 124)"/><circle class="il-k" cx="88" cy="70" r="48"/><circle class="il-ice" cx="88" cy="70" r="38"/><path class="il-o" d="M100 56a8 8 0 0 1 0 11L74 93a4 4 0 0 1-6-6l21-31a8 8 0 0 1 11 0z"/><path class="il-g" d="M98 56c-2-8 2-14 9-16 1 8-3 13-9 16zm0 0c7-3 13 0 15 6-7 2-12 0-15-6z"/><circle class="il-w" cx="70" cy="52" r="8"/><path class="il-y" d="M160 28l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle class="il-p" cx="30" cy="128" r="5"/></svg>',
    household: '<svg viewBox="0 0 200 160"><rect class="il-w" x="72" y="14" width="10" height="30" rx="5" transform="rotate(-8 77 29)"/><rect class="il-w" x="118" y="10" width="10" height="34" rx="5" transform="rotate(8 123 27)"/><rect class="il-b" x="22" y="78" width="26" height="30" rx="13"/><rect class="il-y-soft" x="28" y="84" width="14" height="18" rx="7"/><path class="il-b" d="M40 52h60v54a22 22 0 0 1-22 22H62a22 22 0 0 1-22-22z"/><rect class="il-p" x="152" y="78" width="26" height="30" rx="13"/><rect class="il-y-soft" x="158" y="84" width="14" height="18" rx="7"/><path class="il-p" d="M100 52h60v54a22 22 0 0 1-22 22h-16a22 22 0 0 1-22-22z"/><path class="il-r" d="M100 78c-3-6-12-6-12 2 0 6 7 10 12 14 5-4 12-8 12-14 0-8-9-8-12-2z"/><rect class="il-br" x="20" y="132" width="160" height="10" rx="5"/></svg>',
    guide: '<svg viewBox="0 0 200 160"><rect class="il-br" x="94" y="20" width="12" height="138" rx="6"/><path class="il-o" d="M106 28h58l14 14-14 14h-58z"/><rect class="il-w" x="116" y="38" width="36" height="8" rx="4"/><path class="il-b" d="M94 66H42L28 80l14 14h52z"/><rect class="il-w" x="48" y="76" width="34" height="8" rx="4"/><path class="il-g" d="M106 104h50l14 14-14 14h-50z"/><rect class="il-w" x="116" y="114" width="30" height="8" rx="4"/><path class="il-y" d="M40 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle class="il-p" cx="170" cy="86" r="5"/></svg>',
  };

  var NS = "http://www.w3.org/2000/svg";

  /* Ger SVG-koden för en ikon (sträng). */
  function iconSvg(name) {
    var body = I[name] || I.other;
    return '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">' + body + "</svg>";
  }

  /* Väljer ikon för en vara: först varunamnet, sedan kategorin. */
  var WORDS = [
    [/potatis/i, "potato"], [/vitlök/i, "garlic"], [/citron|lime/i, "lemon"], [/avokado/i, "avocado"], [/gurka/i, "cucumber"],
    [/paprika/i, "bellpepper"], [/broccoli|blomkål/i, "broccoli"], [/svamp|champinjon/i, "mushroom"], [/bär|jordgubb|blåbär|hallon/i, "berries"],
    [/\bris\b|risgryn/i, "rice"], [/mjöl/i, "flour"], [/olja/i, "oil"], [/juice/i, "juice"], [/kaffe/i, "coffee"], [/choklad/i, "chocolate"],
    [/flingor|müsli|granola/i, "cereal"], [/honung/i, "honey"], [/glass/i, "icecream"], [/pizza/i, "pizza"], [/ärtor|wokgrönsaker/i, "peas"],
    [/färs/i, "mince"], [/skinka|pålägg|salami/i, "coldcuts"],
    [/ägg/i, "egg"], [/mjölk|grädde|fil\b/i, "milk"], [/ost/i, "cheese"], [/smör|bregott/i, "butter"],
    [/yoghurt|kvarg|kesella/i, "yogurt"], [/äpple|päron/i, "apple"], [/banan/i, "banana"], [/morot|morötter/i, "carrot"],
    [/lök/i, "onion"], [/tomat|krossade/i, "can"], [/kyckling|kött|färs|fläsk/i, "meat"], [/korv/i, "sausage"],
    [/pasta|spaghetti|nudlar|makaroner/i, "pasta"], [/lax|fisk|torsk|räkor/i, "fish"], [/bröd|knäcke|tortilla/i, "bread"],
    [/ris|havre|mjöl|gryn/i, "grains"], [/burk|bönor|kikärt/i, "can"], [/juice|läsk|öl|vin|vatten|kaffe/i, "bottle"],
    [/chili|krydd|salt|peppar|sås/i, "chili"], [/sallad|spenat|gurka|broccoli|paprika/i, "produce"]
  ];
  var CAT = { dairy: "dairy", meat: "meat", fish: "fish", produce: "produce", dry: "grains", spice: "chili", frozen: "snowflake", bread: "bread", drink: "bottle", other: "other" };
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
      var nm = el.getAttribute("data-ill");
      el.innerHTML = nm === "hero" ? hero({ time: el.getAttribute("data-time"), season: el.getAttribute("data-season") }) : (L[nm] || "");
      var svg = el.querySelector("svg");
      if (svg) svg.setAttribute("aria-hidden", "true");
    });
  }


  /* Rörelse: läser tider och kurvor från tokens så JS och CSS använder samma värden. */
  var motion = {
    reduced: function () { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; },
    ms: function (name) { var v = getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim(); return parseFloat(v) || 0; },
    ease: function (name) { return getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim() || "ease-out"; },
    /* Räknar upp en siffra från "from" till "to" */
    countUp: function (el, to, from) {
      from = from || 0; var dur = motion.reduced() ? 0 : motion.ms("duration-count"), t0 = performance.now();
      function step(t) { var k = dur ? Math.min(1, (t - t0) / dur) : 1; var e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
    },
    /* FLIP: mät före, ändra DOM, animera från gamla positionen till nya */
    flip: function (els, change) {
      var first = els.map(function (e) { return e.getBoundingClientRect(); });
      change();
      if (motion.reduced()) return;
      els.forEach(function (e, i) {
        var last = e.getBoundingClientRect(), dy = first[i].top - last.top, dx = first[i].left - last.left;
        if (dx || dy) e.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: motion.ms("duration-base"), easing: motion.ease("ease-in-out") });
      });
    }
  };

  /* ---------- Toppbild som följer tid på dygnet och årstid ----------
     Skafferi.heroInfo(date) -> { time, season, greeting, dark }
     Skafferi.hero({ time, season }) -> SVG-sträng. Utan värden används nuvarande tid. */
  function heroInfo(o) {
    o = o || {};
    var d = o.date || new Date(), h = d.getHours(), m = d.getMonth();
    var time = o.time || (h >= 5 && h < 10 ? "morning" : h >= 10 && h < 17 ? "day" : h >= 17 && h < 21 ? "evening" : "night");
    var season = o.season || ([11, 0, 1].indexOf(m) > -1 ? "winter" : [2, 3, 4].indexOf(m) > -1 ? "spring" : [5, 6, 7].indexOf(m) > -1 ? "summer" : "autumn");
    var greeting = { morning: "God morgon", day: "Hej", evening: "God kväll", night: "God natt" }[time];
    return { time: time, season: season, greeting: greeting, dark: time === "night" };
  }
  function hero(o) {
    var x = heroInfo(o), t = x.time, se = x.season, out = [];
    out.push('<svg viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice"><rect class="il-sky-' + t + '" x="0" y="0" width="400" height="200"/>');
    // Sol eller måne
    if (t === "night") {
      out.push('<circle class="il-moon" cx="318" cy="60" r="32"/><circle class="il-sky-night" cx="332" cy="50" r="28"/>');
      [[40,30,2],[90,52,1.5],[150,24,2.2],[210,48,1.5],[250,22,1.8],[372,30,2],[360,96,1.5],[120,90,1.4],[20,80,1.6],[280,104,1.4]].forEach(function (p) { out.push('<circle class="il-moon" cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'); });
    } else if (t === "evening") {
      out.push('<circle class="il-y-soft" cx="300" cy="128" r="86"/><circle class="il-o" cx="300" cy="128" r="58"/>');
    } else if (t === "morning") {
      out.push('<circle class="il-y-soft" cx="304" cy="112" r="74"/><circle class="il-y" cx="304" cy="112" r="46"/>');
    } else {
      out.push('<circle class="il-y-soft" cx="324" cy="62" r="84"/><circle class="il-y" cx="324" cy="62" r="54"/>');
    }
    // Moln på morgon och dag
    if (t === "day" || t === "morning") {
      out.push('<g class="il-w"><rect x="168" y="38" width="64" height="20" rx="10"/><circle cx="190" cy="38" r="13"/><circle cx="208" cy="34" r="10"/></g>');
      if (t === "day") out.push('<g class="il-w"><rect x="40" y="70" width="52" height="16" rx="8"/><circle cx="58" cy="70" r="11"/><circle cx="74" cy="68" r="8"/></g>');
    }
    // Kullar i årstidens färger
    out.push('<path class="il-hill-' + se + '-2" d="M0 158c90-26 180-30 260-18 50 8 100 4 140-8v68H0z"/><path class="il-hill-' + se + '-1" d="M0 182c110-18 230-16 400-6v24H0z"/>');
    if (se === "spring") [[40,176,"il-p"],[78,184,"il-y"],[130,178,"il-p"],[180,186,"il-w"],[228,180,"il-y"],[270,186,"il-p"],[330,182,"il-w"],[372,186,"il-y"]].forEach(function (p) { out.push('<circle class="' + p[2] + '" cx="' + p[0] + '" cy="' + p[1] + '" r="4"/>'); });
    if (t === "night") out.push('<path class="il-night-dim" d="M0 158c90-26 180-30 260-18 50 8 100 4 140-8v68H0z"/>');
    // Hyllan med burkar (alltid), plus en sak som hör till årstiden
    out.push('<rect class="il-br" x="210" y="134" width="182" height="8" rx="4"/><rect class="il-w" x="226" y="94" width="26" height="40" rx="8"/><rect class="il-g" x="228" y="86" width="22" height="10" rx="4"/><rect class="il-w" x="262" y="78" width="32" height="56" rx="9"/><rect class="il-b" x="264" y="70" width="28" height="11" rx="4"/><rect class="il-b" x="262" y="104" width="32" height="20"/><rect class="il-w" x="304" y="104" width="24" height="30" rx="7"/><rect class="il-r" x="306" y="96" width="20" height="10" rx="4"/>');
    if (se === "winter") out.push('<rect class="il-br" x="352" y="120" width="10" height="14" rx="2"/><path class="il-g" d="M357 76l18 28h-36z"/><path class="il-g" d="M357 92l22 30h-44z"/><circle class="il-r" cx="350" cy="104" r="3"/><circle class="il-y" cx="364" cy="112" r="3"/>');
    else if (se === "spring") out.push('<rect class="il-w" x="346" y="120" width="22" height="14" rx="4"/><rect class="il-g" x="355.5" y="96" width="3" height="26" rx="1.5"/><path class="il-g" d="M357 116c-8 0-12-6-12-14 7 1 11 6 12 14z"/><path class="il-p" d="M347 84c0 8 4 14 10 14s10-6 10-14l-5 4-5-6-5 6z"/>');
    else if (se === "summer") out.push('<path class="il-g" d="M357 120c-14 0-20-10-18-24 10 2 16 10 18 24zm0 0c2-16 10-26 24-26-1 15-10 24-24 26z"/><rect class="il-w" x="346" y="120" width="22" height="14" rx="4"/>');
    else out.push('<ellipse class="il-o" cx="349" cy="120" rx="11" ry="14"/><ellipse class="il-o" cx="365" cy="120" rx="11" ry="14"/><ellipse class="il-o" cx="357" cy="120" rx="10" ry="15"/><rect class="il-g" x="355" y="100" width="4" height="8" rx="2"/>');
    // Väder: snö på vintern, löv på hösten
    if (se === "winter") [[30,40],[70,100],[110,30],[150,70],[190,110],[236,56],[170,20],[50,130],[120,120],[380,140],[390,40],[16,100]].forEach(function (p) { out.push('<circle class="il-w" cx="' + p[0] + '" cy="' + p[1] + '" r="3"/>'); });
    if (se === "autumn") [[40,60,"il-o",30],[110,96,"il-r",-20],[170,40,"il-y",60],[60,120,"il-r",10],[150,130,"il-o",-40],[200,86,"il-o",20]].forEach(function (p) { out.push('<path class="' + p[2] + '" transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + p[3] + ')" d="M0-7c5 2 7 7 0 14-7-7-5-12 0-14z"/>'); });
    out.push("</svg>");
    return out.join("");
  }

  /* ---------- Guide (rundtur) ----------
     Skafferi.tour(root, steps, { scroller, onEnd })
     steps: [{ target: "[data-tour=add]", title, text, icon?, ill?, pad?, radius? }]
     Ett steg utan target visas mitt på skärmen (välkommen/klar). */
  function tour(root, steps, opts) {
    opts = opts || {};
    var i = 0, ov = document.createElement("div");
    ov.className = "sk-tour";
    ov.innerHTML = '<div class="sk-tour__spot"></div><div class="sk-tour__card" role="dialog" aria-modal="true" aria-live="polite"></div>';
    root.appendChild(ov);
    var spot = ov.firstChild, card = ov.lastChild;
    function rel(el) { var a = el.getBoundingClientRect(), r = root.getBoundingClientRect(); return { x: a.left - r.left, y: a.top - r.top, w: a.width, h: a.height }; }
    function target() { var s = steps[i]; return s.target ? root.querySelector(s.target) : null; }
    function show() {
      var el = target(), wait = 0;
      // Scrolla så att elementet syns innan spotlighten flyttar dit
      if (el) {
        var sc = el.closest(opts.scroller || ".sk-phone__scroll");
        if (sc) {
          var er = el.getBoundingClientRect(), sr = sc.getBoundingClientRect();
          if (er.top < sr.top + 70 || er.bottom > sr.bottom - 230) { sc.scrollTo({ top: sc.scrollTop + er.top - sr.top - 90, behavior: motion.reduced() ? "auto" : "smooth" }); wait = 380; }
        }
      }
      card.style.opacity = 0;
      setTimeout(place, wait);
    }
    function place() {
      var s = steps[i], el = target(), pad = s.pad == null ? 8 : s.pad, H = root.clientHeight;
      card.className = "sk-tour__card";
      card.style.top = card.style.bottom = "";
      if (el) {
        var b = rel(el);
        spot.style.left = (b.x - pad) + "px"; spot.style.top = (b.y - pad) + "px";
        spot.style.width = (b.w + pad * 2) + "px"; spot.style.height = (b.h + pad * 2) + "px";
        spot.style.borderRadius = (s.radius || 24) + "px";
        spot.classList.add("pulse");
        if (b.y + b.h / 2 < H / 2) card.style.top = (b.y + b.h + pad + 16) + "px";
        else card.style.bottom = (H - b.y + pad + 16) + "px";
      } else {
        spot.style.left = "50%"; spot.style.top = "50%"; spot.style.width = "0px"; spot.style.height = "0px";
        spot.classList.remove("pulse");
        card.classList.add("center");
      }
      var last = i === steps.length - 1;
      card.innerHTML =
        (s.ill ? '<div class="sk-tour__ill" style="background:var(--' + (s.bg || "place-pantry-soft") + ')"><span class="sk-ill" data-ill="' + s.ill + '"></span></div>' : "") +
        '<div class="sk-tour__head">' + (s.icon ? '<span class="sk-icon sk-icon--sm" style="--cat:var(--' + (s.color || "place-pantry") + ')"><i class="sk-i" data-icon="' + s.icon + '"></i></span>' : "") +
        '<span class="sk-tour__step">' + (s.target ? "Steg " + i + " av " + (steps.length - 2) : (i === 0 ? "Guide" : "Klart")) + "</span>" +
        '<div class="sk-tour__dots">' + steps.map(function (_, k) { return '<span class="' + (k === i ? "on" : "") + '"></span>'; }).join("") + "</div></div>" +
        "<h3>" + s.title + "</h3><p>" + s.text + "</p>" +
        '<div class="sk-tour__foot">' + (last ? "<span></span>" : '<button class="sk-tour__skip" data-a="skip">Hoppa över</button>') +
        '<div style="display:flex;gap:6px">' + (i > 0 && !last ? '<button class="sk-btn sk-btn--soft sk-btn--sm" data-a="prev">Tillbaka</button>' : "") +
        '<button class="sk-btn sk-btn--primary sk-btn--sm" data-a="next">' + (last ? "Klar" : i === 0 ? "Visa mig" : "Nästa") + "</button></div></div>";
      mount(card);
      card.style.opacity = 1;
      if (!motion.reduced()) card.animate([{ opacity: 0, transform: (card.classList.contains("center") ? "translateY(-50%) " : "") + "translateY(8px)" }, { opacity: 1, transform: card.classList.contains("center") ? "translateY(-50%)" : "none" }], { duration: motion.ms("duration-base"), easing: motion.ease("ease-out"), delay: el ? 120 : 0, fill: "backwards" });
      var nextBtn = card.querySelector('[data-a="next"]'); if (nextBtn) nextBtn.focus({ preventScroll: true });
    }
    function close() { ov.classList.add("out"); setTimeout(function () { ov.remove(); document.removeEventListener("keydown", key); }, 160); if (opts.onEnd) opts.onEnd(); }
    function go(d) { var n = i + d; if (n < 0) return; if (n >= steps.length) return close(); i = n; show(); }
    function key(e) { if (e.key === "Escape") close(); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }
    ov.addEventListener("click", function (e) { var a = e.target.closest("[data-a]"); if (!a) return; var k = a.getAttribute("data-a"); if (k === "next") go(1); if (k === "prev") go(-1); if (k === "skip") close(); });
    document.addEventListener("keydown", key);
    show();
    return { next: function () { go(1); }, prev: function () { go(-1); }, close: close };
  }

  /* Vilken token varje illustrationsklass använder (för export till SVG-filer) */
  var IL_TOKENS = { "il-w": "il-white", "il-k": "ink", "il-o": "il-orange", "il-y": "il-yellow", "il-y-soft": "il-yellow-soft", "il-g": "il-green", "il-b": "il-blue", "il-p": "il-pink", "il-l": "il-lavender", "il-r": "il-red", "il-br": "il-brown", "il-shade": "il-shade", "il-ice": "il-ice", "il-moon": "il-moon", "il-night-dim": "il-night-dim" };
  ["morning", "day", "evening", "night"].forEach(function (t) { IL_TOKENS["il-sky-" + t] = "il-sky-" + t; });
  ["winter", "spring", "summer", "autumn"].forEach(function (se) { IL_TOKENS["il-hill-" + se + "-1"] = "il-hill-" + se + "-1"; IL_TOKENS["il-hill-" + se + "-2"] = "il-hill-" + se + "-2"; });

  window.Skafferi = { icons: I, illustrations: L, iconSvg: iconSvg, iconFor: iconFor, mount: mount, motion: motion, hero: hero, heroInfo: heroInfo, tour: tour, ilTokens: IL_TOKENS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { mount(); });
  else mount();
  /* Fångar element som läggs till senare (t.ex. av en förhandsvisnings skript). */
  if (window.MutationObserver) new MutationObserver(function () { mount(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
