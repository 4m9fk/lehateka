import { signal } from '@angular/core';

export class Countdown {
  readonly seconds = signal(0);
  private deadline = 0;
  private timer?: number;
  private audio?: AudioContext;
  private sound = false;
  private buzz = false;
  private onEnd?: () => void;

  prepare({ sound, buzz }: { sound: boolean; buzz: boolean }) {
    this.buzz = buzz;
    this.sound = sound;
    if (sound && window.AudioContext) {
      try {
        this.audio ??= new AudioContext();
        void this.audio.resume().catch(() => {});
      } catch {
        // Визуальный сигнал работает и при запрете звука браузером.
      }
    }
  }

  start(duration: number, onEnd?: () => void) {
    this.stop();
    this.seconds.set(duration);
    if (!duration) return;
    this.onEnd = onEnd;
    this.deadline = Date.now() + duration * 1000;
    this.timer = window.setInterval(() => this.tick(), 1000);
  }

  get time() {
    const seconds = this.seconds();
    return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
  }

  tick() {
    if (this.timer === undefined) return;
    const seconds = Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000));
    this.seconds.set(seconds);
    if (seconds) return;
    const end = this.onEnd;
    this.stop();
    end?.();
    if (this.buzz) navigator.vibrate?.(200);
    if (this.sound && this.audio?.state === 'running') {
      const tone = this.audio.createOscillator();
      const gain = this.audio.createGain();
      gain.gain.value = 0.12;
      gain.gain.exponentialRampToValueAtTime(0.001, this.audio.currentTime + 0.45);
      tone.connect(gain).connect(this.audio.destination);
      tone.start();
      tone.stop(this.audio.currentTime + 0.5);
    }
  }

  stop() {
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.onEnd = undefined;
  }

  destroy() {
    this.stop();
    void this.audio?.close();
  }
}
