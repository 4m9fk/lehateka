import { Component, Injectable, inject, signal } from '@angular/core';

const key = 'lehoteka.sound';
// Начальная и конечная частоты (Гц), длительность (с).
const effects = {
  tap: [520, 360, 0.065],
  card: [340, 640, 0.11],
  correct: [580, 1120, 0.19],
  skip: [350, 155, 0.16],
  result: [390, 930, 0.32],
  timer: [880, 660, 0.45],
} as const;

@Injectable({ providedIn: 'root' })
export class Sounds {
  readonly available = !!window.AudioContext;
  readonly enabled = signal(this.available);
  private audio?: AudioContext;

  constructor() {
    try {
      if (localStorage.getItem(key) === 'false') this.enabled.set(false);
    } catch {
      // Без хранилища настройка действует до перезагрузки.
    }
  }

  toggle() {
    this.enabled.update((on) => !on);
    try {
      localStorage.setItem(key, String(this.enabled()));
    } catch {
      // Настройка остаётся в памяти.
    }
    if (this.enabled()) this.play('card');
  }

  play(effect: keyof typeof effects) {
    if (!this.enabled() || document.hidden) return;
    try {
      // Таймер не должен запускать отложенный сигнал после разблокировки.
      if (effect === 'timer' && this.audio?.state !== 'running') return;
      const audio = (this.audio ??= new AudioContext());
      if (audio.state !== 'running') void audio.resume().catch(() => {});
      const [from, to, duration] = effects[effect];
      const start = audio.currentTime;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.setValueAtTime(from, start);
      tone.frequency.exponentialRampToValueAtTime(to, start + duration * 0.7);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.1, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + duration);
    } catch {
      // Запрет звука браузером не прерывает партию.
    }
  }
}

@Component({
  selector: 'button[appSound]',
  host: {
    'aria-label': 'Звуки игры',
    '[attr.aria-pressed]': 'sounds.enabled()',
    '[title]': "sounds.enabled() ? 'Выключить звуки' : 'Включить звуки'",
    '[disabled]': '!sounds.available',
    '(click)': 'sounds.toggle()',
  },
  template: `
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 9h4l5-4v14l-5-4H3z" />
      @if (sounds.enabled()) {
        <path d="M16 9a5 5 0 0 1 0 6M19 6a9 9 0 0 1 0 12" />
      } @else {
        <path d="m16 10 5 5m0-5-5 5" />
      }
    </svg>
  `,
})
export class SoundToggle {
  readonly sounds = inject(Sounds);
}
