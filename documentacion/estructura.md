# Estructura por funciones: reparto archivo por archivo

Estado: **propuesta de la fase 2, paso 1. No se ha movido nada.** Espero tu visto bueno (y tus decisiones de la sección 3) antes de mover un solo archivo.

Base del análisis: grafo de imports real de `src/` (140 archivos de código, 26 de tests) sobre `feat/redesign`, calculado sin ejecutar nada de la app.

## 1. Estructura y reglas

```
src/
  app/        App.vue, main.ts, router, Splash, Onboarding, menú, avisos, Resumen
  shared/     ui/  composables/  lib/  data/  types/  styles/  testing/
  features/   auth  transactions  accounts  budgets  goals  debts  recurring
              categories  import  spaces  stats  settings
                └─ cada una: views/ components/ store/ services/ composables/ lib/ __tests__/ index.ts
```

- Una función solo importa de otra por su `index.ts`. Dentro de la función, rutas relativas.
- `shared` no importa de `features` ni de `app`. Las funciones no importan de `app`. `app` puede importar de todo.
- Lo que usa una sola función va dentro; lo que usan varias va a `shared` (salvo que dependa de un store: ver casos dudosos).
- Los nombres de archivo no cambian; solo cambian las rutas. Se importan entre capas con el alias `@/` (ya existe en `vite.config.ts` y `tsconfig`), y con rutas relativas dentro de cada función.
- Las vistas se exportan desde el `index.ts` como carga diferida (`() => import(...)`), para que el router siga dividiendo el código y el bundle no empeore.

## 2. Lo que dice el grafo

Con este reparto salen **2 violaciones y 10 pares de funciones que se importan entre sí**:

- **Violaciones directas** (dependencias de `shared` hacia `auth`): `shared/data/index.ts` (elige repositorio de invitado o de cuenta) y `shared/composables/useProfile.ts` leen `store/user.ts`.
- **Pares circulares** (A importa de B y B de A, siempre a través de stores o composables, por lo que he visto en el código, solo dentro de funciones y plantillas, no al evaluar el módulo):
  `transactions ↔ spaces`, `transactions ↔ accounts`, `transactions ↔ debts`, `transactions ↔ categories`, `transactions ↔ import`, `accounts ↔ debts`, `accounts ↔ recurring`, `budgets ↔ categories`, `categories ↔ recurring`, `categories ↔ import`.
  Además `auth ↔ spaces` y `auth ↔ transactions`, que desaparecen con la división del store de usuario (§3.1).
- Causa: el dominio está muy acoplado (casi todo se apoya en movimientos y categorías) y varias pantallas componen stores de otras funciones (p. ej. `Accounts.vue` usa los de deudas, fijos y movimientos para traspasos y borrados). Mover rutas no lo deshace.

## 3. Decisiones que necesito de ti

### 3.1 Store de usuario (la violación `shared → auth`)
`store/user.ts` junta dos cosas: el **estado de sesión** (`user`, `isGuestMode`), que leen casi todos, y las **acciones** (entrar, salir…), que reinician todos los stores.
- **Propuesta (recomendada):** un commit previo, sin cambio de comportamiento y con el test `user.test.ts` que ya existe: el estado pasa a `shared/session/user.ts` (store `user`, mismo nombre) y las acciones que reinician stores se quedan en `features/auth`. Así `shared` y las funciones leen la sesión sin depender de `auth`, y desaparecen `auth ↔ spaces` y `auth ↔ transactions`.
- Alternativa: dejar `store/user.ts` entero en `shared` y que `auth` no pueda reiniciar stores (exige cambiar cómo se reinician: más lógica).
- Es el único cambio de código previo que pido. El resto son rutas.

### 3.2 Pares circulares
- **Propuesta (recomendada):** aceptarlos y dejarlos **declarados** en la configuración del lint (lista cerrada de pares permitidos). Solo se permite importar por `index.ts`, y esos módulos solo se usan dentro de funciones y plantillas, nunca al evaluar el módulo, así que no hay riesgo de orden de carga. Si aparece un par nuevo, el lint falla.
- Alternativa: romper los pares, lo que obliga a extraer componentes y mover lógica (p. ej. separar de `TransactionForm` y `QuickAdd` las secciones de espacios, o inyectar el guardado en `ImportStatement`). Es refactor de lógica, fuera de «solo rutas y nombres».

### 3.3 Resumen (`views/Dashboard.vue`)
Compone casi todo (saldo, presupuestos, metas, tarjetas, espacios, gráficos) y no encaja en ninguna función.
- **Propuesta:** `app/views/Dashboard.vue` junto con `useDashboardLayout`. Es lo que menos dependencias cruza.
- Alternativa: una función nueva `dashboard` (la añadirías a tu lista de 12).

