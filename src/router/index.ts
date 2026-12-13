import { createRouter, createWebHistory } from 'vue-router';
import { watch } from 'vue';
import Dashboard from '../views/Dashboard.vue';
import Transactions from '../views/Transactions.vue';
import Stats from '../views/Stats.vue';
import Budgets from '../views/Budgets.vue';
import Auth from '../views/Auth.vue';
import ResetPassword from '../views/ResetPassword.vue';
import { useUserStore } from '../store/user';

// GitHub Pages redirect support using spa-github-pages (preserve query + hash)
const rawRedirect = window.location.search;
if (rawRedirect.startsWith('?/')) {
  const redirectPath = rawRedirect.slice(2); // remove "?/"
  const newUrl = `${import.meta.env.BASE_URL}${redirectPath}`;
  window.history.replaceState(null, '', newUrl);
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL || '/gestor-gastos/'),
  routes: [
    {
      path: '/',
      // Firebase email links land on the app root with mode/oobCode in the query
      redirect: to => (to.query.oobCode ? { path: '/reset-password', query: to.query } : '/auth')
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      component: ResetPassword
    },
    {
      path: '/auth',
      name: 'auth',
      component: Auth,
      meta: { requiresGuest: true }
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: Dashboard,
      meta: { requiresAuth: true }
    },
    {
      path: '/transactions',
      name: 'transactions',
      component: Transactions,
      meta: { requiresAuth: true }
    },
    {
      path: '/stats',
      name: 'stats',
      component: Stats,
      meta: { requiresAuth: true }
    },
    {
      path: '/budgets',
      name: 'budgets',
      component: Budgets,
      meta: { requiresAuth: true }
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/Profile.vue'),
      meta: { requiresAuth: true }
    },
    // Catch-all route
    {
      path: '/:pathMatch(.*)*',
      redirect: '/dashboard'
    }
  ]
});

// Navigation guard
router.beforeEach(async (to, _, next) => {
  const userStore = useUserStore();

  // If not yet initialized (first load), initialize once
  if (userStore.isLoading) {
    await new Promise<void>((resolve) => {
      const stop = watch(
        () => userStore.isLoading,
        (loading) => {
          if (!loading) {
            stop();
            resolve();
          }
        }
      );
    });
  }
  
  const isAuthenticated = userStore.user !== null || userStore.isGuestMode;
  
  // Routes that require authentication
  if (to.meta.requiresAuth && !isAuthenticated) {
    next('/auth');
  } 
  // Routes that require guest (non-authenticated)
  else if (to.meta.requiresGuest && isAuthenticated) {
    next('/dashboard');
  } 
  else {
    next();
  }
});

export default router;