# Financial Manager — Technical Context

> Intended audience: developers onboarding to this codebase.  
> Last updated: April 2026 | Version: 1.3.0

---

## 1. Project Overview

**Financial Manager** is a personal finance SPA (Single Page Application) that allows users to:

- Record and categorise income/expense transactions
- Define monthly spending budgets per category
- Visualise financial stats (totals, category breakdown, net savings)
- Operate in **Guest Mode** (localStorage only, no account required)
- Operate as an **Authenticated User** (data persisted in Firestore)

Deployed to **GitHub Pages**: `https://ivanmw97.github.io/financial-manager`

---

## 2. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Framework | Vue 3 (Composition API + `<script setup>`) | `^3.5.13` |
| Language | TypeScript | `~5.8.3` |
| Build tool | Vite | `^6.x` |
| State management | Pinia | `^3.0.0` |
| State persistence | pinia-plugin-persistedstate | `^4.2.0` |
| Routing | Vue Router | `^4.5.0` |
| Styling | Tailwind CSS | `^3.4.17` |
| Icons | lucide-vue-next | `^0.511.0` |
| Charts | Chart.js | `^4.4.9` |
| Backend / Auth | Firebase (Auth + Firestore, `firebase` SDK) | see `package.json` |
| Testing | Vitest + @vue/test-utils + jsdom | `^3.2.0` |
| Linting | ESLint 9 + eslint-plugin-vue + typescript-eslint | `^9.x` |
| CI/CD | GitHub Actions | — |
| Deploy | gh-pages | `^6.3.0` |

---

## 3. Project Structure

Organised by feature. Each feature owns its views, components, store, services, composables and tests, and exposes what other features need through its `index.ts`. Dependency rules and the file-by-file split are in `documentacion/estructura.md`; the rules are enforced by `eslint.boundaries.js`.

```
src/
├── app/                      # App shell (may import from anything)
│   ├── main.ts               # Bootstrap (Pinia + Router mount)
│   ├── App.vue               # Root component: layout, splash, data loading
│   ├── router/index.ts       # Vue Router config + navigation guards
│   ├── components/           # Sidebar, SidebarItem, UserProfile, NotificationBell, PaymentNotices, Splash
│   └── composables/          # useAppData (wires every store), useNotifications
├── shared/                   # Used by several features; never imports from features or app
│   ├── ui/                   # Generic components (AppButton, AppModal, charts…)
│   ├── composables/          # Toast, preferences, theme, profile, useDataReload…
│   ├── lib/                  # Money (cents), dates, errors, summaries…
│   ├── data/                 # Repositories (localStorage / Firestore), Firebase client, profile service
│   ├── session/user.ts       # Session state: user, guest mode
│   ├── types/                # Domain types
│   ├── styles/main.css       # Tailwind + design tokens
│   └── testing/              # In-memory repositories for tests
└── features/
    ├── auth/                 # Sign in / up, reset password, `useAuth` (session actions), `authService`
    ├── dashboard/            # Home (Resumen), onboarding and first-balance prompt
    ├── transactions/         # Store, list, forms, quick add, scope filter, CSV export
    ├── accounts/             # Accounts, transfers, account selector and per-account view
    ├── budgets/  goals/  debts/  recurring/  categories/  import/  spaces/  stats/  settings/
    │                         # each: views/ components/ store/ services/ composables/ lib/ __tests__/ index.ts
```

---

## 4. Data Model

### `Transaction`
```ts
interface Transaction {
  id: string;            // UUID (Firestore document id or crypto.randomUUID in guest mode)
  type: 'income' | 'expense';
  description: string;
  category: string;      // Free text; loosely matched against Budget.category
  amount: number;        // Always positive
  date: string;          // ISO date string: "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm:ssZ"
}
```

### `Budget`
```ts
interface Budget {
  id?: string;
  user_id?: string;
  category: string;       // Must match Transaction.category for spending calc
  budget_limit: number;   // Monthly spending cap for this category
  month?: string;         // "YYYY-MM" — the month this budget applies to
  created_at?: string;
}
```


