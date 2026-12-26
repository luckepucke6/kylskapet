import type { IconName } from '../../icons';

const symbols: Partial<Record<IconName, React.ReactNode>> = {
  fridge: (
    <svg width="40" height="40" viewBox="0 0 100 100" aria-hidden="true">
      <rect
        x="20"
        y="9"
        width="18"
        height="9"
        rx="3"
        ry="3"
        fill="var(--color-on-ink)"
      />
      <path
        d="M23 21h12c0 9 10 12 10 22v40q0 6-6 6H19q-6 0-6-6V43c0-10 10-13 10-22"
        fill="var(--color-on-ink)"
      />
      <path
        d="M29 51s-8 10-8 16a8 8 0 0 0 16 0c0-6-8-16-8-16"
        fill="currentColor"
      />
      <path
        d="m50 65 33-18q7-3 7 5v30q0 7-7 7H55q-5 0-5-5Z"
        fill="var(--color-on-ink)"
      />
      <ellipse
        cx="62"
        cy="76"
        rx="4.5"
        ry="4.5"
        fill="currentColor"
      />
      <ellipse
        cx="78"
        cy="65"
        rx="5.5"
        ry="5.5"
        fill="currentColor"
      />
    </svg>
  ),
  freezer: (
    <svg width="40" height="40" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M50 13v74M18 31.5l64 37m0-37-64 37M39 17l11 10 11-10m12 7-3 14.5L84 43m0 14-14 4.5L73 76m-12 7L50 73 39 83m-12-7 3-14.5L16 57m0-14 14-4.5L27 24"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  pantry: (
    <svg width="40" height="40" viewBox="0 0 100 100" aria-hidden="true">
      <rect
        x="13"
        y="17"
        width="34"
        height="11"
        rx="4"
        ry="4"
        fill="var(--color-on-ink)"
      />
      <rect
        x="9"
        y="31"
        width="42"
        height="58"
        rx="11"
        ry="11"
        fill="var(--color-on-ink)"
      />
      <rect
        x="17"
        y="47"
        width="26"
        height="24"
        rx="7"
        ry="7"
        fill="currentColor"
      />
      <path
        d="M24 55h12m-12 8h8"
        fill="none"
        stroke="var(--color-on-ink)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
      <path
        d="M60 39q-3-9 5-6l8 4 8-4q8-3 5 6l6 43q1 7-6 7H60q-7 0-6-7Z"
        fill="var(--color-on-ink)"
      />
      <path
        d="M61 43h24M73 56v24m0-17-7-6m7 6 7-6m-7 16-7-6m7 6 7-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  spice: (
    <svg width="40" height="40" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M50 46V30"
        fill="none"
        stroke="var(--color-on-ink)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
      <path
        d="M50 34c-14-6-11-21 0-27 11 6 14 21 0 27"
        fill="var(--color-on-ink)"
      />
      <rect
        x="15"
        y="37"
        width="24"
        height="10"
        rx="3.5"
        ry="3.5"
        fill="var(--color-on-ink)"
      />
      <rect
        x="11"
        y="50"
        width="32"
        height="31"
        rx="8"
        ry="8"
        fill="var(--color-on-ink)"
      />
      <ellipse cx="22" cy="61" rx="4" ry="4" fill="currentColor" />
      <ellipse cx="31" cy="70" rx="4" ry="4" fill="currentColor" />
      <rect
        x="61"
        y="37"
        width="24"
        height="10"
        rx="3.5"
        ry="3.5"
        fill="var(--color-on-ink)"
      />
      <rect
        x="57"
        y="50"
        width="32"
        height="31"
        rx="8"
        ry="8"
        fill="var(--color-on-ink)"
      />
      <path
        d="M64 58c13 0 18 8 17 17-5-7-13-7-17-17"
        fill="currentColor"
      />
      <rect
        x="6"
        y="84"
        width="88"
        height="8"
        rx="4"
        ry="4"
        fill="var(--color-on-ink)"
      />
    </svg>
  ),
  fruitbowl: (
    <svg width="40" height="40" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M33 15c6 0 7 7 8 12 1 4 8 7 8 16 0 8-7 11-16 11s-16-3-16-11c0-9 7-12 8-16 1-5 2-12 8-12"
        fill="var(--color-on-ink)"
      />
      <path
        d="M33 15q0-6 5-9m30 23q-1-7 2-12"
        fill="none"
        stroke="var(--color-on-ink)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
      <path
        d="M68 29c6-5 17-2 17 10 0 10-8 16-13 15-3-1-6-1-9 0-5 1-12-5-12-15 0-12 11-15 17-10"
        fill="var(--color-on-ink)"
      />
      <path
        d="M71 19c2-8 11-8 15-5-3 8-11 9-15 5"
        fill="var(--color-on-ink)"
      />
      <path
        d="M8 58h84c0 17-16 24-29 27v2q0 4-5 4H42q-5 0-5-4v-2C24 82 8 75 8 58"
        fill="var(--color-on-ink)"
      />
      <path d="M36 63h28a14 14 0 0 1-28 0" fill="currentColor" />
    </svg>
  ),
  cabinet: (
    <svg width="40" height="40" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M29 46c0-37 42-37 42 0"
        fill="none"
        stroke="var(--color-on-ink)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
      <rect
        x="8"
        y="42"
        width="84"
        height="12"
        rx="6"
        ry="6"
        fill="var(--color-on-ink)"
      />
      <path
        d="M15 58h70l-7 25q-2 6-8 6H30q-6 0-8-6Z"
        fill="var(--color-on-ink)"
      />
      <path
        d="M35 66v14m15-14v14m15-14v14"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
    </svg>
  ),
};

export function PlaceSymbol({ icon }: { icon: IconName }) {
  return symbols[icon] ?? symbols.cabinet;
}
