# Estructura por funciones: reparto archivo por archivo

Estado: **migración hecha** (ver §7). Las decisiones de la sección 3 son definitivas. Las tablas de la sección 6 son el reparto de partida; el código actual es la referencia.

Base del análisis: grafo de imports real de `src/` sobre `feat/redesign`.

## 1. Estructura y reglas

```
src/
  app/        App.vue, main.ts, router, Splash, menú lateral, avisos, useAppData
  shared/     ui/  composables/  lib/  data/  session/  types/  styles/  testing/
  features/   auth  dashboard  transactions  accounts  budgets  goals  debts  recurring
              categories  import  spaces  stats  settings
                └─ cada una: views/ components/ store/ services/ composables/ lib/ __tests__/ index.ts
```

- Una función solo importa de otra por su `index.ts`. Dentro de la función, rutas relativas.
- `shared` no importa de `features` ni de `app`. Las funciones no importan de `app`. `app` puede importar de todo.
- Lo que usa una sola función va dentro; lo que usan varias va a `shared` (salvo que dependa de un store: ver casos dudosos).
- Los nombres de archivo no cambian; solo cambian las rutas. Entre capas se importa con el alias `@/` (existe en `vite.config.ts` y `tsconfig`; se añade también a `vitest.config.ts`) y dentro de cada función con rutas relativas.
- Las vistas se exportan desde el `index.ts` como carga diferida (`() => import(...)`), para que el router siga dividiendo el código.

## 2. Lo que dice el grafo

Con este reparto el análisis inicial encontró 2 dependencias prohibidas de `shared` hacia `auth` y 12 pares de funciones que se importan entre sí. Las dos primeras y dos de los pares (`auth ↔ spaces`, `auth ↔ transactions`) se resolvieron al separar el estado de sesión de sus acciones. Quedan los 10 pares de la sección 4.

## 3. Decisiones tomadas

1. **Store de usuario dividido** (commit previo, sin cambio de comportamiento). El estado (`user`, `isGuestMode`, `isLoading`) está en `shared/session/user.ts` y las acciones (entrar, salir, invitado, reiniciar stores) en `features/auth/composables/useAuth.ts`. Los componentes llaman a `useAuth()` en lugar de `userStore.signIn(...)`.
2. **Pares circulares aceptados como lista cerrada** (sección 4), declarada en la configuración del lint. **Es deuda a reducir, no una norma**: cualquier par nuevo hace fallar el lint.
3. **Resumen es una función propia**: `features/dashboard`. Como una función no puede importar de `app`, `Onboarding`, `AccountSetup` y `useOnboarding` (que solo monta Resumen) van dentro de `dashboard`, en vez de en `app`.
4. **`useAppData` va en `app/`**, porque cablea los stores de todas las funciones. Para que Ajustes (restaurar copia, borrar datos) pueda pedir la recarga sin importar de `app`, se añadió `shared/composables/useDataReload.ts`: la app registra cómo recargar y las funciones lo piden.
5. **`useCurrency.ts` borrado** (commit aparte): no lo referenciaba nada (ni `src`, ni tests, ni imports dinámicos).
6. Lint sin dependencias nuevas: `no-restricted-imports` por carpeta en `eslint.config.js`.

### Otros casos dudosos (marcados con ⚠ en las tablas)
- `lib/summary.ts` y `lib/accounts.ts` van a `shared/lib` por la regla (los usan varias funciones); la alternativa era dejarlos en `transactions` y `accounts`.
- `ScopeFilter` y `useScope` van a `transactions` (los usan stats, settings y dashboard).
- `PaymentFromMember` y `useSharedRecord` van a `spaces` (puente con transactions).
- `Sidebar`, `UserProfile`, campana de avisos y `useNotifications` van a `app` por depender de muchas funciones.
- `CategoriesSection` (pantalla de Ajustes) va a `categories`, no a `settings`.
- `main.ts` se mueve a `app/`, y se cambia la ruta en `index.html`.
- Todos los tipos de dominio van a `shared/types` (los necesita `shared/data` para los repositorios), salvo `Space`, que solo usa `spaces`.

