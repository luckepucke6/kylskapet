// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canArrowEscapeInput,
  findNextSpatialCandidate,
  getSpatialScope,
  isWithinSpatialNavDistance,
  keyToDirection,
  moveSpatialFocus,
  type Rect,
  type SpatialCandidate,
  type SpatialDirection,
} from './spatialNav';

const ALL_DIRECTIONS: SpatialDirection[] = ['up', 'down', 'left', 'right'];

function makeTarget(props: {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  attrs?: Record<string, string>;
}): EventTarget {
  const attrs = props.attrs ?? {};
  return {
    tagName: props.tagName ?? 'DIV',
    type: props.type,
    isContentEditable: props.isContentEditable ?? false,
    getAttribute: (name: string) => attrs[name] ?? null,
  } as unknown as EventTarget;
}

function makeRect(left: number, top: number, width: number, height: number): Rect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

describe('keyToDirection', () => {
  it('maps arrow keys to spatial directions', () => {
    expect(keyToDirection('ArrowUp')).toBe('up');
    expect(keyToDirection('ArrowDown')).toBe('down');
    expect(keyToDirection('ArrowLeft')).toBe('left');
    expect(keyToDirection('ArrowRight')).toBe('right');
  });

  it('returns null for non-arrow keys', () => {
    for (const key of ['Enter', 'Tab', 'Escape', ' ', 'w', 'a', 's', 'd', '', 'arrowup', 'Up']) {
      expect(keyToDirection(key)).toBeNull();
    }
  });
});

describe('canArrowEscapeInput', () => {
  it('returns true for text, search, and number inputs on up/down, and false on left/right', () => {
    for (const type of ['text', 'search', 'number']) {
      const target = makeTarget({ tagName: 'INPUT', type });
      expect(canArrowEscapeInput(target, 'up')).toBe(true);
      expect(canArrowEscapeInput(target, 'down')).toBe(true);
      expect(canArrowEscapeInput(target, 'left')).toBe(false);
      expect(canArrowEscapeInput(target, 'right')).toBe(false);
    }
  });

  it('returns false for TEXTAREA in all directions', () => {
    const target = makeTarget({ tagName: 'TEXTAREA' });
    for (const dir of ALL_DIRECTIONS) {
      expect(canArrowEscapeInput(target, dir)).toBe(false);
    }
  });

  it('returns false for SELECT in all directions', () => {
    const target = makeTarget({ tagName: 'SELECT' });
    for (const dir of ALL_DIRECTIONS) {
      expect(canArrowEscapeInput(target, dir)).toBe(false);
    }
  });

  it('returns false for contentEditable elements in all directions', () => {
    const target = makeTarget({ tagName: 'DIV', isContentEditable: true });
    for (const dir of ALL_DIRECTIONS) {
      expect(canArrowEscapeInput(target, dir)).toBe(false);
    }
  });

  it('returns false for an open combobox (role="combobox" and aria-expanded="true")', () => {
    const target = makeTarget({
      tagName: 'INPUT',
      type: 'text',
      attrs: { role: 'combobox', 'aria-expanded': 'true' },
    });
    for (const dir of ALL_DIRECTIONS) {
      expect(canArrowEscapeInput(target, dir)).toBe(false);
    }
  });

  it('returns false for range and date inputs in all directions', () => {
    for (const type of ['range', 'date']) {
      const target = makeTarget({ tagName: 'INPUT', type });
      for (const dir of ALL_DIRECTIONS) {
        expect(canArrowEscapeInput(target, dir)).toBe(false);
      }
    }
  });
});

