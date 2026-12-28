import { Component, isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { Home } from './app/home';
import { prepareOffline } from './app/offline';
import { Game } from './app/game/game';
import games from './app/games.json';
import { Spy } from './app/spy/spy';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class App {}

bootstrapApplication(App, {
  providers: [
    provideRouter(
      [
        { path: '', component: Home, title: 'Лёхотека' },
        ...games.map((game) => ({
          path: game.id,
          component: game.id === 'spy' ? Spy : Game,
          title: game.title + ' · Лёхотека',
          data: { game },
        })),
        { path: '**', redirectTo: '' },
      ],
      withHashLocation(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
  ],
}).catch(console.error);

if (!isDevMode()) void prepareOffline();