## 4. Pares circulares aceptados (deuda a reducir)

Importaciones cruzadas en ambos sentidos, siempre a través de `index.ts`, usadas dentro de funciones y plantillas, no al evaluar el módulo. Son estos y ningún otro:

| Par | Por qué existe |
|---|---|
| `transactions ↔ spaces` | Los formularios de movimiento reparten con espacios; `useSharedRecord` crea movimientos personales |
| `transactions ↔ accounts` | Selector de cuenta en formularios; la vista de cuentas hace traspasos |
| `transactions ↔ debts` | «Pagar con» tarjeta en formularios; deudas escribe cargos |
| `transactions ↔ categories` | Todo movimiento lleva categoría; borrar una categoría reasigna movimientos |
| `transactions ↔ import` | Movimientos abre la importación; importar escribe movimientos |
| `accounts ↔ debts` | Cuentas muestra deudas; deudas elige cuenta de cargo |
| `accounts ↔ recurring` | Cuentas usa fijos al borrar; fijos elige cuenta |
| `budgets ↔ categories` | Presupuestos por categoría; borrar categoría limpia presupuestos |
| `categories ↔ recurring` | Igual con gastos fijos |
| `categories ↔ import` | `normalizeText` de la importación; la importación aprende categorías |

Cómo se hace cumplir: `eslint.boundaries.js` guarda esta lista (`ACCEPTED_PAIRS`) y un orden de abajo a arriba de las funciones (`ORDER`). Una función solo puede importar de las que tiene debajo y de sus pares aceptados; un par nuevo, una importación profunda (que no sea el `index.ts`) o una de `shared`/funciones hacia `app` hacen fallar `eslint .`.

Cómo reducirlos (no está hecho): extraer a `shared` las utilidades sueltas (`normalizeText`), sacar de `TransactionForm`/`QuickAdd` las secciones de espacios y de tarjeta a componentes de su función, e inyectar el guardado en `ImportStatement`.

## 5. Qué exporta cada `index.ts`

Generado al migrar a partir de los imports reales entre capas; las vistas salen como carga diferida.

| Función | Exporta |
|---|---|
| `accounts` | `useAccountStore`, `useAccountChoice`, `useAccountView`, `AccountsView` |
| `auth` | `useAuth`, `authService`, `AuthView`, `ResetPasswordView` |
| `budgets` | `useBudgetStore`, `budgetStatus`, `BudgetsView` |
| `categories` | `useCategoryStore`, `useCategoryRuleStore`, `CategoriesSection` |
| `dashboard` | `DashboardView` |
| `debts` | `useDebtStore`, `usePayWith`, `ACCOUNT`, `statementsFor`, `DebtsView` |
| `goals` | `useGoalStore`, `dueContributions`, `goalReachedMonth`, `SavingsView` |
| `import` | `ImportStatement`, `normalizeText` |
| `recurring` | `useRecurringStore`, `FixedView` |
| `settings` | `SettingsView` |
| `spaces` | `useSpaceStore`, `useSharedRecord`, `PaymentFromMember`, `balances`, `settlements`, `SpaceDetailView`, `SpacesView` |
| `stats` | `StatsView` |
| `transactions` | `useTransactionStore`, `TransactionForm`, `QuickAdd`, `ScopeFilter`, `useScope`, `SCOPE_OPTIONS`, `download`, `transactionsToCsv`, `TransactionsView` |

Los `index.ts` no tienen efectos al importarse. Para que importar un índice no arrastre sus componentes al chunk principal, `package.json` declara `"sideEffects": ["**/*.css"]`: así el tamaño del chunk principal se queda como antes de migrar.

## 6. Reparto archivo por archivo

⚠ = caso dudoso (ver §3). Sin marca = evidente.

