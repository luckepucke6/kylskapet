import { describe, expect, it } from 'vitest';
import {
  canArrowEscapeInput,
  findNextSpatialCandidate,
  keyToDirection,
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
