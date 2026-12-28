import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  Injectable,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';

const key = 'lehoteka.players';
const limit = 16;

function loadNames(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(saved)) {
      return saved.slice(0, limit).map((name) => (typeof name === 'string' ? name.trim().slice(0, 24) : ''));
    }
  } catch {
    // Без доступа к хранилищу имена остаются в памяти.
  }
  return [];
}

@Injectable({ providedIn: 'root' })
export class Players {
  readonly names = signal(loadNames());

  label(n: number, fallback = 'Игрок № ' + n) {
    const name = this.names()[n - 1];
    return name ? name + ' · № ' + n : fallback;
  }

  save(draft: string[]) {
    const names = [...draft.map((name) => name.trim()), ...this.names().slice(draft.length)];
    this.names.set(names);
    try {
      localStorage.setItem(key, JSON.stringify(names));
      return true;
    } catch {
      return false;
    }
  }
}

@Component({
  selector: 'app-player-names',
  templateUrl: './player-names.html',
  styleUrl: './player-names.scss',
})
export class PlayerNames {
  private readonly players = inject(Players);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly start = output<void>();
  game?: string;
  teams: number[] = [];
  draft: string[] = [];
  temporary = false;

  open(count = limit, game?: string, teams: number[] = []) {
    this.game = game;
    this.teams = teams;
    this.draft = Array.from({ length: count }, (_, i) => this.players.names()[i] ?? '');
    this.temporary = false;
    this.changeDetector.detectChanges();
    this.dialog().nativeElement.showModal();
    this.dialog().nativeElement.querySelector('.fields')!.scrollTop = 0;
  }

  save() {
    const changed = this.draft.some((name, i) => name.trim() !== (this.players.names()[i] ?? ''));
    this.temporary = changed && !this.players.save(this.draft);
    if (!this.temporary) this.done();
  }

  done() {
    this.dialog().nativeElement.close();
    if (this.game) this.start.emit();
  }
}