describe('findNextSpatialCandidate', () => {
  const kylRect = makeRect(0, 0, 200, 100);
  const frysRect = makeRect(220, 0, 200, 100);
  const skafferiRect = makeRect(0, 120, 200, 100);
  const kryddorRect = makeRect(220, 120, 200, 100);
  const installningarRect = makeRect(0, 240, 420, 60);

  const gridCandidates: SpatialCandidate<string>[] = [
    { item: 'Kyl', rect: kylRect },
    { item: 'Frys', rect: frysRect },
    { item: 'Skafferi', rect: skafferiRect },
    { item: 'Kryddor', rect: kryddorRect },
    { item: 'Inställningar', rect: installningarRect },
  ];

  const others = (currentItem: string) =>
    gridCandidates.filter((candidate) => candidate.item !== currentItem);

  it('navigates correctly from Kyl (top-left)', () => {
    const candidates = others('Kyl');
    expect(findNextSpatialCandidate(kylRect, candidates, 'right')).toBe('Frys');
    expect(findNextSpatialCandidate(kylRect, candidates, 'down')).toBe('Skafferi');
    expect(findNextSpatialCandidate(kylRect, candidates, 'left')).toBeNull();
    expect(findNextSpatialCandidate(kylRect, candidates, 'up')).toBeNull();
  });

  it('navigates correctly from Frys (top-right)', () => {
    const candidates = others('Frys');
    expect(findNextSpatialCandidate(frysRect, candidates, 'left')).toBe('Kyl');
    expect(findNextSpatialCandidate(frysRect, candidates, 'down')).toBe('Kryddor');
    expect(findNextSpatialCandidate(frysRect, candidates, 'right')).toBeNull();
  });

  it('navigates correctly from Skafferi (bottom-left)', () => {
    const candidates = others('Skafferi');
    expect(findNextSpatialCandidate(skafferiRect, candidates, 'down')).toBe('Inställningar');
    expect(findNextSpatialCandidate(skafferiRect, candidates, 'up')).toBe('Kyl');
    expect(findNextSpatialCandidate(skafferiRect, candidates, 'right')).toBe('Kryddor');
  });

  it('navigates correctly from Inställningar (full-width bottom row)', () => {
    const candidates = others('Inställningar');
    const upResult = findNextSpatialCandidate(installningarRect, candidates, 'up');
    expect(['Skafferi', 'Kryddor']).toContain(upResult);
    expect(findNextSpatialCandidate(installningarRect, candidates, 'down')).toBeNull();
  });

  it('ignores candidates with width <= 0 or height <= 0', () => {
    const candidates: SpatialCandidate<string>[] = [
      { item: 'ZeroWidth', rect: makeRect(210, 0, 0, 100) },
      { item: 'ZeroHeight', rect: makeRect(210, 0, 50, 0) },
      { item: 'NegativeWidth', rect: makeRect(210, 0, -10, 100) },
      { item: 'NegativeHeight', rect: makeRect(210, 0, 50, -5) },
      { item: 'Frys', rect: frysRect },
    ];

    expect(findNextSpatialCandidate(kylRect, candidates, 'right')).toBe('Frys');

    const onlyHidden: SpatialCandidate<string>[] = [
      { item: 'ZeroWidth', rect: makeRect(210, 0, 0, 100) },
      { item: 'ZeroHeight', rect: makeRect(210, 0, 50, 0) },
    ];
    expect(findNextSpatialCandidate(kylRect, onlyHidden, 'right')).toBeNull();
  });
});

describe('isWithinSpatialNavDistance', () => {
  const current = makeRect(0, 500, 200, 100); // top: 500, bottom: 600

  it('checks maxDistance for down direction', () => {
    const within = makeRect(0, 900, 200, 100); // gap = 300
    const atLimit = makeRect(0, 1100, 200, 100); // gap = 500
    const tooFar = makeRect(0, 1101, 200, 100); // gap = 501

    expect(isWithinSpatialNavDistance(current, within, 'down', 500)).toBe(true);
    expect(isWithinSpatialNavDistance(current, atLimit, 'down', 500)).toBe(true);
    expect(isWithinSpatialNavDistance(current, tooFar, 'down', 500)).toBe(false);
  });

  it('checks maxDistance for up direction', () => {
    const within = makeRect(0, 100, 200, 100); // bottom: 200, gap = 300
    const atLimit = makeRect(0, 0, 200, 0); // bottom: 0, gap = 500
    const tooFar = makeRect(0, -101, 200, 100); // bottom: -1, gap = 501

    expect(isWithinSpatialNavDistance(current, within, 'up', 500)).toBe(true);
    expect(isWithinSpatialNavDistance(current, atLimit, 'up', 500)).toBe(true);
    expect(isWithinSpatialNavDistance(current, tooFar, 'up', 500)).toBe(false);
  });

  it('always returns true for left and right regardless of distance', () => {
    const farLeft = makeRect(-5000, 500, 200, 100);
    const farRight = makeRect(5000, 500, 200, 100);

    expect(isWithinSpatialNavDistance(current, farLeft, 'left', 100)).toBe(true);
    expect(isWithinSpatialNavDistance(current, farRight, 'right', 100)).toBe(true);
  });
});

function mockElementRect(el: HTMLElement, rect: Rect) {
  const domRect = {
    x: rect.left,
    y: rect.top,
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
    toJSON: () => ({}),
  } as DOMRect;
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(domRect);
  vi.spyOn(el, 'getClientRects').mockReturnValue([domRect] as unknown as DOMRectList);
}