### 3.4 `useAppData` (cargar todos los stores)
La usan `App.vue` y `DataSection` (restaurar/borrar). Si va a `app`, `settings` dependería de `app`.
- **Propuesta:** `features/settings/composables/useAppData.ts`, y `app` la importa de `settings`.
- Alternativa: `DataSection` y sus `lib` (backup, restore, wipe) a `app/`.

### 3.5 Otros casos dudosos (marcados con ⚠ en las tablas)
- `lib/summary.ts` y `lib/accounts.ts` van a `shared/lib` por la regla (los usan 4 funciones y `app`); la alternativa es dejarlos en `transactions` y `accounts`.
- `ScopeFilter` y `useScope` van a `transactions` (los usan stats, settings y app).
- `PaymentFromMember` y `useSharedRecord` van a `spaces` (puente con transactions).
- `AccountSetup`, `Onboarding`, `useOnboarding`, `Sidebar`, `UserProfile`, campana y `useNotifications` van a `app` por depender de muchas funciones.
- `CategoriesSection` (pantalla de Ajustes) va a `categories`, no a `settings`.
- `useCurrency.ts` **no lo importa nadie**: propongo borrarlo (tu decisión; no lo borro en la migración).
- `main.ts` se mueve a `app/`, y hay que cambiar la ruta en `index.html` (`/src/main.ts` → `/src/app/main.ts`).
- Todos los tipos de dominio van a `shared/types` (los necesita `shared/data` para los repositorios), salvo `Space`, que solo usa `spaces`.
- Lint: propongo **no añadir dependencias**. `no-restricted-imports` por carpeta en `eslint.config.js` basta: prohibir `@/features/*/*` (todo lo que no sea el `index`), `@/app/**` desde `shared` y desde las funciones, y `@/features/**` desde `shared`. Si prefieres `eslint-plugin-boundaries` (más legible, pero dependencia nueva), te aviso antes de instalarlo.

## 4. Qué exporta cada `index.ts` (lo que otras funciones necesitan)

Sale de los imports actuales entre capas:

| Función | Exporta |
|---|---|
| `accounts` | `useAccountStore`, `useAccountChoice`, `useAccountView`, vista Cuentas (lazy) |
| `auth` | acciones de sesión, `authService`, vistas Entrar y Nueva contraseña (lazy) |
| `budgets` | `useBudgetStore`, `lib/budgets`, vista Presupuestos (lazy) |
| `categories` | `useCategoryStore`, `useCategoryRuleStore`, `CategoriesSection` |
| `debts` | `useDebtStore`, `usePayWith`, `lib/statements`, vista Deudas (lazy) |
| `goals` | `useGoalStore`, vista Ahorros (lazy) |
| `import` | `ImportStatement`, `lib/statementImport` |
| `recurring` | `useRecurringStore`, vista Gastos fijos (lazy) |
| `settings` | `useAppData`, vista Ajustes (lazy) |
| `spaces` | `useSpaceStore`, `useSharedRecord`, `PaymentFromMember`, `lib/split`, vistas Espacios y Espacio (lazy) |
| `stats` | vista Estadísticas (lazy) |
| `transactions` | `useTransactionStore`, `TransactionForm`, `QuickAdd`, `ScopeFilter`, `useScope`, `lib/export`, vista Movimientos (lazy) |

## 5. Reparto archivo por archivo

⚠ = caso dudoso (ver §3). Sin marca = evidente.

### app/  (16 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `App.vue` | `app/App.vue` |  |
| `components/AccountSetup.vue` | `app/components/AccountSetup.vue` | ⚠ Pregunta de primer uso («¿Cuánto tienes ahora?»): va con Onboarding en app, no con accounts, porque comparte useOnboarding. |
| `components/NotificationBell.vue` | `app/components/NotificationBell.vue` | ⚠ Centro de avisos: junta espacios, presupuestos, fijos y tarjetas ⇒ app. |
| `components/Onboarding.vue` | `app/components/Onboarding.vue` |  |
| `components/PaymentNotices.vue` | `app/components/PaymentNotices.vue` | ⚠ Solo lo usa la campana y depende de useNotifications ⇒ app (no spaces). |
| `components/Sidebar.vue` | `app/components/Sidebar.vue` |  |
| `components/SidebarItem.vue` | `app/components/SidebarItem.vue` |  |
| `components/Splash.vue` | `app/components/Splash.vue` |  |
| `components/UserProfile.vue` | `app/components/UserProfile.vue` | ⚠ Tarjeta de usuario del menú lateral ⇒ app, con Sidebar. |
| `composables/useDashboardLayout.ts` | `app/composables/useDashboardLayout.ts` | ⚠ Solo la usa Resumen: acompaña a Dashboard. |
| `composables/useNotifications.ts` | `app/composables/useNotifications.ts` | ⚠ Depende de 6 funciones ⇒ app. |
| `composables/useOnboarding.ts` | `app/composables/useOnboarding.ts` | ⚠ Depende de perfil, cuentas, categorías y movimientos; primer uso ⇒ app. |
| `main.ts` | `app/main.ts` | ⚠ Cambia la ruta de entrada en index.html (`/src/main.ts` → `/src/app/main.ts`). |
| `router/index.ts` | `app/router/index.ts` |  |
| `views/Dashboard.vue` | `app/views/Dashboard.vue` | ⚠ Pantalla que compone casi todas las funciones; no encaja en ninguna (ver §3.3). |
| `vite-env.d.ts` | `app/vite-env.d.ts` |  |

