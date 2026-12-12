// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CameraCapture } from './CameraCapture';

describe('CameraCapture', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onDone = vi.fn();
  const getUserMedia = vi.fn();
  const enumerateDevices = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    getUserMedia.mockReset();
    enumerateDevices.mockReset();
    onDone.mockClear();
    // Kör kamerahooken mot en simulerad webbläsarkamera.
    vi.stubGlobal('navigator', Object.create(navigator, {
      mediaDevices: { value: { getUserMedia, enumerateDevices } },
    }));
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function render() {
    await act(async () => root.render(<CameraCapture onDone={onDone} onCancel={vi.fn()} />));
  }

  function button(label: string) {
    return [...container.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
  }

  it('låter användaren välja en bildfil när kameratillstånd nekas', async () => {
    getUserMedia.mockRejectedValue(new DOMException('Nekad', 'NotAllowedError'));
    await render();

    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Kameran är blockerad');
    expect(container.querySelector('video')).toBeNull();

    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const openFilePicker = vi.spyOn(input, 'click');
    act(() => button('Välj bild')?.click());
    expect(openFilePicker).toHaveBeenCalledOnce();

    const photo = new File(['bild'], 'produkt.jpg', { type: 'image/jpeg' });
    Object.defineProperty(input, 'files', { value: [photo] });
    act(() => input.dispatchEvent(new Event('change', { bubbles: true })));
    expect(onDone).toHaveBeenCalledExactlyOnceWith([photo]);
  });

  it.each([
    { cameras: 0, canSwitch: false },
    { cameras: 1, canSwitch: false },
    { cameras: 2, canSwitch: true },
  ])('visar kamerabyte=$canSwitch när $cameras videoinput listas', async ({ cameras, canSwitch }) => {
    getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] });
    enumerateDevices.mockResolvedValue([
      { kind: 'audioinput' },
      ...Array.from({ length: cameras }, () => ({ kind: 'videoinput' })),
    ]);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);

    await render();

    expect(enumerateDevices).toHaveBeenCalledOnce();
    expect(button('Ta bild')?.disabled).toBe(false);
    expect(Boolean(button('Byt kamera'))).toBe(canSwitch);
  });
});
