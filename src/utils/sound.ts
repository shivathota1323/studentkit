let sharedCtx: AudioContext | null = null;

export function playSubtleTone(kind: 'complete' | 'timer' | 'quiz', volume = 0.3) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }

    const now = sharedCtx.currentTime;
    const freqs = kind === 'timer' ? [523.25, 659.25, 783.99] : kind === 'quiz' ? [587.33, 880] : [659.25, 783.99];
    freqs.forEach((f, idx) => {
      if (!sharedCtx) return;
      const osc = sharedCtx.createOscillator();
      const gain = sharedCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(Math.max(0.02, Math.min(0.4, volume * 0.25)), now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);
      osc.connect(gain);
      gain.connect(sharedCtx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.24);
    });
  } catch {
    // Ignore audio context restrictions
  }
}
