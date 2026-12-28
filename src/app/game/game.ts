import { ChangeDetectorRef, Component, ElementRef, OnDestroy, inject, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Countdown } from '../countdown';
import { Players } from '../player-names';
import { Sounds, SoundToggle } from '../sounds';
import { Match } from './match';
import { Rules } from './rules';
import { Setup } from './setup';

type Phase =
  | 'setup'
  | 'ready'
  | 'question'
  | 'discussion'
  | 'vote'
  | 'reveal'
  | 'choice'
  | 'count'
  | 'tally'
  | 'explain'
  | 'task'
  | 'show'
  | 'speed'
  | 'score';

@Component({
  selector: 'app-game',
  imports: [RouterLink, Setup, SoundToggle],
  templateUrl: './game.html',
  styleUrls: ['../game.scss', './play.scss'],
  host: {
    '(window:pagehide)': 'conceal()',
    '(document:visibilitychange)': 'visibilityChanged()',
  },
})
export class Game implements OnDestroy {
  private readonly cd = inject(ChangeDetectorRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  readonly r = new Rules(inject(ActivatedRoute).snapshot.data['game']);
  readonly roster = inject(Players);
  private readonly sounds = inject(Sounds);
  readonly clock = new Countdown(this.sounds);
  readonly id = this.r.id;
  readonly image = 'lyokha/' + this.id + '.png';
  phase: Phase = 'setup';
  popup: 'exit' | 'rules' = 'rules';
  m!: Match;
  covered = false;
  last = false;
  selection = -1;
  answers = 0;

  get s() {
    return this.r.s;
  }
  get isResult() {
    return this.phase === 'score' || this.phase === 'tally' || this.phase === 'reveal';
  }
  get preparation() {
    return this.phase === 'speed' && this.s.seconds ? Math.max(0, this.clock.seconds() - this.s.seconds) : 0;
  }
  get duration() {
    return this.phase === 'tally' ? this.s.discussion : this.s.seconds;
  }
  get timed() {
    return ['discussion', 'choice', 'tally', 'speed', 'show', 'explain'].includes(this.phase);
  }

  teamLabel(i: number) {
    if (this.m.cooperative) return 'Общий счёт';
    return this.s.teams ? 'Команда ' + (i + 1) : this.roster.label(i + 1);
  }

  labels(numbers: number[]) {
    return numbers.map((n) => this.roster.label(n)).join(', ');
  }

  get scoreTitle() {
    if (!this.m.finished) return 'Ход окончен';
    if (this.m.cooperative) return this.r.byScore ? 'Цель достигнута!' : 'Игра окончена!';
    const winners = this.m.leaders;
    if (winners.length === this.m.scores.length) return 'Ничья!';
    return (
      (winners.length === 1 ? 'Победитель' : 'Победители') +
      ' — ' +
      winners.map((i) => this.teamLabel(i)).join(', ')
    );
  }

  private go(phase: Phase) {
    this.clock.stop();
    this.phase = phase;
    if (phase === 'reveal' || phase === 'tally') this.sounds.play('result');
    else if (phase !== 'setup' && phase !== 'score') this.sounds.play(phase === 'ready' ? 'tap' : 'card');
    this.covered = false;
    this.selection = -1;
    this.last = false;
    this.answers = 0;
    if (this.timed) {
      const prep = phase === 'speed' && this.s.seconds ? this.s.prepare : 0;
      this.clock.start(this.duration + prep, this.s, () => {
        if (this.phase === 'explain') {
          if (this.id === 'words' && this.s.lastWord) {
            this.last = true;
            this.cd.markForCheck();
          } else this.go('score');
        }
      });
    }
    this.cd.detectChanges();
    this.heading().nativeElement.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }

  show(popup: 'exit' | 'rules') {
    this.conceal();
    this.popup = popup;
    this.cd.detectChanges();
    this.modal().nativeElement.showModal();
  }

  setup() {
    this.modal().nativeElement.close();
    this.go('setup');
  }

  start() {
    if (!this.r.ready) return;
    this.r.save();
    this.m = new Match(this.r);
    this.ready();
  }

  private ready() {
    this.go(this.id === 'choice' && !this.s.secret ? 'choice' : 'ready');
  }

  begin() {
    if (this.covered) {
      this.covered = false;
      return;
    }
    switch (this.id) {
      case 'swap':
        this.go('question');
        break;
      case 'choice':
        this.go('choice');
        break;
      case 'croc':
        this.go('task');
        break;
      case 'time':
        this.go('speed');
        break;
      default:
        this.go('explain');
    }
  }

  conceal() {
    if (
      this.phase === 'question' ||
      this.phase === 'task' ||
      this.phase === 'explain' ||
      (this.phase === 'choice' && this.s.secret)
    ) {
      this.covered = true;
      this.selection = -1;
      this.cd.detectChanges();
    }
  }

  visibilityChanged() {
    if (document.hidden) this.conceal();
    else this.clock.tick();
  }

  pass() {
    if (this.id === 'choice') {
      if (this.selection < 0) return;
      this.m.votes[this.selection]++;
    }
    if (this.m.recipient < this.s.players) {
      this.m.recipient++;
      this.go('ready');
    } else this.go(this.id === 'swap' ? 'discussion' : 'tally');
  }

  vote() {
    this.go('vote');
  }
  reveal() {
    if (this.m.suspects.length === this.s.swaps) this.go('reveal');
  }

  count() {
    this.go('count');
  }
  tally() {
    if (this.selection < 0) return;
    this.m.votes = [this.selection, this.s.players - this.selection];
    this.go('tally');
  }

  showTask() {
    this.go('show');
  }

  word(action: 'correct' | 'skip' | 'violation') {
    this.clock.tick();
    if (this.phase !== 'explain') return;
    this.sounds.play(action === 'correct' ? 'correct' : 'skip');
    const penalty = action === 'violation' ? this.s.violation : this.s.penalty;
    this.m.add(action === 'correct' ? 1 : penalty ? -1 : 0);
    if (this.last) this.go('score');
    else this.m.draw();
  }

  finish(points = 0) {
    if (this.preparation) return;
    this.sounds.play(this.phase === 'explain' ? 'result' : points ? 'correct' : 'skip');
    this.m.add(points);
    this.go('score');
  }

  next() {
    if (this.m.finished) this.start();
    else {
      this.m.next();
      this.ready();
    }
  }

  ngOnDestroy() {
    this.clock.stop();
  }
}
