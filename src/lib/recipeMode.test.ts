// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadRecipeMode, saveRecipeMode } from './recipeMode';

beforeEach(() => window.localStorage.clear());

describe('recipeMode', () => {
  it('defaults to prompt', () => expect(loadRecipeMode()).toBe('prompt'));
  it('saves and loads the choice', () => {
    saveRecipeMode('ai');
    expect(loadRecipeMode()).toBe('ai');
  });
  it('ignores invalid stored values', () => {
    window.localStorage.setItem('iskafferi:recipe-mode:v1', 'x');
    expect(loadRecipeMode()).toBe('prompt');
  });
});