describe('getSpatialScope and moveSpatialFocus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('returns null from getSpatialScope when top modal has data-no-spatial-nav', () => {
    const main = document.createElement('main');
    main.id = 'main-content';
    const modal = document.createElement('div');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('data-no-spatial-nav', 'true');
    document.body.append(main, modal);

    expect(getSpatialScope()).toBeNull();
  });

  it('returns data-modal-open modal as scope from getSpatialScope', () => {
    const main = document.createElement('main');
    main.id = 'main-content';
    const modal = document.createElement('div');
    modal.setAttribute('data-modal-open', 'true');
    document.body.append(main, modal);

    expect(getSpatialScope()).toBe(modal);
  });

  it('returns false on fallback without focus when no candidates are visible in viewport', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    const main = document.createElement('main');
    main.id = 'main-content';
    const above = document.createElement('button');
    const below = document.createElement('button');
    main.append(above, below);
    document.body.appendChild(main);

    mockElementRect(above, makeRect(0, -120, 100, 40)); // bottom: -80 <= 0
    mockElementRect(below, makeRect(0, 850, 100, 40)); // top: 850 >= 800

    expect(moveSpatialFocus('down')).toBe(false);
  });

  it('focuses the first visible candidate on down when nothing in scope has focus', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });

    const main = document.createElement('main');
    main.id = 'main-content';
    const offscreenAbove = document.createElement('button');
    const firstVisible = document.createElement('button');
    const secondVisible = document.createElement('button');
    main.append(offscreenAbove, firstVisible, secondVisible);
    document.body.appendChild(main);

    mockElementRect(offscreenAbove, makeRect(0, -100, 100, 40));
    mockElementRect(firstVisible, makeRect(0, 100, 100, 40));
    mockElementRect(secondVisible, makeRect(0, 200, 100, 40));

    expect(moveSpatialFocus('down')).toBe(true);
    expect(document.activeElement).toBe(firstVisible);
  });

  it('uses fallback to focus first visible element when activeElement is offscreen', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });

    const main = document.createElement('main');
    main.id = 'main-content';
    const offscreenActive = document.createElement('button');
    const firstVisible = document.createElement('button');
    const secondVisible = document.createElement('button');
    main.append(offscreenActive, firstVisible, secondVisible);
    document.body.appendChild(main);

    // Aktivt element ligger helt ovanför viewporten (bottom <= 0).
    mockElementRect(offscreenActive, makeRect(0, -100, 100, 40));
    mockElementRect(firstVisible, makeRect(0, 100, 100, 40));
    mockElementRect(secondVisible, makeRect(0, 200, 100, 40));

    offscreenActive.focus();
    expect(document.activeElement).toBe(offscreenActive);

    expect(moveSpatialFocus('down')).toBe(true);
    expect(document.activeElement).toBe(firstVisible);
  });

  it('skips elements positioned horizontally outside viewport (left >= innerWidth) in fallback', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });

    const main = document.createElement('main');
    main.id = 'main-content';
    const offscreenRight = document.createElement('button');
    const visible = document.createElement('button');
    main.append(offscreenRight, visible);
    document.body.appendChild(main);

    // Första elementet har left === innerWidth och ska hoppas över av fallbacken.
    mockElementRect(offscreenRight, makeRect(400, 50, 100, 40));
    mockElementRect(visible, makeRect(20, 100, 100, 40));

    expect(moveSpatialFocus('down')).toBe(true);
    expect(document.activeElement).toBe(visible);
  });

  it('returns false and keeps focus unchanged when candidate is more than innerHeight away', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });

    const main = document.createElement('main');
    main.id = 'main-content';
    const current = document.createElement('button');
    const tooFar = document.createElement('button');
    main.append(current, tooFar);
    document.body.appendChild(main);

    // Avståndet mellan current (bottom=140) och tooFar (top=941) är 801 > innerHeight (800).
    mockElementRect(current, makeRect(0, 100, 100, 40));
    mockElementRect(tooFar, makeRect(0, 941, 100, 40));

    current.focus();
    expect(document.activeElement).toBe(current);

    expect(moveSpatialFocus('down')).toBe(false);
    expect(document.activeElement).toBe(current);
  });

  it('focuses the last visible candidate on up fallback', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });

    const main = document.createElement('main');
    main.id = 'main-content';
    const firstVisible = document.createElement('button');
    const lastVisible = document.createElement('button');
    const offscreenBelow = document.createElement('button');
    main.append(firstVisible, lastVisible, offscreenBelow);
    document.body.appendChild(main);

    mockElementRect(firstVisible, makeRect(0, 100, 100, 40));
    mockElementRect(lastVisible, makeRect(0, 300, 100, 40));
    mockElementRect(offscreenBelow, makeRect(0, 850, 100, 40));

    // När inget i scopet har fokus ska "up" välja sista synliga elementet.
    expect(moveSpatialFocus('up')).toBe(true);
    expect(document.activeElement).toBe(lastVisible);
  });
});
