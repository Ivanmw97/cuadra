import { computed, ref } from 'vue';
import { useBudgetStore } from '../../store/budgets';
import { useCategoryStore } from '../../store/categories';
import { useDebtStore } from '../../store/debts';
import { useRecurringStore } from '../../store/recurring';
import { useSpaceStore } from '../../store/spaces';
import { useTransactionStore } from '../../store/transactions';
import { usePreferences } from '@/shared/composables/usePreferences';
import { budgetStatus } from '../../lib/budgets';
import { addDays, currentMonth, daysBetween, shortDate, today } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
import { statementsFor } from '../../lib/statements';
import { inMonth, spentByCategory } from '@/shared/lib/summary';

export interface InfoNotice {
  id: string;
  tone: 'warn' | 'bad' | 'neutral';
  title: string;
  detail: string;
  to: string;
}

const KEY = 'notifications-read';

function readIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

const readIdList = ref<string[]>(readIds());

export function useNotifications() {
  const spaces = useSpaceStore();
  const budgets = useBudgetStore();
  const categories = useCategoryStore();
  const debts = useDebtStore();
  const recurring = useRecurringStore();
  const transactions = useTransactionStore();
  const { preferences } = usePreferences();

  const payments = computed(() => (preferences.value.paymentNotices ? spaces.incomingPayments : []));
  const invites = computed(() => spaces.invites);

  const info = computed<InfoNotice[]>(() => {
    const now = today();
    const items: InfoNotice[] = [];

    const spent = spentByCategory(inMonth(transactions.transactions, currentMonth()));
    for (const budget of budgets.budgets) {
      const status = budgetStatus(spent.get(budget.categoryId) ?? 0, budget.limitCents);
      if (status.tone === 'good') continue;
      const name = categories.byId(budget.categoryId)?.name ?? 'Un presupuesto';
      items.push({
        id: `budget:${budget.id}:${currentMonth()}:${status.tone}`,
        tone: status.tone,
        title: status.tone === 'bad' ? `Has superado el presupuesto de ${name}` : `${name} está casi al límite`,
        detail: `${status.percent} % de ${formatMoney(budget.limitCents)} este mes`,
        to: '/budgets'
      });
    }

    for (const rule of recurring.rules) {
      if (!rule.active || rule.type !== 'expense') continue;
      const days = daysBetween(now, rule.nextDate);
      if (days < 0 || rule.nextDate > addDays(now, 3)) continue;
      items.push({
        id: `fixed:${rule.id}:${rule.nextDate}`,
        tone: 'neutral',
        title: `${rule.description}: ${formatMoney(rule.amountCents)}`,
        detail: days === 0 ? 'Se cobra hoy' : days === 1 ? 'Se cobra mañana' : `Se cobra el ${shortDate(rule.nextDate)}`,
        to: '/fixed'
      });
    }

    for (const card of debts.debts.filter(d => d.kind === 'card')) {
      for (const statement of statementsFor(card, transactions.transactions, now)) {
        if (statement.due || statement.toPay <= 0 || statement.chargeOn < now || statement.chargeOn > addDays(now, 5)) continue;
        items.push({
          id: `card:${card.id}:${statement.chargeOn}`,
          tone: 'warn',
          title: `${card.name}: ${formatMoney(statement.toPay)} a pagar`,
          detail: `Se cobra el ${shortDate(statement.chargeOn)}`,
          to: '/debts'
        });
      }
    }

    return items;
  });

  const unreadInfo = computed(() => info.value.filter(n => !readIdList.value.includes(n.id)));
  const count = computed(() => payments.value.length + invites.value.length + unreadInfo.value.length);

  function markAllRead() {
    readIdList.value = [...new Set([...readIdList.value, ...info.value.map(n => n.id)])].slice(-200);
    try {
      localStorage.setItem(KEY, JSON.stringify(readIdList.value));
    } catch {
      // sin almacenamiento: se marcan como leídas solo en esta sesión
    }
  }

  const isRead = (id: string) => readIdList.value.includes(id);

  return { payments, invites, info, unreadInfo, count, markAllRead, isRead };
}
