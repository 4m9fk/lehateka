import places from './places.json';

export const themes = Object.keys(places) as (keyof typeof places)[];
export const steps = [
  { key: 'players', label: 'Игроки', min: 3, max: 12 },
  { key: 'minutes', label: 'Таймер', min: 0, max: 15 },
  { key: 'rounds', label: 'Раунды', min: 1, max: 10 },
] as const;

export const defaults = {
  players: 5,
  minutes: 6,
  rounds: 1,
  themes: [] as typeof themes,
  hint: false,
  list: true,
  guess: true,
  sound: false,
  buzz: false,
};
export type Settings = typeof defaults;
const key = 'lehoteka.spy';

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
      saved &&
      steps.every(
        ({ key, min, max }) => Number.isInteger(saved[key]) && saved[key] >= min && saved[key] <= max,
      ) &&
      Array.isArray(saved.themes) &&
      saved.themes.every((t: string) => Object.hasOwn(places, t)) &&
      ['hint', 'list', 'guess', 'sound', 'buzz'].every((k) => typeof saved[k] === 'boolean')
    ) {
      const { players, minutes, rounds, hint, list, guess, sound, buzz } = saved;
      return {
        players,
        minutes,
        rounds,
        hint,
        list,
        guess,
        sound,
        buzz,
        themes: themes.filter((t) => saved.themes.includes(t)),
      };
    }
  } catch {
    // Повреждённые или недоступные настройки не мешают начать игру.
  }
  return { ...defaults };
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // В закрытом режиме настройки могут быть доступны только до выхода из игры.
  }
}
