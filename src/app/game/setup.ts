import { Component, inject, input, output } from '@angular/core';
import { PlayerNames, Players } from '../player-names';
import { Rules, times } from './rules';

@Component({
  selector: 'app-setup',
  imports: [PlayerNames],
  templateUrl: './setup.html',
  styleUrls: ['../game.scss', './setup.scss'],
})
export class Setup {
  readonly rules = input.required<Rules>();
  readonly start = output<void>();
  readonly roster = inject(Players);
  readonly times = times;
  readonly sound = !!window.AudioContext;
  readonly buzz = !!navigator.vibrate;
  preview = 0;

  get options() {
    const { id, s } = this.rules();
    const timed = !!s.seconds;
    return [
      { key: 'warn', label: 'Предупредить о подмене', disabled: false, show: id === 'swap' },
      {
        key: 'revealBoth',
        label: 'Открыть оба вопроса сразу после ответов',
        disabled: false,
        show: id === 'swap',
      },
      { key: 'violation', label: 'Минус очко за нарушение', disabled: false, show: id === 'forbidden' },
      { key: 'penalty', label: 'Минус очко за пропуск', disabled: false, show: this.rules().explain },
      {
        key: 'lastWord',
        label: 'Последняя попытка после сигнала',
        disabled: false,
        show: id === 'words' && timed,
      },
      { key: 'perAnswer', label: 'По очку за каждый ответ', disabled: false, show: id === 'time' },
      {
        key: 'hideVotes',
        label: 'Показать только победителя',
        disabled: false,
        show: id === 'choice' && s.secret,
      },
      {
        key: 'sound',
        label: 'Звук таймера',
        show: timed || (id === 'choice' && s.discussion > 0),
        disabled: !this.sound,
      },
      {
        key: 'buzz',
        label: this.buzz ? 'Вибрация' : 'Вибрация недоступна',
        show: timed || (id === 'choice' && s.discussion > 0),
        disabled: !this.buzz,
      },
    ] as const;
  }
}
