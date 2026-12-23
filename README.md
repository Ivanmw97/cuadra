# Cuadra

Gestor de finanzas personales y compartidas: cuentas, tarjetas, movimientos, presupuestos y gastos de grupo en un solo sitio. Funciona como web en el navegador y se puede probar sin registrarse.

Web: https://ivanmw97.github.io/cuadra

---

## Qué puede hacer

- **Cuentas y tarjetas**, con saldo por cuenta y traspasos entre ellas que quedan anotados como tales en los movimientos.
- **Movimientos**: alta rápida, edición, filtros y categorías con reglas que se aprenden solas.
- **Presupuestos** por categoría, **metas** de ahorro, **deudas** y **gastos fijos** que se generan al vencer.
- **Estadísticas** por periodo y por cuenta, y un **resumen** con el estado del mes.
- **Importar** extractos bancarios en CSV y Norma 43.
- **Espacios compartidos** (piso, viaje) con saldos entre miembros e invitaciones.
- **Modo invitado**: los datos se guardan solo en el navegador, sin cuenta.
- **Acceso** con correo y contraseña, Google o enlace por correo, y restablecimiento de contraseña.
- **Copia de seguridad** en JSON, exportable y restaurable.

## Tecnología

Vue 3 (`<script setup>`), TypeScript, Vite, Pinia, Vue Router, Tailwind CSS 4 y Chart.js. Firebase Authentication y Firestore como backend. Tests con Vitest, lint con ESLint y tipos con vue-tsc.

Los importes se manejan siempre en céntimos enteros.

---

## Empezar

1. Clona el repositorio:

   ```bash
   git clone https://github.com/Ivanmw97/cuadra.git
   cd cuadra
   ```

2. Instala las dependencias:

   ```bash
   make install
   ```

3. Crea `.env` a partir de `.env.example` con los datos de tu proyecto de Firebase (son claves públicas de la app web; la seguridad la dan las reglas de Firestore):

   ```
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_APP_ID=
   ```

4. Arranca la app:

   ```bash
   make dev
   ```

### Comandos

`make help` muestra la lista completa:

| Comando | Qué hace |
|---|---|
| `make install` | Instala las dependencias |
| `make dev` | Servidor de desarrollo |
| `make build` | Comprueba tipos y genera `dist/` |
| `make preview` | Sirve `dist/` en local |
| `make test` | Tests una vez |
| `make test-watch` | Tests en modo vigilancia |
| `make cov` | Tests con cobertura |
| `make lint` | ESLint |
| `make fix` | ESLint con corrección automática |
| `make types` | Tipos con vue-tsc |
| `make check` | Tipos, lint y tests; úsalo antes de commitear |
| `make deploy` | Publica `dist/` en gh-pages |
| `make clean` | Borra `dist/` y `coverage/` |

---

## Estructura

```
src/
  app/        Arranque: App.vue, main.ts, router, menú lateral, notificaciones
  shared/     ui, composables, lib, data, session, types, styles, testing
  features/   auth, dashboard, transactions, accounts, budgets, goals, debts,
              recurring, categories, import, spaces, stats, settings
```

Cada función contiene sus vistas, componentes, store, servicios, composables y tests (`__tests__/`), y solo expone lo necesario a través de su `index.ts`.

Reglas de dependencia, que comprueba `make lint`:

- Una función solo importa de otra a través de `@/features/<nombre>`.
- `shared` no importa de `features` ni de `app`, y las funciones no importan de `app`.
- Lo que usa una sola función vive dentro de ella; lo que usan varias va a `shared`.
- Hay diez pares de funciones que se importan entre sí desde antes de esta estructura. Están listados en `eslint.boundaries.js` como deuda a reducir; cualquier par nuevo hace fallar el lint.

---

## Datos

- **Invitado**: `localStorage`, con claves `guest_<colección>`.
- **Cuenta**: `users/{uid}/<colección>` en Firestore.
- **Espacios**: `spaces/{id}` y su subcolección `expenses`.

Las reglas están en `firestore.rules`. El modelo de datos, la arquitectura y las propuestas pendientes están en `documentacion/`:

- `estructura.md`: reparto del código por funciones.
- `TECHNICAL_CONTEXT.md`: contexto técnico general.
- `propuesta-reglas.md`: cambios de reglas de Firestore propuestos y aún sin aplicar.
- `mejoras-pendientes.md`: mejoras detectadas que no se han hecho.

---

## Ramas y despliegue

| Rama | Uso |
|---|---|
| `develop` | Desarrollo activo |
| `release` | Versión publicada |

- `develop`: cada push ejecuta tipos, lint y tests (`ci.yml`), igual que las pull requests a `release`.
- `release`: cada push compila la app y la publica en GitHub Pages (`deploy.yml`).

La web se sirve bajo `/cuadra/`, así que la ruta base de Vite y del router es `/cuadra/`. Para que los enlaces profundos funcionen en GitHub Pages, `public/404.html` redirige a la SPA.

---

## Licencia

MIT. Consulta [LICENSE](LICENSE).
