let audioContext: AudioContext | null = null;

export async function unlockScanAudio(): Promise<void> {
  if (typeof window === 'undefined' || !window.AudioContext) {
    throw new Error('Ljud stöds inte i den här webbläsaren.');
  }
  audioContext ??= new window.AudioContext();
  if (audioContext.state !== 'running') await audioContext.resume();
}

export function playScanSound(kind: 'hit' | 'unknown'): void {
  if (!audioContext || audioContext.state !== 'running') return;

  const now = audioContext.currentTime;
  if (kind === 'unknown') {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(220, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.18);
    return;
  }

  for (const startAt of [now, now + 0.16]) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, startAt);
    oscillator.frequency.linearRampToValueAtTime(1320, startAt + 0.08);
    gain.gain.setValueAtTime(0.12, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.08);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.08);
  }
}
