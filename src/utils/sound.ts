let sharedCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function playSubtleTone(kind: 'complete' | 'timer' | 'quiz', volume = 0.3) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const freqs =
      kind === 'timer'
        ? [523.25, 659.25, 783.99]
        : kind === 'quiz'
          ? [587.33, 880]
          : [659.25, 783.99];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(Math.max(0.02, Math.min(0.4, volume * 0.25)), now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.24);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Subtle mechanical detent tick when rotating the 3D cylinder between stations.
 */
export function playCylinderTick(volume = 0.22) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.035);
    gain.gain.setValueAtTime(Math.max(0.01, Math.min(0.12, volume * 0.09)), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Cinematic sci-fi warp whoosh + harmonic lock-in chime for the Time-Travel Portal.
 */
export function playTimeTravelSound(volume = 0.35, baseFreq = 220) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 1.45;
    const vol = Math.max(0.05, Math.min(0.45, volume));

    // 1. Filtered noise warp sweep
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(3.2, now);
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.85);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(vol * 0.16, now + 0.55);
    noiseGain.gain.exponentialRampToValueAtTime(vol * 0.28, now + 0.92);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // 2. Rising harmonic synth sweep
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq * 0.5, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 2.5, now + 0.95);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 2.0, now + duration);
    osc2.frequency.setValueAtTime(baseFreq * 0.75, now);
    osc2.frequency.exponentialRampToValueAtTime(baseFreq * 3.0, now + 0.95);

    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(vol * 0.12, now + 0.35);
    oscGain.gain.exponentialRampToValueAtTime(vol * 0.18, now + 0.95);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(oscGain);
    osc2.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);

    // 3. Arrival crystalline lock-in chime at t = 0.98s
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(baseFreq * 4, now + 0.98);
    chimeGain.gain.setValueAtTime(0.001, now + 0.98);
    chimeGain.gain.linearRampToValueAtTime(vol * 0.15, now + 1.02);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    chime.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chime.start(now + 0.98);
    chime.stop(now + 1.52);
  } catch {
    // Ignore audio context restrictions
  }
}
