import { describe, it, expect, beforeEach } from 'vitest';
import { hasGuestData, guestBackupText } from '../lib/guestData';
import { parseBackup } from '@/shared/lib/backup';

describe('datos de invitado en el navegador', () => {
  beforeEach(() => localStorage.clear());

  it('sin nada guardado no hay datos', () => {
    expect(hasGuestData()).toBe(false);
  });

  it('las categorías y la cuenta que se crean solas no cuentan como datos', () => {
    localStorage.setItem('guest_categories', JSON.stringify([{ id: 'c', name: 'Comida', type: 'expense', color: 0 }]));
    localStorage.setItem('guest_accounts', JSON.stringify([{ id: 'a', name: 'Cuenta principal', kind: 'checking', initialCents: 0, color: 0, main: true }]));

    expect(hasGuestData()).toBe(false);
  });

  it.each(['transactions', 'budgets', 'recurring', 'goals', 'debts'])('hay datos si hay algo en %s', name => {
    localStorage.setItem(`guest_${name}`, JSON.stringify([{ id: 'x' }]));

    expect(hasGuestData()).toBe(true);
  });

  it('un almacenamiento corrupto no rompe la comprobación', () => {
    localStorage.setItem('guest_transactions', '{no es json');

    expect(hasGuestData()).toBe(false);
  });

  it('la copia incluye todo lo guardado y se puede leer de nuevo', async () => {
    localStorage.setItem('guest_categories', JSON.stringify([{ id: 'c', name: 'Comida', type: 'expense', color: 0 }]));
    localStorage.setItem('guest_transactions', JSON.stringify([{ id: 't', type: 'expense', description: 'Pan', categoryId: 'c', amountCents: 100, date: '2026-12-01', accountId: 'a' }]));
    localStorage.setItem('guest_accounts', JSON.stringify([{ id: 'a', name: 'Cuenta principal', kind: 'checking', initialCents: 5, color: 0, main: true }]));

    const backup = parseBackup(await guestBackupText());

    expect(backup.version).toBe(2);
    expect(backup.transactions).toHaveLength(1);
    expect(backup.accounts).toHaveLength(1);
    expect(backup.categories).toHaveLength(1);
  });
});