### app/  (12 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `App.vue` | `app/App.vue` |  |
| `components/NotificationBell.vue` | `app/components/NotificationBell.vue` | ⚠ Centro de avisos: junta espacios, presupuestos, fijos y tarjetas ⇒ app. |
| `components/PaymentNotices.vue` | `app/components/PaymentNotices.vue` | ⚠ Solo lo usa la campana y depende de useNotifications ⇒ app (no spaces). |
| `components/Sidebar.vue` | `app/components/Sidebar.vue` |  |
| `components/SidebarItem.vue` | `app/components/SidebarItem.vue` |  |
| `components/Splash.vue` | `app/components/Splash.vue` |  |
| `components/UserProfile.vue` | `app/components/UserProfile.vue` | ⚠ Tarjeta de usuario del menú lateral ⇒ app, con Sidebar. |
| `composables/useAppData.ts` | `app/composables/useAppData.ts` | ⚠ Cablea los stores de todas las funciones ⇒ app (decisión tuya). Ajustes la pide por `shared/composables/useDataReload`. |
| `composables/useNotifications.ts` | `app/composables/useNotifications.ts` | ⚠ Depende de 6 funciones ⇒ app. |
| `main.ts` | `app/main.ts` | ⚠ Cambia la ruta de entrada en index.html (`/src/main.ts` → `/src/app/main.ts`). |
| `router/index.ts` | `app/router/index.ts` |  |
| `vite-env.d.ts` | `app/vite-env.d.ts` |  |

