import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { PlayerNames } from './player-names';
import { Sounds, SoundToggle } from './sounds';
import games from './games.json';
import { offlineStatus, prepareOffline } from './offline';

const motionKey = 'lehoteka.reduceMotion';
const root = document.documentElement;
try {
  root.classList.toggle('reduce-motion', localStorage.getItem(motionKey) === 'true');
} catch {
  // При недоступном хранилище действуют настройки системы.
}

@Component({
  selector: 'app-home',
  imports: [PlayerNames, SoundToggle],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly router = inject(Router);
  private readonly sounds = inject(Sounds);
  readonly games = games;
  readonly offlineStatus = offlineStatus;
  readonly prepareOffline = prepareOffline;
  reduceMotion = root.classList.contains('reduce-motion');

  setMotion(reduce: boolean) {
    this.reduceMotion = reduce;
    root.classList.toggle('reduce-motion', reduce);
    try {
      localStorage.setItem(motionKey, String(reduce));
    } catch {
      // Выбор действует до перезагрузки.
    }
  }

  open(id: string) {
    this.sounds.play('tap');
    void this.router.navigate(['/', id]);
  }

  random() {
    this.open(games[Math.floor(Math.random() * games.length)].id);
  }
}
