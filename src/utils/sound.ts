/**
 * Plays a clean, pleasant Web Audio API two-tone notification chime
 * when a new order arrives in the Shop Owner Admin Panel.
 */
export function playNewOrderChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.22, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    // Bright C6 -> E6 -> G6 arpeggio chime
    playNote(1046.5, now, 0.18);
    playNote(1318.51, now + 0.12, 0.2);
    playNote(1567.98, now + 0.24, 0.35);

    setTimeout(() => {
      void ctx.close();
    }, 900);
  } catch {
    // Ignore autoplay or Web Audio restrictions silently
  }
}