### shared/  (62 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `composables/useCountUp.ts` | `shared/composables/useCountUp.ts` |  |
| `composables/useDataReload.ts` | `shared/composables/useDataReload.ts` | Gancho para que las funciones pidan recargar datos sin importar `app`. |
| `composables/usePreferences.ts` | `shared/composables/usePreferences.ts` | Preferencias: shared (lo piden App, Sidebar, Ajustes, notificaciones). |
| `composables/useProfile.ts` | `shared/composables/useProfile.ts` | ⚠ Igual: usa el store de usuario (ver §3.1). |
| `composables/useSplash.ts` | `shared/composables/useSplash.ts` | Estado de la bienvenida; lo usa useCountUp (shared) ⇒ shared. |
| `composables/useTheme.ts` | `shared/composables/useTheme.ts` |  |
| `composables/useToast.ts` | `shared/composables/useToast.ts` |  |
| `lib/firebase.ts` | `shared/data/firebase.ts` | Cliente Firebase ⇒ shared/data. |
| `repositories/firestore.ts` | `shared/data/firestore.ts` |  |
| `repositories/index.ts` | `shared/data/index.ts` | ⚠ Lee el store de usuario para elegir invitado/cuenta: hoy shared depende de auth (ver §3.1). |
| `repositories/local.ts` | `shared/data/local.ts` |  |
| `services/profile.ts` | `shared/data/profile.ts` | ⚠ Perfil del usuario; lo usan useProfile y auth ⇒ shared/data. |
| `repositories/types.ts` | `shared/data/types.ts` |  |
| `lib/accounts.ts` | `shared/lib/accounts.ts` | ⚠ Cálculo de saldos usado por 4 funciones ⇒ shared por la regla; la alternativa es accounts. |
| `lib/artSets.ts` | `shared/lib/artSets.ts` |  |
| `lib/attempt.ts` | `shared/lib/attempt.ts` |  |
| `lib/avatars.ts` | `shared/lib/avatars.ts` | Avatar y perfil ⇒ shared. |
| `lib/banks.ts` | `shared/lib/banks.ts` | ⚠ Lista de bancos/prestamistas: accounts, debts y app ⇒ shared. |
| `lib/cardSkins.ts` | `shared/lib/cardSkins.ts` |  |
| `lib/chartTheme.ts` | `shared/lib/chartTheme.ts` |  |
| `lib/covers.ts` | `shared/lib/covers.ts` |  |
| `lib/dates.ts` | `shared/lib/dates.ts` |  |
| `lib/errors.ts` | `shared/lib/errors.ts` |  |
| `lib/icons.ts` | `shared/lib/icons.ts` |  |
| `lib/money.ts` | `shared/lib/money.ts` |  |
| `lib/objects.ts` | `shared/lib/objects.ts` | `withoutId`: utilidad ⇒ shared/lib. |
| `lib/summary.ts` | `shared/lib/summary.ts` | ⚠ Lógica de movimientos (isSpending, inMonth…) usada por 4 funciones y app ⇒ shared por la regla; la alternativa es transactions. |
| `store/user.ts` | `shared/session/user.ts` | Solo el estado de sesión (ya dividido en el commit previo). |
| `styles/main.css` | `shared/styles/main.css` |  |
| `types/Account.ts` | `shared/types/Account.ts` |  |
| `types/AppUser.ts` | `shared/types/AppUser.ts` |  |
| `types/Budget.ts` | `shared/types/Budget.ts` |  |
| `types/Category.ts` | `shared/types/Category.ts` |  |
| `types/CategoryRule.ts` | `shared/types/CategoryRule.ts` |  |
| `types/Debt.ts` | `shared/types/Debt.ts` |  |
| `types/Goal.ts` | `shared/types/Goal.ts` |  |
| `types/Profile.ts` | `shared/types/Profile.ts` |  |
| `types/Recurring.ts` | `shared/types/Recurring.ts` |  |
| `types/Transaction.ts` | `shared/types/Transaction.ts` |  |
| `components/ui/AnimatedMoney.vue` | `shared/ui/AnimatedMoney.vue` | Solo lo usa Resumen, pero es un componente de presentación genérico: se queda en shared/ui con el resto de ui/. |
| `components/ui/AppButton.vue` | `shared/ui/AppButton.vue` |  |
| `components/ui/AppCard.vue` | `shared/ui/AppCard.vue` |  |
| `components/ui/AppField.vue` | `shared/ui/AppField.vue` |  |
| `components/ui/AppModal.vue` | `shared/ui/AppModal.vue` |  |
| `components/ui/AppSelect.vue` | `shared/ui/AppSelect.vue` |  |
| `components/ui/Avatar.vue` | `shared/ui/Avatar.vue` |  |
| `components/ui/BrandLogo.vue` | `shared/ui/BrandLogo.vue` |  |
| `components/ui/CardArt.vue` | `shared/ui/CardArt.vue` | Lo usan debts, goals y spaces ⇒ shared. |
| `components/ui/CategoryDot.vue` | `shared/ui/CategoryDot.vue` |  |
| `components/ui/ChartCanvas.vue` | `shared/ui/ChartCanvas.vue` |  |
| `components/ui/Chip.vue` | `shared/ui/Chip.vue` |  |
| `components/ui/DonutChart.vue` | `shared/ui/DonutChart.vue` |  |
| `components/ui/EmptyState.vue` | `shared/ui/EmptyState.vue` |  |
| `components/ui/IconBadge.vue` | `shared/ui/IconBadge.vue` |  |
| `components/ui/IconPicker.vue` | `shared/ui/IconPicker.vue` |  |
| `components/ui/MonthPicker.vue` | `shared/ui/MonthPicker.vue` |  |
| `components/ui/PageHeader.vue` | `shared/ui/PageHeader.vue` |  |
| `components/ui/ProgressBar.vue` | `shared/ui/ProgressBar.vue` |  |
| `components/ui/Segmented.vue` | `shared/ui/Segmented.vue` |  |
| `components/ui/SkinPicker.vue` | `shared/ui/SkinPicker.vue` |  |
| `components/ui/Sparkline.vue` | `shared/ui/Sparkline.vue` |  |
| `components/ui/ToastHost.vue` | `shared/ui/ToastHost.vue` |  |

### features/auth/  (6 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/AuthShowcase.vue` | `features/auth/components/AuthShowcase.vue` |  |
| `components/ui/GoogleIcon.vue` | `features/auth/components/GoogleIcon.vue` | Solo lo usa Auth ⇒ auth. |
| `composables/useAuth.ts` | `features/auth/composables/useAuth.ts` | Acciones de sesión salidas de `store/user.ts` (commit previo). |
| `services/auth.ts` | `features/auth/services/auth.ts` |  |
| `views/Auth.vue` | `features/auth/views/Auth.vue` |  |
| `views/ResetPassword.vue` | `features/auth/views/ResetPassword.vue` |  |

