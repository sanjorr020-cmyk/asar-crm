// Короткий звук без файлов: два тона через Web Audio. Включается и выключается пользователем.
let ctx: AudioContext | null = null;

export function beep(enabled: boolean) {
  if (!enabled) return;
  try {
    ctx = ctx ?? new AudioContext();
    const t0 = ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, t0 + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.2, t0 + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.16);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t0 + i * 0.18);
      osc.stop(t0 + i * 0.18 + 0.17);
    });
  } catch { /* браузер без звука — не ломаем экран */ }
}
