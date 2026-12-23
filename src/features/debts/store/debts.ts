import { defineStore } from 'pinia';
import type { Debt } from '@/shared/types/Debt';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';
import { currentMonth, monthLabel, shiftMonth, today } from '@/shared/lib/dates';
import { statementsFor } from '../lib/statements';
import { useCategoryStore } from '../../../store/categories';
import { useTransactionStore } from '../../../store/transactions';

export const useDebtStore = defineStore('debts', {
  state: () => ({
    debts: [] as Debt[],
    isLoading: false,
    error: ''
  }),

  actions: {
    async load() {
      this.debts = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar las deudas', () => repos.debts.list());
      if (list) this.debts = list;
      this.isLoading = false;
    },

    async add(debt: Omit<Debt, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear la deuda', () => repos.debts.add(debt));
      if (created) this.debts = [...this.debts, created];
      return created;
    },

    async update(updated: Debt) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar la deuda', async () => {
        await repos.debts.update(updated);
        return true;
      });
      if (done) this.debts = this.debts.map(g => (g.id === updated.id ? updated : g));
      return !!done;
    },

    // Las tarjetas guardadas antes de las financiaciones pasan su deuda a un plan que se paga con el pago fijo que tenían.
    async migrateCard(debt: Debt): Promise<Debt> {
      if (debt.kind !== 'card' || debt.plans) return debt;
      const next = shiftMonth(debt.closedThrough ?? shiftMonth(currentMonth(), -1), 1);
      const months = debt.minPaymentCents > 0 ? Math.max(Math.ceil(debt.balanceCents / debt.minPaymentCents), 1) : 1;
      const plans = debt.balanceCents > 0 ? [{ id: crypto.randomUUID(), name: 'Deuda anterior', totalCents: debt.balanceCents, months, startMonth: next }] : [];
      const migrated = { ...debt, plans, closedThrough: debt.closedThrough ?? shiftMonth(currentMonth(), -1) };
      return (await this.update(migrated)) ? migrated : debt;
    },

    // Cobra los meses que ya tocaban: el cargo sale de la cuenta, la deuda financiada se actualiza y el mes queda cerrado.
    async settleDue() {
      const transactions = useTransactionStore();
      const categories = useCategoryStore();
      let created = 0;

      for (const original of [...this.debts]) {
        const debt = await this.migrateCard(original);
        const due = statementsFor(debt, transactions.transactions, today()).filter(s => s.due);
        if (due.length === 0) continue;
        const last = due[due.length - 1];

        // Se cierra el mes antes de crear los cargos: si falla a medias, no se duplican al reabrir.
        if (!(await this.update({ ...debt, balanceCents: last.balanceAfter, closedThrough: last.month }))) continue;

        const category = await categories.ensure('Deudas', 'expense', 3);
        if (!category) continue;
        for (const statement of due.filter(s => s.toPay > 0)) {
          const card = debt.kind === 'card';
          const added = await transactions.add({
            type: 'expense',
            description: card ? `Cargo de ${debt.name} · ${monthLabel(statement.month)}` : `Pago de ${debt.name}`,
            categoryId: category.id,
            amountCents: statement.toPay,
            date: statement.chargeOn,
            debtId: debt.id,
            ...(card ? { statementOf: debt.id } : {}),
            ...(debt.accountId ? { accountId: debt.accountId } : {})
          }, `debt-${debt.id}-${statement.chargeOn}`);
          if (added) created++;
        }
      }
      return created;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar la deuda', async () => {
        await repos.debts.remove(id);
        return true;
      });
      if (done) this.debts = this.debts.filter(g => g.id !== id);
      return !!done;
    }
  }
});
