import { decks } from '../decks';
import games from '../games.json';

export type GameInfo = (typeof games)[number];
export const times = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 600];
const duration: Record<string, number> = {
  swap: 120,
  choice: 0,
  croc: 90,
  time: 10,
  forbidden: 60,
  words: 60,
};

function defaults(id: string) {
  return {
    players: id === 'swap' ? 5 : 4,
    seconds: duration[id],
    rounds: 1,
    sound: false,
    buzz: false,
    themes: [] as string[],
    teams: id === 'words' || id === 'forbidden' ? 2 : 0,
    members: [] as number[],
    swaps: 1,
    questionType: 'number',
    warn: false,
    revealBoth: false,
    banned: 3,
    violation: false,
    penalty: id === 'words',
    actionType: 'word',
    difficulty: 0,
    replacements: 1,
    examples: 5,
    prepare: 0,
    perAnswer: false,
    secret: false,
    hideVotes: false,
    discussion: 0,
    byScore: true,
    target: 30,
    lastWord: false,
  };
}

export type Settings = ReturnType<typeof defaults>;

function teamsFor(players: number, teams: number) {
  return teams ? Array.from({ length: players }, (_, i) => i % teams) : [];
}

function validTeams(s: Settings) {
  return (
    s.teams === 0 ||
    (s.members.length === s.players &&
      Array.from({ length: s.teams }, (_, team) => s.members.filter((t) => t === team).length).every(
        (size) => size >= 2,
      ))
  );
}

export class Rules {
  readonly min: number;
  readonly max: number;
  readonly id: string;
  readonly themes: string[];
  readonly total: number;
  readonly key: string;
  s: Settings;
  notice = '';

  constructor(readonly game: GameInfo) {
    this.id = game.id;
    this.total = decks[this.id].length;
    [this.min, this.max] = game.players.split('–').map(Number);
    this.themes = [...new Set(decks[this.id].map((card) => card.theme))];
    this.key = 'lehoteka.' + this.id;
    this.s = defaults(this.id);
    this.s.members = teamsFor(this.s.players, this.s.teams);
    this.restore();
  }

  get explain() {
    return this.id === 'words' || this.id === 'forbidden';
  }
  get supportsTeams() {
    return this.explain || this.id === 'croc';
  }
  get byScore() {
    return this.id === 'words' && this.s.byScore;
  }
  get pool() {
    const s = this.s;
    return decks[this.id].filter((card) => {
      if (s.themes.length && !s.themes.includes(card.theme)) return false;
      if (this.id === 'swap') return s.questionType === 'all' || card.type === s.questionType;
      if (
        this.id === 'croc' &&
        s.actionType !== 'all' &&
        card.text.includes(' ') !== (s.actionType === 'phrase')
      )
        return false;
      return (
        !(this.id === 'croc' || this.id === 'words') || !s.difficulty || card.difficulty === s.difficulty
      );
    });
  }

  get challenge() {
    const { examples, seconds } = this.s;
    return (
      'Назови ' +
      examples +
      (examples < 5 ? ' примера' : ' примеров') +
      (seconds ? ' за ' + seconds + ' секунд' : '')
    );
  }

  get summary() {
    const s = this.s;
    switch (this.id) {
      case 'swap':
        return (
          (s.warn ? 'О подмене предупредим' : 'Подмена тайная') +
          (s.revealBoth ? ' · Оба вопроса до обсуждения' : ' · Подмена откроется после голосования')
        );
      case 'time':
        return (
          (s.perAnswer ? 'По очку за ответ' : 'Очко за полное задание') +
          (s.seconds && s.prepare ? ' · Подготовка ' + s.prepare + ' сек' : '')
        );
      case 'croc':
        return 'Замен до показа — ' + s.replacements + ' · За успех одно очко';
      case 'choice':
        return (
          (s.secret && s.hideVotes ? 'Только победитель' : 'Покажем число голосов') +
          (s.discussion ? ' · Обсуждение ' + s.discussion + ' сек' : ' · Обсуждение без таймера')
        );
      default:
        return (
          (s.penalty ? 'Пропуск −1' : 'Пропуск бесплатно') +
          (this.id === 'forbidden'
            ? s.violation
              ? ' · Нарушение −1'
              : ' · Нарушение без штрафа'
            : s.seconds && s.lastWord
              ? ' · Последняя попытка'
              : '')
        );
    }
  }

