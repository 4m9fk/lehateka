import { Component, ElementRef, OnDestroy, viewChild, ChangeDetectorRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { defaults, loadSettings, saveSettings, steps, themes } from './settings';
import { PlayerNames, Players } from '../player-names';
import { Countdown } from '../countdown';
import { Sounds, SoundToggle } from '../sounds';
import places from './places.json';

type Phase = 'setup' | 'pass' | 'reveal' | 'discuss' | 'vote' | 'attempt' | 'answer' | 'result';
type Popup = 'help' | 'exit' | 'places' | 'draw';

@Component({
  selector: 'app-spy',
  imports: [RouterLink, PlayerNames, SoundToggle],
  templateUrl: './spy.html',
  styleUrl: '../game.scss',
  host: {
    '(window:pagehide)': 'conceal()',
    '(document:visibilitychange)': 'visibilityChanged()',
  },
})
export class Spy implements OnDestroy {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly roster = inject(Players);
  readonly steps = steps;
  readonly themes = themes;
  readonly options = [
    { key: 'list', label: 'Список локаций для всех', disabled: false },
    { key: 'guess', label: 'Последняя попытка шпиона', disabled: false },
    { key: 'sound', label: 'Звук таймера', disabled: !window.AudioContext },
    {
      key: 'buzz',
      label: 'vibrate' in navigator ? 'Вибрация' : 'Вибрация недоступна',
      disabled: !navigator.vibrate,
    },
  ] as const;

  settings = loadSettings();
  phase: Phase = 'setup';
  popup: Popup | null = null;
  round = 1;
  players: number[] = [];
  player = 1;
  spy = 0;
  location = '';
  private used: string[] = [];

  private readonly sounds = inject(Sounds);
  readonly clock = new Countdown(this.sounds);

  ballot: 'first' | 'tie' | 'retry' = 'first';
  candidates: number[] = [];
  selected: number[] = [];
  spyWins = false;
  reason = '';

  get pool() {
    const selected = this.settings.themes;
    return (selected.length ? selected : themes).flatMap((theme) => places[theme]);
  }

  get hint() {
    return themes.find((theme) => places[theme].includes(this.location))?.toLowerCase();
  }

  toggleTheme(theme: (typeof themes)[number]) {
    const selected = new Set(this.settings.themes);
    if (selected.has(theme)) selected.delete(theme);
    else selected.add(theme);
    this.settings.themes = selected.size === themes.length ? [] : [...selected];
  }

  reset() {
    this.settings = { ...defaults };
    saveSettings(this.settings);
  }

  show(popup: Popup) {
    this.conceal();
    this.popup = popup;
    this.changeDetector.detectChanges();
    this.dialog().nativeElement.showModal();
  }

  private go(phase: Phase) {
    this.clock.stop();
    this.phase = phase;
    this.changeDetector.detectChanges();
    this.heading().nativeElement.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }

  setup() {
    this.dialog().nativeElement.close();
    this.go('setup');
  }

  start() {
    if (this.pool.length < 2) return;
    saveSettings(this.settings);
    this.players = Array.from({ length: this.settings.players }, (_, i) => i + 1);
    this.used = [];
    this.round = 0;
    this.deal();
  }

  deal() {
    this.round = this.round < this.settings.rounds ? this.round + 1 : 1;
    const pool = this.pool;
    if (this.used.length === pool.length) this.used = [];
    const available = pool.filter((place) => !this.used.includes(place));
    this.location = available[Math.floor(Math.random() * available.length)];
    this.used.push(this.location);
    this.spy = 1 + Math.floor(Math.random() * this.players.length);
    this.player = 1;
    this.sounds.play('tap');
    this.go('pass');
  }

  reveal() {
    this.sounds.play('card');
    this.go('reveal');
  }

  conceal() {
    if (this.phase === 'reveal') this.go('pass');
  }

  hide() {
    this.sounds.play('tap');
    if (this.player < this.players.length) {
      this.player++;
      this.go('pass');
      return;
    }
    this.go('discuss');
    this.clock.start(this.settings.minutes * 60, this.settings);
  }

  visibilityChanged() {
    if (document.hidden) this.conceal();
    else this.clock.tick();
  }

  vote(ballot: 'first' | 'tie' | 'retry') {
    this.sounds.play('card');
    this.ballot = ballot;
    this.candidates =
      ballot === 'retry' ? this.players.filter((n) => this.selected.includes(n)) : this.players;
    this.selected = [];
    this.go('vote');
  }

  select(player: number) {
    if (this.selected.includes(player)) this.selected = this.selected.filter((n) => n !== player);
    else this.selected = this.ballot === 'tie' ? [...this.selected, player] : [player];
  }

  confirm() {
    if (this.ballot === 'tie') this.vote('retry');
    else if (this.selected[0] !== this.spy)
      this.finish(true, this.roster.label(this.selected[0]) + ' — мирный игрок.');
    else if (this.settings.guess) this.go('attempt');
    else this.finish(false, 'Вы вычислили шпиона.');
  }

  answer() {
    this.go('answer');
  }

  finish(spyWins: boolean, reason: string) {
    this.sounds.play('result');
    this.dialog().nativeElement.close();
    this.spyWins = spyWins;
    this.reason = reason;
    this.go('result');
  }

  ngOnDestroy() {
    this.clock.stop();
  }
}
