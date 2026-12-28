import { signal } from '@angular/core';
import { Sounds } from './sounds';

export class Countdown {
  readonly seconds = signal(0);
  private deadline = 0;
  private timer?: number;
  private sound = false;
  private buzz = false;
  private onEnd?: () => void;

  constructor(private readonly sounds: Sounds) {}

  start(duration: number, settings: { sound: boolean; buzz: boolean }, onEnd?: () => void) {
    this.stop();
    this.seconds.set(duration);
    if (!duration) return;
    this.sound = settings.sound;
    this.buzz = settings.buzz;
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
    if (this.sound) this.sounds.play('timer');
  }

  stop() {
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.onEnd = undefined;
  }
}
