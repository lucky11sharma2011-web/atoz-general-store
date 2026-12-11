/**
 * Plays a ringing Web Audio chime for incoming orders on /admin.
 */
export function playNewOrderChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.28, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    // Double ring chime
    playNote(1046.5, now, 0.16);
    playNote(1318.51, now + 0.12, 0.18);
    playNote(1567.98, now + 0.24, 0.25);
    playNote(1046.5, now + 0.55, 0.16);
    playNote(1318.51, now + 0.67, 0.18);
    playNote(1567.98, now + 0.79, 0.35);

    setTimeout(() => {
      void ctx.close();
    }, 1400);
  } catch {
    // Ignore autoplay restrictions
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export async function sendPushNotification(
  title: string,
  body: string,
  icon = '/icon-192.svg'
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon,
          badge: icon,
        });
        return;
      }
    }
    new Notification(title, { body, icon });
  } catch {
    // Ignore notification errors
  }
}
