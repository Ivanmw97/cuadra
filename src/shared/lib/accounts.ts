import type { Account, AccountKind } from '../types/Account';
import type { Transaction } from '../types/Transaction';

export const ACCOUNT_KINDS: { value: AccountKind; label: string }[] = [
  { value: 'checking', label: 'Corriente' },
  { value: 'cash', label: 'Efectivo' },
  { value: 'savings', label: 'Ahorro' },
  { value: 'other', label: 'Otra' }
];

export const kindLabel = (kind: AccountKind) => ACCOUNT_KINDS.find(k => k.value === kind)?.label ?? 'Cuenta';

export const mainAccountId = (accounts: Account[]) => (accounts.find(a => a.main) ?? accounts[0])?.id;

// Los movimientos sin cuenta pertenecen a la principal.
export const accountIdOf = (t: Transaction, accounts: Account[]) => t.accountId ?? mainAccountId(accounts);

// Un gasto con tarjeta no sale de ninguna cuenta hasta que se cobra la tarjeta.
export function cashDelta(t: Transaction): number {
  if (t.type === 'income') return t.amountCents;
  return t.cardId ? 0 : -t.amountCents;
}

export function balanceOf(account: Account, accounts: Account[], transactions: Transaction[], upTo?: string): number {
  let balance = account.initialCents;
  for (const t of transactions) {
    if (upTo && t.date > upTo) continue;
    if (accountIdOf(t, accounts) === account.id) balance += cashDelta(t);
  }
  return balance;
}

// Suma de todas las cuentas activas; con `upTo` es el saldo al final de ese día.
export function totalBalance(accounts: Account[], transactions: Transaction[], upTo?: string): number {
  const active = accounts.filter(a => !a.archived);
  const ids = new Set(active.map(a => a.id));
  let total = active.reduce((sum, a) => sum + a.initialCents, 0);
  for (const t of transactions) {
    if (upTo && t.date > upTo) continue;
    const id = accountIdOf(t, accounts);
    if (id && ids.has(id)) total += cashDelta(t);
  }
  return total;
}

// Saldo inicial que hace que la cuenta tenga `currentCents` hoy.
export function initialFor(currentCents: number, account: Account, accounts: Account[], transactions: Transaction[], upTo: string): number {
  return currentCents - (balanceOf({ ...account, initialCents: 0 }, accounts, transactions, upTo));
}
