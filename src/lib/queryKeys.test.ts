import { describe, expect, it } from 'vitest';
import { keys } from './queryKeys';

describe('query keys', () => {
  it('separates cached data by household and user', () => {
    expect(keys.items('home-1')).not.toEqual(keys.items('home-2'));
    expect(keys.household('user-1')).not.toEqual(keys.household('user-2'));
  });

  it('keeps place item queries under the household items key', () => {
    expect(keys.items('home-1', 'place-1').slice(0, 2)).toEqual(keys.items('home-1'));
    expect(keys.items('home-1', 'place-1')).not.toEqual(keys.items('home-1', 'place-2'));
  });
});
