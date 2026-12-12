import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function createOscillator() {
  return {
    type: '',
    frequency: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
}

function createGain() {
  return {
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
  };
}

describe('skanningsljud', () => {
  const context = {
    state: 'suspended',
    currentTime: 1,
    destination: {},
    resume: vi.fn(async () => { context.state = 'running'; }),
    createOscillator: vi.fn(createOscillator),
    createGain: vi.fn(createGain),
  };
  const AudioContext = vi.fn(function () { return context; });
  let sound: typeof import('./scanSound');

  beforeEach(async () => {
    vi.clearAllMocks();
    context.state = 'suspended';
    // Modulen behåller ljudkontexten mellan anrop.
    vi.resetModules();
    vi.stubGlobal('window', { AudioContext });
    sound = await import('./scanSound');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('spelar inget före upplåsning eller när ljudkontexten är pausad', async () => {
    sound.playScanSound('hit');
    expect(AudioContext).not.toHaveBeenCalled();

    await sound.unlockScanAudio();
    context.state = 'suspended';
    sound.playScanSound('unknown');

    expect(context.createOscillator).not.toHaveBeenCalled();
  });

  it('återanvänder ljudkontexten och återupptar den bara när den är pausad', async () => {
    await sound.unlockScanAudio();
    await sound.unlockScanAudio();

    expect(AudioContext).toHaveBeenCalledOnce();
    expect(context.resume).toHaveBeenCalledOnce();
  });

  it('rapporterar när AudioContext saknas', async () => {
    vi.stubGlobal('window', {});
    await expect(sound.unlockScanAudio()).rejects.toThrow('Ljud stöds inte');
  });

  it('spelar två 80 ms långa stigande sinustoner vid träff', async () => {
    await sound.unlockScanAudio();
    sound.playScanSound('hit');

    expect(context.createOscillator).toHaveBeenCalledTimes(2);
    expect(context.createGain).toHaveBeenCalledTimes(2);
    for (const [index, startAt] of [1, 1.16].entries()) {
      const oscillator = context.createOscillator.mock.results[index].value;
      const gain = context.createGain.mock.results[index].value;

      expect(oscillator.type).toBe('sine');
      expect(oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(880, startAt);
      expect(oscillator.frequency.linearRampToValueAtTime).toHaveBeenCalledWith(1320, startAt + 0.08);
      expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.12, startAt);
      expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.001, startAt + 0.08);
      expect(oscillator.connect).toHaveBeenCalledWith(gain);
      expect(gain.connect).toHaveBeenCalledWith(context.destination);
      expect(oscillator.start).toHaveBeenCalledWith(startAt);
      expect(oscillator.stop).toHaveBeenCalledWith(startAt + 0.08);
    }
  });

  it('spelar en svagare triangelton på 220 Hz i 180 ms för en okänd kod', async () => {
    await sound.unlockScanAudio();
    sound.playScanSound('unknown');

    expect(context.createOscillator).toHaveBeenCalledOnce();
    expect(context.createGain).toHaveBeenCalledOnce();
    const oscillator = context.createOscillator.mock.results[0].value;
    const gain = context.createGain.mock.results[0].value;

    expect(oscillator.type).toBe('triangle');
    expect(oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(220, 1);
    expect(oscillator.frequency.linearRampToValueAtTime).not.toHaveBeenCalled();
    expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.055, 1);
    expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.001, 1 + 0.18);
    expect(oscillator.connect).toHaveBeenCalledWith(gain);
    expect(gain.connect).toHaveBeenCalledWith(context.destination);
    expect(oscillator.start).toHaveBeenCalledWith(1);
    expect(oscillator.stop).toHaveBeenCalledWith(1 + 0.18);
  });
});