  get teamOptions() {
    return Array.from({ length: Math.floor(this.s.players / 2) - 1 }, (_, i) => i + 2);
  }

  get teamIds() {
    return Array.from({ length: this.s.teams }, (_, i) => i);
  }

  get ready() {
    return validTeams(this.s) && this.pool.length > 0;
  }

  changePlayers(count: number) {
    if (count < this.min || count > this.max) return;
    this.s.players = count;
    this.notice = '';
    if (count < 6 && this.s.swaps === 2) {
      this.s.swaps = 1;
      this.notice = 'Две подмены доступны от шести игроков. Оставили одну.';
    }
    const teams = Math.min(this.s.teams, Math.floor(count / 2));
    if (teams !== this.s.teams) this.notice = 'В каждой команде нужны хотя бы двое. Состав изменён.';
    this.setTeams(teams < 2 ? 0 : teams);
  }

  setTeams(teams: number) {
    this.s.teams = teams;
    this.s.members = teamsFor(this.s.players, teams);
  }

  toggle(theme: string) {
    const set = new Set(this.s.themes);
    if (set.has(theme)) set.delete(theme);
    else set.add(theme);
    this.s.themes = set.size === this.themes.length ? [] : [...set];
  }

  reset() {
    this.s = defaults(this.id);
    this.setTeams(this.s.teams);
    this.notice = '';
    this.save();
  }

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.s));
    } catch {
      this.notice = 'Настройки доступны до перезагрузки страницы.';
    }
  }

  private restore() {
    try {
      const data = JSON.parse(localStorage.getItem(this.key) ?? 'null');
      if (!data || typeof data !== 'object') return;
      const s = this.s;
      const ranges = {
        players: [this.min, this.max],
        rounds: [1, 10],
        swaps: [1, 2],
        banned: [1, 3],
        difficulty: [0, 3],
        replacements: [0, 2],
        examples: [3, 7],
        target: [1, 100],
      };
      for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
        const [min, max] = ranges[key];
        if (Number.isInteger(data[key]) && data[key] >= min && data[key] <= max) s[key] = data[key];
      }
      for (const key of [
        'sound',
        'buzz',
        'warn',
        'revealBoth',
        'penalty',
        'violation',
        'perAnswer',
        'secret',
        'hideVotes',
        'byScore',
        'lastWord',
      ] as const) {
        if (typeof data[key] === 'boolean') s[key] = data[key];
      }
      if (times.includes(data.seconds)) s.seconds = data.seconds;
      if ([0, 3, 5].includes(data.prepare)) s.prepare = data.prepare;
      if ([0, 30, 60].includes(data.discussion)) s.discussion = data.discussion;
      if (['number', 'free', 'all'].includes(data.questionType)) s.questionType = data.questionType;
      if (['word', 'phrase', 'all'].includes(data.actionType)) s.actionType = data.actionType;
      if (Array.isArray(data.themes)) s.themes = this.themes.filter((t) => data.themes.includes(t));
      if (this.supportsTeams && (data.teams === 0 || this.teamOptions.includes(data.teams)))
        s.teams = data.teams;
      this.changePlayers(s.players);
      if (
        s.teams &&
        Array.isArray(data.members) &&
        data.members.length === s.players &&
        data.members.every((t: number) => Number.isInteger(t) && t >= 0 && t < s.teams) &&
        validTeams({ ...s, members: data.members })
      ) {
        s.members = data.members;
      }
    } catch {
      // Повреждённые или недоступные настройки не мешают начать игру.
    }
  }
}
