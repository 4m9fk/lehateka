import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaults, loadSettings, saveSettings } from './settings';
import { Spy } from './spy';
import { Sounds } from '../sounds';

describe('Кто шпион?', () => {
  let fixture: ComponentFixture<Spy>;
  let game: Spy;
  let page: HTMLElement;
  const text = () => page.querySelector('main')!.textContent!;
  function click(selector: string) {
    const button = page.querySelector<HTMLButtonElement>(selector)!;
    expect(button.disabled).toBe(false);
    button.click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Spy);
    game = fixture.componentInstance;
    game.settings.minutes = 0;
    page = fixture.nativeElement;
    fixture.detectChanges();
    const dialog = page.querySelector('dialog')!;
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function handOut() {
    const roles: string[] = [];
    for (let n = 1; n <= game.settings.players; n++) {
      expect(text()).toContain('Игроку № ' + n);
      expect(text()).not.toContain(game.location);
      expect(text()).not.toContain('Ты шпион!');
      click('.pass');
      roles.push(page.querySelector('h1')!.textContent!);
      click('footer .primary');
    }
    expect(text()).toContain('Обсуждение');
    return roles;
  }

  it.each([3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
    'раздаёт роли для %i игроков и скрывает ответ до последней попытки',
    (count) => {
      game.settings.players = count;
      game.start();
      const roles = handOut();
      expect(roles.filter((r) => r === 'Ты шпион!')).toHaveLength(1);
      expect(roles.filter((r) => r === game.location)).toHaveLength(count - 1);
      expect(localStorage.length).toBe(1);
      expect(loadSettings()).toEqual(game.settings);
      expect(localStorage.getItem('lehoteka.spy')).toBe(JSON.stringify(game.settings));
      click('footer .primary');
      click('.players button[aria-label="Игрок № ' + (roles.indexOf('Ты шпион!') + 1) + '"]');
      click('footer .primary');
      expect(text()).toContain('Шпион найден');
      expect(text()).not.toContain(game.location);
      click('footer .primary');
      expect(text()).toContain(game.location);
      click('footer .secondary');
      expect(text()).toContain('Победили мирные!');
      click('footer .primary');
      expect(text()).toContain('Игроку № 1');
      expect(roles).not.toContain(game.location);
    },
  );

  it('при повторной ничьей оставляет только лидеров и даёт победу шпиону', () => {
    game.start();
    handOut();
    click('footer .primary');
    click('footer .secondary');
    click('.players button:first-child');
    expect(page.querySelector<HTMLButtonElement>('footer .primary')!.disabled).toBe(true);
    click('.players button:last-child');
    click('footer .primary');
    const leaders = page.querySelectorAll('.players button');
    expect(Array.from(leaders, (button) => button.textContent?.trim())).toEqual(['1', '5']);
    click('footer .secondary');
    click('dialog .primary');
    expect(text()).toContain('Победил шпион!');
  });

  it('скрывает карточку при уходе со страницы и открывает её тому же игроку', () => {
    game.start();
    click('.pass');
    const card = page.querySelector('h1')!.textContent!;
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(text()).not.toContain(card);
    click('.pass');
    expect(page.querySelector('h1')!.textContent).toBe(card);
    window.dispatchEvent(new Event('pagehide'));
    expect(text()).not.toContain(card);
  });

  it('показывает шпиону только выбранную тему и скрывает отключённый список мест', () => {
    game.toggleTheme('Транспорт');
    game.settings.hint = true;
    game.settings.list = false;
    game.start();
    for (const n of game.players) {
      click('.pass');
      if (n === game.spy) {
        expect(text()).toContain('Тема — транспорт.');
        expect(text()).not.toContain(game.location);
      } else {
        expect(text()).not.toContain('Тема —');
      }
      click('footer .primary');
    }
    expect(text()).not.toContain('Все локации');
    expect(text()).toContain('Без таймера');
  });

  it('не повторяет локации до исчерпания темы и учитывает число раундов', () => {
    game.settings.rounds = 3;
    game.toggleTheme('Работа');
    game.start();
    const locations = new Set([game.location]);
    for (let round = 2; round <= game.pool.length; round++) {
      game.deal();
      expect(game.round).toBe(((round - 1) % 3) + 1);
      locations.add(game.location);
    }
    expect(locations).toEqual(new Set(game.pool));
    game.deal();
    expect(game.round).toBe(1);
    expect(locations.has(game.location)).toBe(true);
  });

  it('определяет победителя сразу после голосования при отключённой последней попытке', () => {
    game.settings.guess = false;
    game.start();
    game.vote('first');
    game.select(game.spy);
    game.confirm();
    expect(text()).toContain('Победили мирные!');
    game.deal();
    game.vote('first');
    game.select(game.spy === 1 ? 2 : 1);
    game.confirm();
    expect(text()).toContain('Победил шпион!');
  });

  it('открывает и закрывает все роли с одинаковыми звуками', () => {
    const sound = vi.spyOn(TestBed.inject(Sounds), 'play');
    game.start();
    sound.mockClear();
    handOut();
    expect(sound.mock.calls).toEqual(game.players.flatMap(() => [['card'], ['tap']]));
  });

  it('после блокировки сверяет таймер с часами и останавливается на нуле', () => {
    vi.useFakeTimers();
    const sound = vi.spyOn(TestBed.inject(Sounds), 'play');
    game.settings.minutes = 1;
    game.start();
    handOut();
    expect(game.clock.time).toBe('01:00');
    vi.advanceTimersByTime(1000);
    expect(game.clock.time).toBe('00:59');
    vi.setSystemTime(Date.now() + 70000);
    document.dispatchEvent(new Event('visibilitychange'));
    fixture.detectChanges();
    expect(game.clock.time).toBe('00:00');
    expect(text()).toContain('Время вышло');
    expect(sound).toHaveBeenLastCalledWith('timer');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('восстанавливает безопасные настройки после повреждения и сохраняет сброс', () => {
    for (const data of [
      '{',
      JSON.stringify({ ...defaults, players: 2 }),
      JSON.stringify({ ...defaults, players: 13 }),
      JSON.stringify({ ...defaults, themes: ['Нет'] }),
    ]) {
      localStorage.setItem('lehoteka.spy', data);
      expect(loadSettings()).toEqual(defaults);
    }
    saveSettings({ ...defaults, players: 8, hint: true });
    game.reset();
    expect(loadSettings()).toEqual(defaults);
  });
});
