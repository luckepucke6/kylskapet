// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, Place } from '../inventory/types';
import { ResetInventoryDialog } from './ResetInventoryDialog';

const { resetInventory } = vi.hoisted(() => ({ resetInventory: vi.fn() }));

vi.mock('../inventory/resetApi', () => ({ resetInventory }));

// Hoppa över arkets animation, men behåll dialogens riktiga kontroller.
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ children }: { children: ReactNode }) => <section role="dialog">{children}</section>,
}));

const spice: Place = { id: 'spice-1', household_id: 'hh-1', name: 'Kryddor', kind: 'spice', sort_order: 0 };
const emptySpice: Place = { ...spice, id: 'spice-2', name: 'Tom kryddplats', sort_order: 1 };
const item: Item = {
  id: 'item-1', household_id: 'hh-1', place_id: spice.id, name: 'Svartpeppar', category: 'spice',
  qty_type: 'count', count: 2, level: null, amount: null, unit: null, expires_on: null,
  barcode: null, image_url: null, nutrition: null,
  created_at: '2026-12-12T00:00:00Z', updated_at: '2026-12-12T00:00:00Z',
};

describe('ResetInventoryDialog', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onClose = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    resetInventory.mockReset();
    onClose.mockClear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const client = new QueryClient();
    act(() => root.render(
      <QueryClientProvider client={client}>
        <ResetInventoryDialog householdId="hh-1" items={[item]} places={[spice, emptySpice]} staples={[]} onClose={onClose} />
      </QueryClientProvider>,
    ));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function confirm(value: string) {
    const input = container.querySelector('input')!;
    // Använd DOM-settern så att React upptäcker ändringen vid input-händelsen.
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setValue.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  it('aktiverar knappen först när det trimmade värdet är exakt NOLLSTÄLL', () => {
    const submit = container.querySelector('button')!;
    expect(submit.disabled).toBe(true);
    for (const value of ['NOLLSTÄL', 'nollställ', 'NOLLSTÄLL!']) {
      confirm(value);
      expect(submit.disabled).toBe(true);
    }
    confirm('NOLLSTÄLL');
    expect(submit.disabled).toBe(false);
    confirm(' NOLLSTÄLL ');
    expect(submit.disabled).toBe(false);
    confirm('');
    expect(submit.disabled).toBe(true);
    expect(resetInventory).not.toHaveBeenCalled();
  });

  it('startar nedladdningen av JSON-kopian först efter att resetInventory lyckats', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:lagerkopia');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
    const download = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      download(this.download, this.getAttribute('href'));
    });
    resetInventory.mockResolvedValue(1);

    confirm('NOLLSTÄLL');
    await act(async () => container.querySelector('button')!.click());
    vi.runOnlyPendingTimers();

    expect(createObjectURL).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      type: 'application/json;charset=utf-8',
    }));
    const blob = createObjectURL.mock.calls[0][0];
    const backup = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(JSON.parse(backup).places).toEqual([
      { name: 'Kryddor', items: [expect.objectContaining({ name: 'Svartpeppar', category: 'spice' })] },
      { name: 'Tom kryddplats', items: [] },
    ]);
    expect(download).toHaveBeenCalledExactlyOnceWith('skafferi-lager-2026-12-12.json', 'blob:lagerkopia');
    expect(resetInventory).toHaveBeenCalledExactlyOnceWith('hh-1', 1, 'NOLLSTÄLL');
    expect(resetInventory.mock.invocationCallOrder[0]).toBeLessThan(download.mock.invocationCallOrder[0]);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:lagerkopia');
    expect(onClose).toHaveBeenCalledOnce();
  });
});
