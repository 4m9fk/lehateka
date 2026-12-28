import { signal } from '@angular/core';

export const offlineStatus = signal<'loading' | 'ready' | 'failed' | 'unsupported' | null>(null);

export async function prepareOffline() {
  if (!navigator.serviceWorker) {
    offlineStatus.set('unsupported');
    return;
  }
  offlineStatus.set('loading');
  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    const worker = registration.active ?? registration.installing ?? registration.waiting;
    if (!worker) throw new Error('Нет активного обработчика');
    const check = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') {
        worker.removeEventListener('statechange', check);
        offlineStatus.set(worker.state === 'activated' ? 'ready' : 'failed');
      }
    };
    worker.addEventListener('statechange', check);
    check();
  } catch {
    offlineStatus.set('failed');
  }
}