### Firestore Data Model

| Path | Key Fields |
|---|---|
| `users/{uid}` | `email`, `first_name`, `last_name`, `currency`, `avatar_url` |
| `users/{uid}/transactions/{id}` | `type`, `amount`, `date`, `category`, `description` |
| `users/{uid}/budgets/{id}` | `category`, `budget_limit`, `month` |
| `users/{uid}/categories/{id}` | reserved, not used in the UI yet |

Security rules allow read/write only when `request.auth.uid == uid`. Data access goes through `Repository<T>` (`src/shared/data`): a localStorage implementation for guest mode and a Firestore one for signed-in users.

---|---|
| `transactions` | `id`, `user_id`, `type`, `amount`, `date`, `category`, `description` |
| `budgets` | `id`, `user_id`, `category`, `budget_limit`, `month` |
| `profiles` | `id` (= auth.users.id), `email`, `first_name`, `last_name`, `currency`, `theme` |
| `categories` | `id`, `user_id`, `name`, `type`, `color`, `icon` *(not yet used in UI)* |

Row Level Security (RLS) is enforced on all tables via `user_id = auth.uid()`.

---

## 5. Business Logic

### Authentication Flow

```
App mount (App.vue onMounted)
  └─ userStore.initialize()
       ├─ Check localStorage for 'guestMode' === 'true' → set isGuestMode = true
       └─ authService.onChange → set user when Firebase restores the session
           └─ if user OR isGuestMode → load transactions + budgets in parallel
```

Navigation guards in `src/app/router/index.ts` wait for `isLoading` to resolve before evaluating auth state. Routes are tagged with `meta.requiresAuth` or `meta.requiresGuest`.

### Guest Mode

- Users can bypass authentication entirely.
- All data is stored in `localStorage` under keys `guest_transactions` and `guest_budgets`.
- On sign-in, guest data is **not** migrated to the authenticated account — it is cleared.
- Guest mode state is persisted via `localStorage.setItem('guestMode', 'true')`.

### Dual Storage Strategy (Stores)

Every store action (`addTransaction`, `updateBudget`, `removeTransaction`, etc.) branches on `userStore.isGuestMode`:

```
isGuestMode === true  → read/write localStorage
isGuestMode === false → read/write Firestore under `users/{uid}` (requires userStore.user.id)
```

### Budget Spending Calculation

Spending per budget category is **not stored** — it is always computed at runtime:

```ts
spent = transactions
  .filter(t => t.type === 'expense' && t.category === budget.category && t.date.startsWith(currentMonth))
  .reduce((sum, t) => sum + t.amount, 0)
```

`budget_limit` and `spent` are combined into `BudgetWithSpent` objects in Dashboard and Budgets views via computed properties.

### Monthly Reset Behaviour

Budgets are **not deleted** at month end. The `currentMonth` state in `budgetStore` (format: `YYYY-MM`) acts as the filter. When `checkMonthlyReset()` is called and detects a new month, it reloads budgets. Spending naturally resets because the transaction filter only counts the current month's expenses.

### Password Reset Flow

`authService.sendPasswordReset` sends Firebase's reset email; the new password is set on Firebase's hosted page, so the app has no reset route.

---

## 6. State Management (Pinia Stores)

### `useUserStore` (`src/shared/session/user.ts`)
| State | Type | Description |
|---|---|---|
| `user` | `User \| null` | Firebase auth user mapped to `AppUser` |
| `isLoading` | `boolean` | True during async auth operations |
| `isGuestMode` | `boolean` | Whether running in offline guest mode |

Session actions (`initialize()`, `signIn()`, `signUp()`, `signOut()`, `setGuestMode()`) live in `useAuth` (`src/features/auth/composables/useAuth.ts`).