### features/dashboard/  (5 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/AccountSetup.vue` | `features/dashboard/components/AccountSetup.vue` | ⚠ Igual que Onboarding. |
| `components/Onboarding.vue` | `features/dashboard/components/Onboarding.vue` | ⚠ Solo lo monta Resumen: al existir `dashboard`, va dentro (una función no puede importar de `app`). |
| `composables/useDashboardLayout.ts` | `features/dashboard/composables/useDashboardLayout.ts` | Solo la usa Resumen. |
| `composables/useOnboarding.ts` | `features/dashboard/composables/useOnboarding.ts` | ⚠ Igual que Onboarding. |
| `views/Dashboard.vue` | `features/dashboard/views/Dashboard.vue` | Resumen: función propia (decisión tuya). |

### features/transactions/  (8 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/QuickAdd.vue` | `features/transactions/components/QuickAdd.vue` |  |
| `components/ScopeFilter.vue` | `features/transactions/components/ScopeFilter.vue` | ⚠ Filtro Todo/Personal/Espacios: lo usan transactions, stats, app; toca spaces y transactions. Va a transactions. |
| `components/TransactionForm.vue` | `features/transactions/components/TransactionForm.vue` |  |
| `components/TransactionList.vue` | `features/transactions/components/TransactionList.vue` |  |
| `composables/useScope.ts` | `features/transactions/composables/useScope.ts` | ⚠ Igual; también lo usa settings (filtro por defecto). |
| `lib/export.ts` | `features/transactions/lib/export.ts` | ⚠ Mezcla `download` (genérico) y `transactionsToCsv`; se queda entera en transactions (no se parte archivo). |
| `store/transactions.ts` | `features/transactions/store/transactions.ts` |  |
| `views/Transactions.vue` | `features/transactions/views/Transactions.vue` |  |

### features/accounts/  (6 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/AccountCard.vue` | `features/accounts/components/AccountCard.vue` |  |
| `composables/useAccountChoice.ts` | `features/accounts/composables/useAccountChoice.ts` | ⚠ Selector de cuenta: lo usan 5 funciones, pero depende del store de accounts; accounts lo exporta. |
| `composables/useAccountView.ts` | `features/accounts/composables/useAccountView.ts` | ⚠ Vista «por cuenta» de Resumen y Estadísticas; se queda en accounts. |
| `lib/bankThemes.ts` | `features/accounts/lib/bankThemes.ts` |  |
| `store/accounts.ts` | `features/accounts/store/accounts.ts` |  |
| `views/Accounts.vue` | `features/accounts/views/Accounts.vue` |  |

### features/budgets/  (3 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `lib/budgets.ts` | `features/budgets/lib/budgets.ts` | Lo usan budgets y app ⇒ budgets. |
| `store/budgets.ts` | `features/budgets/store/budgets.ts` |  |
| `views/Budgets.vue` | `features/budgets/views/Budgets.vue` |  |

### features/goals/  (3 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `lib/goals.ts` | `features/goals/lib/goals.ts` |  |
| `store/goals.ts` | `features/goals/store/goals.ts` |  |
| `views/Savings.vue` | `features/goals/views/Savings.vue` |  |

### features/debts/  (4 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `composables/usePayWith.ts` | `features/debts/composables/usePayWith.ts` | ⚠ «Pagar con tarjeta o cuenta»: depende del store de debts (tarjetas) ⇒ debts. |
| `lib/statements.ts` | `features/debts/lib/statements.ts` | Cargos de tarjeta: solo debts y app ⇒ debts. |
| `store/debts.ts` | `features/debts/store/debts.ts` |  |
| `views/Debts.vue` | `features/debts/views/Debts.vue` |  |

### features/recurring/  (3 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `lib/recurring.ts` | `features/recurring/lib/recurring.ts` |  |
| `store/recurring.ts` | `features/recurring/store/recurring.ts` |  |
| `views/Fixed.vue` | `features/recurring/views/Fixed.vue` |  |

### features/categories/  (4 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/settings/CategoriesSection.vue` | `features/categories/components/CategoriesSection.vue` | ⚠ Pantalla de Ajustes que es de categories: va a categories y settings la importa. |
| `lib/defaults.ts` | `features/categories/lib/defaults.ts` | Categorías por defecto ⇒ categories. |
| `store/categories.ts` | `features/categories/store/categories.ts` |  |
| `store/categoryRules.ts` | `features/categories/store/categoryRules.ts` |  |