### shared/  (61 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `composables/useCountUp.ts` | `shared/composables/useCountUp.ts` |  |
| `composables/useCurrency.ts` | `shared/composables/useCurrency.ts` | ⚠ Código muerto: nadie lo importa. Propuesta: borrarlo (decisión tuya). |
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
| `services/auth.ts` | `features/auth/services/auth.ts` |  |
| `store/user.ts` | `features/auth/store/user.ts` | ⚠ Mezcla estado de sesión (lo leen repositories, useProfile, spaces, formularios) con acciones que reinician todos los stores. Propuesta: dividir (ver §3.1). |
| `views/Auth.vue` | `features/auth/views/Auth.vue` |  |
| `views/ResetPassword.vue` | `features/auth/views/ResetPassword.vue` |  |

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

### features/settings/  (12 archivos)

| Hoy (`src/…`) | Destino (`src/…`) | Nota |
|---|---|---|
| `components/settings/AboutSection.vue` | `features/settings/components/AboutSection.vue` |  |
| `components/settings/AppearanceSection.vue` | `features/settings/components/AppearanceSection.vue` |  |
| `components/settings/DataSection.vue` | `features/settings/components/DataSection.vue` | ⚠ Copia/restaurar/borrar datos toca todos los stores ⇒ settings. |
| `components/settings/PreferencesSection.vue` | `features/settings/components/PreferencesSection.vue` |  |
| `components/settings/ProfileSection.vue` | `features/settings/components/ProfileSection.vue` |  |
| `components/settings/SecuritySection.vue` | `features/settings/components/SecuritySection.vue` |  |
| `composables/useAppData.ts` | `features/settings/composables/useAppData.ts` | ⚠ Orquesta la carga de todos los stores; la usan App y DataSection. En settings para que settings no dependa de app (ver §3.4). |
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
| `composables/useAppData.test.ts` | `features/settings/__tests__/useAppData.test.ts` | ⚠ Prueba recurring y sembrado a través de useAppData; se queda con useAppData. |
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
| `stores/seeding.test.ts` | `features/categories/__tests__/seeding.test.ts` | ⚠ Mezcla categorías y cuentas; se parte en dos archivos de test (categories y accounts) sin tocar su contenido. |
| `stores/sharedRecord.test.ts` | `features/spaces/__tests__/sharedRecord.test.ts` |  |
| `stores/spaces.test.ts` | `features/spaces/__tests__/spaces.test.ts` |  |
| `stores/transactions.test.ts` | `features/transactions/__tests__/transactions.test.ts` |  |
| `stores/user.test.ts` | `features/auth/__tests__/user.test.ts` | ⚠ Sigue a la división del store de usuario (§3.1). |

Archivos sin cambios de sitio: `index.html` (solo la ruta de `main.ts`), `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `public/`, `firestore.rules`.

## 6. Orden de la migración (cuando des el visto bueno)

1. (Si apruebas §3.1) Commit previo: dividir el store de usuario, sin cambiar comportamiento, con sus tests.
2. Crear `app/` y `shared/` y mover lo evidente (ui, lib, tipos, datos, estilos, composables compartidos). Un commit.
3. Funciones de pequeñas a grandes: `debts`, `goals`, `recurring`, `budgets`, `categories`, `import`, `stats`, `accounts`, `auth`, `settings`, `spaces`, `transactions`. Un commit por función, solo rutas y nombres, con sus tests; cada commit pasa tipos, lint y tests.
4. Configurar el lint de límites cuando estén todas dentro (antes fallaría).
5. Comprobar: sin carpetas vacías ni imports rotos, `vite build` correcto y bundle no peor que el actual (`index.js` 844 kB, 261 kB gzip; `useAccountView.js` 202 kB).
6. Actualizar `CLAUDE.md` y `README.md` con la estructura y las reglas.

Riesgo principal: los índices que reexportan vistas pueden anular la división de código si no se exportan de forma diferida; por eso las vistas salen como `() => import(...)` y el paso 5 compara el tamaño de cada chunk.