### `useTransactionStore` (`src/features/transactions/store/transactions.ts`)
| State | Type | Description |
|---|---|---|
| `transactions` | `Transaction[]` | Full list (current user or guest) |
| `isLoading` | `boolean` | True during fetches |

Getters: `getTransactionsByMonth(month)`, `availableMonths`, `currentMonthTransactions`.

### `useBudgetStore` (`src/features/budgets/store/budgets.ts`)
| State | Type | Description |
|---|---|---|
| `budgets` | `Budget[]` | All budgets for current user |
| `currentMonth` | `string` | `YYYY-MM` of the current month |
| `isLoading` | `boolean` | True during fetches |

### `useModalStore` (`store/modal.ts`)
Simple boolean store (`isOpen`) used for add-transaction modal visibility. Currently lightly used.

---

## 7. Routing

| Path | Component | Guard |
|---|---|---|
| `/` | — | Redirects to `/auth` |
| `/auth` | `features/auth/views/Auth.vue` | `requiresGuest` (redirects to `/dashboard` if already auth'd) |
| `/dashboard` | `features/dashboard/views/Dashboard.vue` | `requiresAuth` |
| `/transactions` | `features/transactions/views/Transactions.vue` | `requiresAuth` |
| `/budgets` | `features/budgets/views/Budgets.vue` | `requiresAuth` |
| `/stats` | `features/stats/views/Stats.vue` | `requiresAuth` |
| `/:pathMatch(.*)` | — | Redirects to `/dashboard` |

Router uses `createWebHistory` with base `/financial-manager/` (GitHub Pages subdirectory). A `404.html` in `/public` handles SPA deep-link redirects on GitHub Pages.

---

## 8. Environment Variables

| Variable | Required | Description |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | Yes | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | `<project>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase project id |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase web app id |

Copy `.env.example` to `.env` to get started. Variables are exposed to the client via Vite's `import.meta.env`.

> **Security note:** The Firebase web config is public by design. Data isolation is enforced by the Firestore security rules (owner-only access to `users/{uid}` and its subcollections).

---

## 9. CI/CD & Deployment

### Workflows (`.github/workflows/`)

| File | Trigger | Purpose |
|---|---|---|
| `ci-cd.yml` | Push/PR to `develop`, `release` | Type-check → Lint → Test (with coverage) → Build |
| `deploy.yml` | Push to `release` | Build + deploy to GitHub Pages via `gh-pages` |

### Branch Strategy
- `develop` — active development
- `release` — production-ready; triggers auto-deploy on push

---

## 10. Testing

```bash
npm run test              # Run all tests (watch mode)
npm run test:coverage     # Run with V8 coverage report
npm run test:ui           # Vitest UI
```

- Environment: `jsdom`
- Stores are tested against in-memory repositories (`vi.mock('@/shared/data', ...)`, helpers in `src/shared/testing`); tests never hit real services
- `useUserStore` is mocked to return `isGuestMode: true` by default in store tests
- `localStorage` is mocked manually per test file

Test files live in the `__tests__/` folder of the feature (or of `shared` / `app`) they cover.

---

## 11. Known Limitations & Future Work

| Area | Issue / Opportunity |
|---|---|
| `Stats.vue` | "Daily Spending Trend" chart is a placeholder (random bar heights, not real data) |
| `categories` table | Collection `users/{uid}/categories` is reserved but not wired to the UI — categories are currently free text strings in `Transaction` and `Budget`. Intended for a future feature letting users define custom categories with color and icon. |
| Profile doc | Created on sign-up, read in `UserProfile.vue`, but `currency` and `theme` preferences are not applied to the UI |
| Guest → Auth migration | Logging in from guest mode silently drops guest data instead of offering to import it |
| Error handling | No global error boundary; Failures are stored in the stores' `error` state; the UI does not show them yet |
| Chart.js | Imported as a dependency but only used in `Stats.vue` placeholder — real charts not implemented yet |
| `modal.ts` store | Exists but the add-transaction modal in `Transactions.vue` uses a local `ref` instead |
