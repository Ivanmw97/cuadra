import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useDebtStore } from '../store/debts';
import { useTransactionStore } from '@/features/transactions';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));

type Repos = ReturnType<typeof createInMemoryRepositories>;

const loan = { name: 'Préstamo coche', kind: 'loan' as const, balanceCents: 120000, limitCents: 0, aprPercent: 0, minPaymentCents: 30000, dueDay: 5, closedThrough: '2026-10' };
const card = { name: 'Visa', kind: 'card' as const, balanceCents: 0, limitCents: 300000, aprPercent: 0, minPaymentCents: 0, dueDay: 5, closedThrough: '2026-10', plans: [] };

describe('cobro de deudas y tarjetas vencidas', () => {
  let repos: Repos;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    repos = createInMemoryRepositories();
    mocks.repos = repos;
  });

  it('un préstamo cobra cada mes vencido con un id fijo por deuda y fecha', async () => {
    const saved = await repos.debts.add(loan);
    const store = useDebtStore();
    await store.load();

    const created = await store.settleDue();

    expect(created).toBe(2);
    const transactions = await repos.transactions.list();
    expect(transactions.map(t => t.id).sort()).toEqual([`debt-${saved.id}-2026-11-05`, `debt-${saved.id}-2026-12-05`]);
    expect(transactions.every(t => t.amountCents === 30000 && t.debtId === saved.id)).toBe(true);
    expect((await repos.debts.list())[0]).toMatchObject({ balanceCents: 60000, closedThrough: '2026-12' });
  });

  it('dos pestañas que cobran a la vez no duplican los cargos', async () => {
    await repos.debts.add(loan);
    const first = useDebtStore();
    await first.load();
    setActivePinia(createPinia());
    const second = useDebtStore();
    await second.load();

    await Promise.all([first.settleDue(), second.settleDue()]);

    expect(await repos.transactions.list()).toHaveLength(2);
  });

  it('una tarjeta cobra en el mes siguiente lo gastado y lo marca como cargo de tarjeta', async () => {
    const saved = await repos.debts.add(card);
    await repos.transactions.add({ type: 'expense', description: 'Compra', categoryId: 'c1', amountCents: 5000, date: '2026-11-10', cardId: saved.id });
    const store = useDebtStore();
    await store.load();
    await useTransactionStore().load();

    await store.settleDue();

    const charges = (await repos.transactions.list()).filter(t => t.statementOf === saved.id);
    expect(charges).toHaveLength(1);
    expect(charges[0]).toMatchObject({ id: `debt-${saved.id}-2026-12-05`, amountCents: 5000, date: '2026-12-05' });
  });

  it('repetir el cobro no vuelve a crear nada', async () => {
    await repos.debts.add(loan);
    const store = useDebtStore();
    await store.load();

    await store.settleDue();
    const again = await store.settleDue();

    expect(again).toBe(0);
    expect(await repos.transactions.list()).toHaveLength(2);
  });
});
