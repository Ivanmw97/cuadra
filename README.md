# 💸 Financial Manager

> **v1.4.0**

A modern web application to track your personal finances, monitor spending, and stay on top of your budget.  
Built with Vue 3, TypeScript, and Vite for speed, simplicity, and scalability.

GitHub Pages: https://ivanmw97.github.io/financial-manager

---

## ✨ Features

- Dashboard with real-time financial overview
- Add, edit, and delete transactions
- Budget management with goals and limits
- Monthly tracking with categorized summaries
- Visual charts and statistics
- User profile management (name, currency, avatar, password)
- Multi-currency support — currency updates reflect across the whole app
- Mobile-responsive layout with animated sidebar
- Firebase integration (Auth, Firestore, offline cache)

---

## 🧰 Tech Stack

- Vue 3 + Vite
- TypeScript
- Tailwind CSS
- Pinia (state management)
- Firebase (Auth + Firestore)
- Vitest + ESLint (testing & linting)

---

## 🚀 Getting Started

1. **Clone the repo**:
   
   ```bash
   git clone https://github.com/Ivanmw97/financial-manager.git
   cd financial-manager
   ```
2. **Install dependencies**:
   
   ```bash
   make install
   ```
3. **Run the app**:
   
   ```bash
   make dev
   ```

   Comandos disponibles (`make help`):

   - `make help`: Muestra esta ayuda
   - `make install`: Instala las dependencias
   - `make dev`: Arranca el servidor de desarrollo
   - `make build`: Comprueba tipos y genera dist/
   - `make preview`: Sirve dist/ en local
   - `make test`: Ejecuta los tests una vez
   - `make test-watch`: Tests en modo vigilancia
   - `make cov`: Tests con informe de cobertura
   - `make lint`: Revisa el código con ESLint
   - `make fix`: Corrige lo que ESLint pueda arreglar solo
   - `make types`: Comprueba los tipos con vue-tsc
   - `make check`: Tipos + lint + tests (antes de commitear)
   - `make deploy`: Publica dist/ en gh-pages
   - `make clean`: Borra dist/ y coverage/

---

## 🗂️ Project structure

```
src/
  app/        App shell: App.vue, main.ts, router, sidebar, notifications, useAppData
  shared/     ui/ composables/ lib/ data/ session/ types/ styles/ testing/
  features/   auth dashboard transactions accounts budgets goals debts recurring
              categories import spaces stats settings
```

Each feature owns its views, components, store, services, composables and tests (`__tests__/`), and exposes only what other features need through its `index.ts`.

Dependency rules, enforced by `make lint`:

- A feature imports another feature only through `@/features/<name>` (its `index.ts`).
- `shared` never imports from `features` or `app`; features never import from `app`.
- Code used by one feature lives inside it; code used by several goes to `shared`.
- Ten circular pairs between features already existed when the structure was introduced; they are listed in `eslint.boundaries.js` as debt to reduce, and new ones fail the lint.

More detail in `documentacion/estructura.md`.

---

## 🌳 Branch Strategy

This project uses a simplified Git flow:

| Branch    | Purpose                          |
|-----------|----------------------------------|
| develop   | Active development branch        |
| release   | Production-ready, auto-deployed  |

All changes are pushed or merged into `develop` and promoted to `release` via pull requests when stable.

---

## 🧪 CI/CD & Deployment

- All pull requests run CI checks (type-check, lint, test)
- On successful push or PR to `release`, the app is built and automatically deployed to GitHub Pages

URL: https://ivanmw97.github.io/financial-manager

---

## 🤝 Contributing

Contributions are welcome!  
Fork this repo, create a feature branch, and submit a pull request.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
