/* @ds-bundle: {"format":4,"namespace":"Skafferi","components":[]} */
/* Skafferiappen – egna ikoner och illustrationer.
   Ikoner: 24x24 linjeikoner (outline), stroke 1.5, runda ändar. Genereras av scripts/build-icons.mjs (Lucide, ISC, plus egenritade).
   Illustrationer: platta, färgglada former utan konturer, färger via klasser il-* (se bundle.css).
   Användning i HTML:  <i class="sk-i" data-icon="egg"></i>   <span class="sk-ill" data-ill="fridge"></span>
   Skafferi.mount() byter ut sådana element mot SVG. Skafferi.iconFor("Ägg", "dairy") väljer ikon för en vara. */
(function () {
  var I = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    cart: '<path d="m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18"/><path d="M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25"/><circle cx="18" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>',
    store: '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    barcode: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 7v10"/><path d="M12 7v10"/><path d="M17 7v10"/>',
    receipt: '<path d="M12 17V7"/><path d="M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    sparkle: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    household: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    edit: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    filter: '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>',
    heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    sort: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    list: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    fridge: '<path d="M5 6a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M5 10h14"/><path d="M15 7v6"/>',
    freezer: '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="M10.585 15H10"/><path d="M2 12h6.5L10 9"/><path d="M20 14.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h2"/>',
    pantry: '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0"/><path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0"/><path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0"/>',
    spice: '<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/><path d="M5 21h14"/>',
    fruitbowl: '<path d="M19.496 12a2.5 2.5 0 0 0 .399-2.214A2 2 0 0 0 20.32 6.5 2 2 0 0 0 19 3a2 2 0 0 0-1.5.68 2 2 0 0 0-3.287.424 2.5 2.5 0 0 0-3.189 2.06A3 3 0 0 0 12 12l4-4"/><path d="M4 12a1 1 0 0 0-.99 1.133A9 9 0 0 0 12 21a9 9 0 0 0 8.99-7.867A1 1 0 0 0 20 12z"/><path d="M7 21h10"/><path d="M9.85 6.907A3.5 3.5 0 0 0 5.05 12"/>',
    cabinet: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    breakfast: '<path d="M12 3v6"/><path d="M16 17a4 4 0 0 0-8 0"/><path d="m19.07 9.93-1.41 1.41"/><path d="M2 17h2"/><path d="M20 17h2"/><path d="M22 21H2"/><path d="m4.93 9.93 1.41 1.41"/><path d="m9 6 3-3 3 3"/>',
    lunch: '<path d="m2.37 11.223 8.372-6.777a2 2 0 0 1 2.516 0l8.371 6.777"/><path d="M21 15a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-5.25"/><path d="M3 15a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h9"/><path d="m6.67 15 6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2"/><rect width="20" height="4" x="2" y="11" rx="1"/>',
    dinner: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>',
    snack: '<path d="M11 17h.01"/><path d="M11.496 2c.324-.016.558.292.529.615a4 4 0 0 0 4.235 4.368.713.713 0 0 1 .758.757 4 4 0 0 0 4.366 4.237c.323-.03.63.204.614.527a10 10 0 0 1-2.915 6.566A1 1 0 1 1 4.93 4.918 10 10 0 0 1 11.496 2"/><path d="M12 12h.01"/><path d="M16 16h.01"/><path d="M16 3h.01"/><path d="M21 4h.01"/><path d="M21 8h.01"/><path d="M7 14h.01"/><path d="M9 8h.01"/>',
    evening: '<path d="M18 5h4"/><path d="M20 3v4"/><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    lunchbox: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    healthy: '<path d="M16 8q6 0 6-6-6 0-6 6"/><path d="M17.41 3.59a10 10 0 1 0 3 3"/><path d="M2 2a26.6 26.6 0 0 1 10 20c.9-6.82 1.5-9.5 4-14"/>',
    protein: '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
    weekend: '<path d="M10 2.015a3 3 0 0 1 .836 3.216"/><path d="M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2"/><path d="M15 2h.01"/><path d="M21 16h.01"/><path d="M22 11.764a3 3 0 0 0-4.246.247"/><path d="M22 7h.01"/><path d="M3.828 15.828 8.13 20.13"/><path d="m5.46 11.462 7.001 7"/><path d="M6 3h.01"/><path d="M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z"/>',
    quick: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
    milk: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M8 3h8v3l2 3v12H6V9l2-3z"/><path d="M6 13h12"/></g>',
    cheese: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 18V11l14-5 4 5v7z"/><path d="M3 11h18"/><circle cx="9" cy="14.5" r="1.2"/></g>',
    egg: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 3c4 0 7 7 7 11a7 7 0 0 1-14 0c0-4 3-11 7-11z"/></g>',
    apple: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 7c-2-2-8-1-8 5s4 9 8 8c4 1 8-2 8-8s-6-7-8-5z"/><path d="M12 7V3"/></g>',
    carrot: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M14 7l3 3L4 21z"/><path d="M15.5 8.5 21 3M15.5 8.5V3M15.5 8.5H21"/></g>',
    fish: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 12c4-7 11-7 14 0-3 7-10 7-14 0z"/><path d="M17 12l4-5v10z"/></g>',
    pot: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 9h16v11H4z"/><path d="M4 12H2M20 12h2M3 6h18M10 3h4v3"/></g>',
    dairy: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M5 8l4-5h6l4 5v13H5z"/><path d="M5 8h14M9 3v5"/></g>',
    butter: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 10h14v9H3z"/><path d="M3 10l4-4h14l-4 4M21 6v9l-4 4"/></g>',
    yogurt: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M6 8h12l-2 13H8z"/><path d="M4 8h16l-3-4H7z"/></g>',
    meat: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 9l6-5h7l4 6-3 8-8 3-6-5z"/><circle cx="14" cy="10" r="2"/></g>',
    chicken: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M13 3h5l3 3v5l-4 4h-5l-3-3V7z"/><path d="M10 13l-5 5M3 17l4 4"/></g>',
    mince: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 19v-4l4-6 5-3 5 3 4 6v4z"/><path d="M8 15l3-3M13 16l3-3"/></g>',
    coldcuts: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><circle cx="10" cy="10" r="7"/><path d="M17 8l4 6-4 6-7 1-3-4"/><circle cx="10" cy="10" r="2"/></g>',
    sausage: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 17L17 3l4 4L7 21z"/><path d="M10 10l4 4"/></g>',
    produce: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 21L4 13V6l5 2 3-5 3 5 5-2v7z"/><path d="M12 21V9"/></g>',
    potato: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 10l5-6 9 1 3 8-6 8-9-2z"/><path d="M9 10h1M14 9h1M12 15h1"/></g>',
    onion: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 6l7 7v3l-4 5H9l-4-5v-3z"/><path d="M12 6V3M12 6v15"/></g>',
    garlic: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 3l2 6 6 4-2 8H6l-2-8 6-4z"/><path d="M12 9v12"/></g>',
    tomato: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M8 6h8l5 5v6l-5 4H8l-5-4v-6z"/><path d="M12 6V3M8 9l4-3 4 3"/></g>',
    lemon: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 12l5-6h8l5 6-5 6H8z"/><path d="M3 12H2M21 12h1"/></g>',
    avocado: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M10 3h4l2 6 4 5v3l-4 4H8l-4-4v-3l4-5z"/><circle cx="12" cy="15" r="2.5"/></g>',
    cucumber: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 17L16 4h3l1 1v3L7 21H4l-1-1z"/><path d="M10 13h1M13 10h1"/></g>',
    bellpepper: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M5 9l3-2 4 2 4-2 3 2v8l-3 4-4-1-4 1-3-4z"/><path d="M12 9V5l3-2"/></g>',
    broccoli: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M7 15l-4-3V8l4-1 2-4h6l2 4 4 1v4l-4 3z"/><path d="M10 15l-1 6h6l-1-6"/></g>',
    mushroom: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 12l3-6 4-3h4l4 3 3 6z"/><path d="M9 12v9h6v-9"/></g>',
    peas: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 8c3 11 14 14 18 6C14 17 8 14 3 8z"/><circle cx="8" cy="7" r="2"/><circle cx="13" cy="8" r="2"/><circle cx="18" cy="9" r="2"/></g>',
    chili: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M17 7l3 3c-2 8-9 12-17 10 7-2 11-6 14-13z"/><path d="M18 8l1-4 3-1"/></g>',
    banana: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M15 3h3v3l3 5-2 6-6 4H8l-5-3 1-2 7 1 4-3 1-5-1-3z"/></g>',
    berries: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><circle cx="7" cy="16" r="4"/><circle cx="17" cy="17" r="4"/><path d="M7 12l5-9 5 10M12 3h6"/></g>',
    rice: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 11h18l-4 9H7z"/><path d="M8 7h1M12 5h1M16 7h1"/></g>',
    pasta: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 12h18l-4 9H7z"/><path d="M7 12l3-9M12 12l3-9M17 12l3-9"/></g>',
    grains: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 21V4"/><path d="M12 9L7 5M12 9l5-4M12 14L7 10M12 14l5-4M12 19l-5-4M12 19l5-4"/></g>',
    flour: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M6 8h12l2 13H4z"/><path d="M6 8L5 3h14l-1 5"/><path d="M9 14h6"/></g>',
    cereal: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M6 3h12v18H6z"/><path d="M6 8h12"/><circle cx="12" cy="15" r="3"/></g>',
    bread: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M5 11L3 9V6l4-3h10l4 3v3l-2 2v10H5z"/></g>',
    can: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M5 4h14v17H5z"/><path d="M3 4h18M5 9h14M5 16h14"/></g>',
    bottle: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M10 2h4v6l3 4v10H7V12l3-4z"/><path d="M7 15h10"/></g>',
    juice: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M5 8h14l-2 13H7z"/><path d="M5 13h13M12 8l3-6h4"/></g>',
    oil: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M10 2h4v5l4 3v12H6V10l4-3z"/><path d="M12 12l-2 4 2 2 2-2z"/></g>',
    coffee: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 9h13v8l-3 4H7l-3-4z"/><path d="M17 11h4v5h-4M8 3v3M12 3v3"/></g>',
    honey: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M6 8h12l1 3v10H5V11z"/><path d="M7 4h10v4H7z"/><path d="M9 13h6v4H9z"/></g>',
    chocolate: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M5 3h14v18H5z"/><path d="M5 9h14M5 15h14M12 3v18"/></g>',
    icecream: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M7 10l5 12 5-12z"/><path d="M6 10V6l4-4h4l4 4v4z"/></g>',
    pizza: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 6l5-3h8l5 3-9 16z"/><path d="M5 9h14"/><circle cx="10" cy="13" r="1.2"/><circle cx="13" cy="16" r="1.2"/></g>',
    snowflake: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 2v20M3 7l18 10M21 7L3 17"/><path d="M9 3l3 3 3-3M9 21l3-3 3 3"/></g>',
    other: '<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></g>',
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
    return '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + "</svg>";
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
