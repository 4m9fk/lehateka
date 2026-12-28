import { Card } from '../decks';
import { Rules } from './rules';

function shuffle<T>(values: T[]) {
  const shuffled = values.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export class Match {
  readonly players: number[];
  readonly groups: number[][];
  readonly scores: number[];
  readonly shared: boolean;
  readonly cooperative: boolean;
  private readonly pool: Card[];
  private pending: Card[] = [];
  private turn = 0;
  card!: Card;
  points = 0;
  replacements = 0;
  recipient = 1;
  changed: number[] = [];
  suspects: number[] = [];
  votes = [0, 0];

  constructor(readonly rules: Rules) {
    const { id, s } = rules;
    this.pool = rules.pool;
    this.shared = id === 'swap' || id === 'choice';
    this.cooperative = rules.explain && !s.teams;
    this.players = Array.from({ length: s.players }, (_, i) => i + 1);
    this.groups = s.teams
      ? rules.teamIds.map((i) => this.players.filter((n) => s.members[n - 1] === i))
      : this.shared
        ? [this.players]
        : this.players.map((n) => [n]);
    this.scores = Array(this.cooperative ? 1 : this.groups.length).fill(0);
    this.beginTurn();
  }

  get round() {
    return Math.floor(this.turn / this.groups.length) + 1;
  }
  get group() {
    return this.turn % this.groups.length;
  }
  get player() {
    if (this.shared) return this.recipient;
    const team = this.groups[this.group];
    return team[(this.round - 1) % team.length];
  }

  get finished() {
    if (this.group !== this.groups.length - 1) return false;
    return this.rules.byScore
      ? Math.max(...this.scores) >= this.rules.s.target
      : this.round >= this.rules.s.rounds;
  }

  get leaders() {
    const high = Math.max(...this.scores);
    return this.scores.flatMap((score, i) => (score === high ? [i] : []));
  }

  private beginTurn() {
    this.points = 0;
    this.recipient = 1;
    this.suspects = [];
    this.votes = [0, 0];
    const { id, s } = this.rules;
    if (id === 'swap') this.changed = shuffle(this.players).slice(0, s.swaps);
    this.replacements = Math.min(s.replacements, this.pool.length - 1);
    this.draw();
  }

  next() {
    this.turn++;
    this.beginTurn();
  }

  draw() {
    if (!this.pending.length) {
      this.pending = shuffle(this.pool);
      if (this.pending.length > 1 && this.pending.at(-1) === this.card) this.pending.reverse();
    }
    this.card = this.pending.pop()!;
  }

  replace() {
    if (this.replacements <= 0) return;
    this.replacements--;
    this.draw();
  }

  add(points: number) {
    this.points += points;
    this.scores[this.cooperative ? 0 : this.group] += points;
  }

  suspect(n: number) {
    if (this.suspects.includes(n)) this.suspects = this.suspects.filter((i) => i !== n);
    else if (this.rules.s.swaps === 1) this.suspects = [n];
    else if (this.suspects.length < this.rules.s.swaps) this.suspects.push(n);
  }

  get found() {
    return this.changed.every((n) => this.suspects.includes(n));
  }
  get winner() {
    return this.votes[0] === this.votes[1] ? -1 : this.votes[0] > this.votes[1] ? 0 : 1;
  }
}
