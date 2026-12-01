export type HeroTime = 'morning' | 'day' | 'evening' | 'night';
export type HeroSeason = 'winter' | 'spring' | 'summer' | 'autumn';

export interface HeroInfo {
  time: HeroTime;
  season: HeroSeason;
  greeting: string;
  dark: boolean;
}

export function heroInfo(date: Date = new Date()): HeroInfo {
  const hour = date.getHours();
  const month = date.getMonth();
  const time: HeroTime = hour >= 5 && hour < 10
    ? 'morning'
    : hour >= 10 && hour < 17
      ? 'day'
      : hour >= 17 && hour < 21
        ? 'evening'
        : 'night';
  const season: HeroSeason = [11, 0, 1].includes(month)
    ? 'winter'
    : [2, 3, 4].includes(month)
      ? 'spring'
      : [5, 6, 7].includes(month)
        ? 'summer'
        : 'autumn';
  const greeting = {
    morning: 'God morgon',
    day: 'Hej',
    evening: 'God kväll',
    night: 'God natt',
  }[time];

  return { time, season, greeting, dark: time === 'night' };
}

const HERO_TIMES: readonly HeroTime[] = ['morning', 'day', 'evening', 'night'];
const HERO_SEASONS: readonly HeroSeason[] = ['winter', 'spring', 'summer', 'autumn'];

export function hero(input: Pick<HeroInfo, 'time' | 'season'>): string {
  // Validera mot allowlist så ogiltiga värden aldrig hamnar i klassnamn.
  const time: HeroTime = HERO_TIMES.includes(input.time) ? input.time : 'day';
  const season: HeroSeason = HERO_SEASONS.includes(input.season) ? input.season : 'summer';
  const parts = [
    `<svg viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice"><rect class="il-sky-${time}" x="0" y="0" width="400" height="200"/>`,
  ];

  if (time === 'night') {
    parts.push('<circle class="il-moon" cx="318" cy="60" r="32"/><circle class="il-sky-night" cx="332" cy="50" r="28"/>');
    [[40, 30, 2], [90, 52, 1.5], [150, 24, 2.2], [210, 48, 1.5], [250, 22, 1.8], [372, 30, 2], [360, 96, 1.5], [120, 90, 1.4], [20, 80, 1.6], [280, 104, 1.4]]
      .forEach(([x, y, radius]) => parts.push(`<circle class="il-moon" cx="${x}" cy="${y}" r="${radius}"/>`));
  } else if (time === 'evening') {
    parts.push('<circle class="il-y-soft" cx="300" cy="128" r="86"/><circle class="il-o" cx="300" cy="128" r="58"/>');
  } else if (time === 'morning') {
    parts.push('<circle class="il-y-soft" cx="304" cy="112" r="74"/><circle class="il-y" cx="304" cy="112" r="46"/>');
  } else {
    parts.push('<circle class="il-y-soft" cx="324" cy="62" r="84"/><circle class="il-y" cx="324" cy="62" r="54"/>');
  }

  if (time === 'day' || time === 'morning') {
    parts.push('<g class="il-w"><rect x="168" y="38" width="64" height="20" rx="10"/><circle cx="190" cy="38" r="13"/><circle cx="208" cy="34" r="10"/></g>');
    if (time === 'day') parts.push('<g class="il-w"><rect x="40" y="70" width="52" height="16" rx="8"/><circle cx="58" cy="70" r="11"/><circle cx="74" cy="68" r="8"/></g>');
  }

  parts.push(`<path class="il-hill-${season}-2" d="M0 158c90-26 180-30 260-18 50 8 100 4 140-8v68H0z"/><path class="il-hill-${season}-1" d="M0 182c110-18 230-16 400-6v24H0z"/>`);
  if (season === 'spring') {
    [[40, 176, 'il-p'], [78, 184, 'il-y'], [130, 178, 'il-p'], [180, 186, 'il-w'], [228, 180, 'il-y'], [270, 186, 'il-p'], [330, 182, 'il-w'], [372, 186, 'il-y']]
      .forEach(([x, y, color]) => parts.push(`<circle class="${color}" cx="${x}" cy="${y}" r="4"/>`));
  }
  if (time === 'night') parts.push('<path class="il-night-dim" d="M0 158c90-26 180-30 260-18 50 8 100 4 140-8v68H0z"/>');

  parts.push('<rect class="il-br" x="210" y="134" width="182" height="8" rx="4"/><rect class="il-w" x="226" y="94" width="26" height="40" rx="8"/><rect class="il-g" x="228" y="86" width="22" height="10" rx="4"/><rect class="il-w" x="262" y="78" width="32" height="56" rx="9"/><rect class="il-b" x="264" y="70" width="28" height="11" rx="4"/><rect class="il-b" x="262" y="104" width="32" height="20"/><rect class="il-w" x="304" y="104" width="24" height="30" rx="7"/><rect class="il-r" x="306" y="96" width="20" height="10" rx="4"/>');
  if (season === 'winter') {
    parts.push('<rect class="il-br" x="352" y="120" width="10" height="14" rx="2"/><path class="il-g" d="M357 76l18 28h-36z"/><path class="il-g" d="M357 92l22 30h-44z"/><circle class="il-r" cx="350" cy="104" r="3"/><circle class="il-y" cx="364" cy="112" r="3"/>');
  } else if (season === 'spring') {
    parts.push('<rect class="il-w" x="346" y="120" width="22" height="14" rx="4"/><rect class="il-g" x="355.5" y="96" width="3" height="26" rx="1.5"/><path class="il-g" d="M357 116c-8 0-12-6-12-14 7 1 11 6 12 14z"/><path class="il-p" d="M347 84c0 8 4 14 10 14s10-6 10-14l-5 4-5-6-5 6z"/>');
  } else if (season === 'summer') {
    parts.push('<path class="il-g" d="M357 120c-14 0-20-10-18-24 10 2 16 10 18 24zm0 0c2-16 10-26 24-26-1 15-10 24-24 26z"/><rect class="il-w" x="346" y="120" width="22" height="14" rx="4"/>');
  } else {
    parts.push('<ellipse class="il-o" cx="349" cy="120" rx="11" ry="14"/><ellipse class="il-o" cx="365" cy="120" rx="11" ry="14"/><ellipse class="il-o" cx="357" cy="120" rx="10" ry="15"/><rect class="il-g" x="355" y="100" width="4" height="8" rx="2"/>');
  }

  if (season === 'winter') {
    [[30, 40], [70, 100], [110, 30], [150, 70], [190, 110], [236, 56], [170, 20], [50, 130], [120, 120], [380, 140], [390, 40], [16, 100]]
      .forEach(([x, y]) => parts.push(`<circle class="il-w" cx="${x}" cy="${y}" r="3"/>`));
  }
  if (season === 'autumn') {
    [[40, 60, 'il-o', 30], [110, 96, 'il-r', -20], [170, 40, 'il-y', 60], [60, 120, 'il-r', 10], [150, 130, 'il-o', -40], [200, 86, 'il-o', 20]]
      .forEach(([x, y, color, angle]) => parts.push(`<path class="${color}" transform="translate(${x} ${y}) rotate(${angle})" d="M0-7c5 2 7 7 0 14-7-7-5-12 0-14z"/>`));
  }

  parts.push('</svg>');
  return parts.join('');
}