### features/import/  (2 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/ImportStatement.vue` | `features/import/components/ImportStatement.vue` | ⚠ Lo abren transactions y settings; escribe movimientos (par import↔transactions). |
| `lib/statementImport.ts` | `features/import/lib/statementImport.ts` | ⚠ `normalizeText` lo usa también categories (par categories↔import). |

### features/spaces/  (11 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/ExpenseForm.vue` | `features/spaces/components/ExpenseForm.vue` |  |
| `components/PaymentFromMember.vue` | `features/spaces/components/PaymentFromMember.vue` | ⚠ Lo usan los formularios de transactions; vive en spaces (par transactions↔spaces). |
| `components/SpacePeople.vue` | `features/spaces/components/SpacePeople.vue` |  |
| `composables/useSharedRecord.ts` | `features/spaces/composables/useSharedRecord.ts` | ⚠ Refleja gastos de espacio en movimientos personales: puente spaces↔transactions. Se queda en spaces. |
| `lib/spaceMonths.ts` | `features/spaces/lib/spaceMonths.ts` |  |
| `lib/split.ts` | `features/spaces/lib/split.ts` | Reparto de gastos: spaces y app ⇒ spaces. |
| `services/spaces.ts` | `features/spaces/services/spaces.ts` |  |
| `store/spaces.ts` | `features/spaces/store/spaces.ts` |  |
| `types/Space.ts` | `features/spaces/types/Space.ts` | Solo lo usan spaces. |
| `views/SpaceDetail.vue` | `features/spaces/views/SpaceDetail.vue` |  |
| `views/Spaces.vue` | `features/spaces/views/Spaces.vue` |  |

### features/stats/  (1 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `views/Stats.vue` | `features/stats/views/Stats.vue` |  |

### features/settings/  (11 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/settings/AboutSection.vue` | `features/settings/components/AboutSection.vue` |  |
| `components/settings/AppearanceSection.vue` | `features/settings/components/AppearanceSection.vue` |  |
| `components/settings/DataSection.vue` | `features/settings/components/DataSection.vue` | ⚠ Copia/restaurar/borrar datos toca todos los stores ⇒ settings. |
| `components/settings/PreferencesSection.vue` | `features/settings/components/PreferencesSection.vue` |  |
| `components/settings/ProfileSection.vue` | `features/settings/components/ProfileSection.vue` |  |
| `components/settings/SecuritySection.vue` | `features/settings/components/SecuritySection.vue` |  |
| `lib/avatar.ts` | `features/settings/lib/avatar.ts` | Solo lo usa ProfileSection ⇒ settings. |
| `lib/backup.ts` | `features/settings/lib/backup.ts` | Solo la usa DataSection ⇒ settings. |
| `lib/restore.ts` | `features/settings/lib/restore.ts` | Solo la usa DataSection ⇒ settings. |
| `lib/wipe.ts` | `features/settings/lib/wipe.ts` | Solo la usa DataSection ⇒ settings. |
| `views/Settings.vue` | `features/settings/views/Settings.vue` |  |

### Tests

Cada test se va con el código que prueba; los de varias funciones o de utilidades van a `shared`.

