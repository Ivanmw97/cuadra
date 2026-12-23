import { createRouter, createWebHistory } from 'vue-router';
import { useUserStore } from '@/shared/session/user';
import { useAuth } from '@/features/auth';

import { DebtsView } from '@/features/debts';
import { SavingsView } from '@/features/goals';
import { FixedView } from '@/features/recurring';
import { BudgetsView } from '@/features/budgets';
import { StatsView } from '@/features/stats';
import { DashboardView } from '@/features/dashboard';
import { AccountsView } from '@/features/accounts';
import { AuthView, ResetPasswordView } from '@/features/auth';
import { SettingsView } from '@/features/settings';
import { SpaceDetailView, SpacesView } from '@/features/spaces';
import { TransactionsView } from '@/features/transactions';
// Compatibilidad con la redirección de 404.html en GitHub Pages (?/ruta).
const rawRedirect = window.location.search;
if (rawRedirect.startsWith('?/')) {
  window.history.replaceState(null, '', `${import.meta.env.BASE_URL}${rawRedirect.slice(2)}`);
}

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    requiresGuest?: boolean;
    // Pantallas sin barra lateral (entrar, restablecer contraseña).
    bare?: boolean;
    title?: string;
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/',
      // Los enlaces de Firebase llegan a la raíz con mode y oobCode en la query.
      redirect: to => (to.query.oobCode ? { path: '/reset-password', query: to.query } : '/auth')
    },
    { path: '/reset-password', name: 'reset-password', component: ResetPasswordView, meta: { bare: true, title: 'Nueva contraseña' } },
    { path: '/auth', name: 'auth', component: AuthView, meta: { requiresGuest: true, bare: true, title: 'Entrar' } },
    { path: '/dashboard', name: 'dashboard', component: DashboardView, meta: { requiresAuth: true, title: 'Resumen' } },
    { path: '/transactions', name: 'transactions', component: TransactionsView, meta: { requiresAuth: true, title: 'Movimientos' } },
    { path: '/accounts', name: 'accounts', component: AccountsView, meta: { requiresAuth: true, title: 'Cuentas' } },
    { path: '/budgets', name: 'budgets', component: BudgetsView, meta: { requiresAuth: true, title: 'Presupuestos' } },
    { path: '/stats', name: 'stats', component: StatsView, meta: { requiresAuth: true, title: 'Estadísticas' } },
    { path: '/fixed', name: 'fixed', component: FixedView, meta: { requiresAuth: true, title: 'Gastos fijos' } },
    { path: '/savings', name: 'savings', component: SavingsView, meta: { requiresAuth: true, title: 'Ahorros' } },
    { path: '/debts', name: 'debts', component: DebtsView, meta: { requiresAuth: true, title: 'Deudas' } },
    { path: '/spaces', name: 'spaces', component: SpacesView, meta: { requiresAuth: true, title: 'Espacios' } },
    { path: '/spaces/:id', name: 'space', component: SpaceDetailView, meta: { requiresAuth: true, title: 'Espacio' } },
    { path: '/settings', name: 'settings', component: SettingsView, meta: { requiresAuth: true, title: 'Ajustes' } },
    { path: '/profile', redirect: '/settings' },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
  ]
});

router.beforeEach(async to => {
  const userStore = useUserStore();

  await useAuth().initialize();

  const isAuthenticated = userStore.user !== null || userStore.isGuestMode;

  if (to.meta.requiresAuth && !isAuthenticated) return '/auth';
  if (to.meta.requiresGuest && isAuthenticated) return '/dashboard';
});

router.afterEach(to => {
  document.title = to.meta.title ? `${to.meta.title} · Cuadra` : 'Cuadra';
});

export default router;