| Hoy (`src/__tests__/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/DataSection.test.ts` | `features/settings/__tests__/DataSection.test.ts` |  |
| `components/ResetPassword.test.ts` | `features/auth/__tests__/ResetPassword.test.ts` |  |
| `components/Sidebar.test.ts` | `app/__tests__/Sidebar.test.ts` |  |
| `components/SpaceDetail.test.ts` | `features/spaces/__tests__/SpaceDetail.test.ts` |  |
| `composables/useAppData.test.ts` | `app/__tests__/useAppData.test.ts` | Va con `useAppData`. |
| `composables/useDataReload.test.ts` | `shared/composables/__tests__/useDataReload.test.ts` | Nuevo. |
| `helpers/inMemoryRepositories.ts` | `shared/testing/inMemoryRepositories.ts` | ⚠ Lo usan tests de varias funciones; shared/testing. |
| `helpers/mockRepositories.ts` | `shared/testing/mockRepositories.ts` |  |
| `lib/accounts.test.ts` | `shared/lib/__tests__/accounts.test.ts` |  |
| `lib/dates.test.ts` | `shared/lib/__tests__/dates.test.ts` |  |
| `lib/errors.test.ts` | `shared/lib/__tests__/errors.test.ts` |  |
| `lib/money.test.ts` | `shared/lib/__tests__/money.test.ts` |  |
| `lib/recurring.test.ts` | `features/recurring/__tests__/recurring.lib.test.ts` | Se renombra para no chocar con stores/recurring.test.ts. |
| `lib/restore.test.ts` | `features/settings/__tests__/restore.test.ts` |  |
| `lib/split.test.ts` | `features/spaces/__tests__/split.test.ts` |  |
| `lib/statementImport.test.ts` | `features/import/__tests__/statementImport.test.ts` |  |
| `lib/statements.test.ts` | `features/debts/__tests__/statements.test.ts` |  |
| `lib/summary.test.ts` | `shared/lib/__tests__/summary.test.ts` |  |
| `repositories/local.test.ts` | `shared/data/__tests__/local.test.ts` |  |
| `stores/budgets.test.ts` | `features/budgets/__tests__/budgets.test.ts` |  |
| `stores/categories.test.ts` | `features/categories/__tests__/categories.test.ts` |  |
| `stores/recurring.test.ts` | `features/recurring/__tests__/recurring.test.ts` |  |
| `stores/seeding.test.ts` | `features/categories/__tests__/seeding.test.ts` | Se partió en dos: la parte de cuentas está en `features/accounts/__tests__/seeding.test.ts`. |
| `stores/sharedRecord.test.ts` | `features/spaces/__tests__/sharedRecord.test.ts` |  |
| `stores/spaces.test.ts` | `features/spaces/__tests__/spaces.test.ts` |  |
| `stores/transactions.test.ts` | `features/transactions/__tests__/transactions.test.ts` |  |
| `stores/user.test.ts` | `features/auth/__tests__/useAuth.test.ts` | Prueba las acciones de `useAuth`; se renombra. |

Archivos sin cambios de sitio: `index.html` (solo la ruta de `main.ts`), `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `public/`, `firestore.rules`.

## 7. Orden de la migración

1. Hecho: dividir el store de usuario; registrar la recarga de datos; borrar `useCurrency`; separar tests que cruzaban funciones.
2. Hecho: crear `app/` y `shared/` y mover lo evidente (ui, lib, tipos, datos, sesión, estilos, composables compartidos). Un commit.
3. Hecho: funciones de pequeñas a grandes: `debts`, `goals`, `recurring`, `budgets`, `categories`, `import`, `stats`, `dashboard`, `accounts`, `auth`, `settings`, `spaces`, `transactions`. Un commit por función, solo rutas y nombres, con sus tests; cada commit pasa tipos, lint y tests.
4. Hecho: lint de límites con la lista cerrada de pares de la sección 4 (`eslint.boundaries.js`).
5. Hecho: comprobado (sin carpetas vacías ni imports rotos; `vite build` correcto; chunk principal 844,3 kB / 262,0 kB gzip frente a 844,0 / 261,5 antes). Se vio: sin carpetas vacías ni imports rotos, `vite build` correcto y bundle no peor que el actual (`index.js` 844 kB, 261 kB gzip; `useAccountView.js` 202 kB).
6. Hecho: `CLAUDE.md` y `README.md` describen la estructura y las reglas.

Dos dependencias que rompían los límites se quitaron por el camino, sin cambiar comportamiento: `Spaces.vue` pide salir del modo invitado con `userStore.leaveGuestMode()` (acción nueva del store de sesión, que `useAuth.setGuestMode(false)` reutiliza) y el test de `budgetStatus` salió de `shared`.

Riesgo principal: los índices que reexportan vistas pueden anular la división de código si no se exportan de forma diferida; por eso las vistas salen como `() => import(...)` y el paso 5 compara el tamaño de cada chunk.
