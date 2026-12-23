# Reglas del proyecto

## Commits

- Nunca añadir a Claude como coautor: sin línea `Co-Authored-By`, sin `Generated with Claude Code` y sin enlaces `Claude-Session` en el mensaje del commit ni en el cuerpo de las PR.
- Formato del mensaje: `#ticket tipo(ámbito): mensaje`, con el código de ticket al principio y nunca al final entre paréntesis. Si no hay ticket, `tipo(ámbito): mensaje`.
- Antes de dar un commit por terminado, comprobar con `git log -1 --format=%B` que no contiene `Co-Authored-By`.

## Tests

- Ningún test ni comprobación puede llamar a servicios reales (Firebase incluido): solo fakes o repositorios en memoria.

## Diseño

- No cambiar pantallas, campos, textos ni flujos visibles sin preguntar antes.

## Código

- Comentarios solo cuando expliquen el porqué; nunca redundantes.

## Estructura

```
src/
  app/        App.vue, main.ts, router, menú lateral, avisos, useAppData
  shared/     ui/ composables/ lib/ data/ session/ types/ styles/ testing/
  features/   auth dashboard transactions accounts budgets goals debts recurring
              categories import spaces stats settings
                (cada una: views/ components/ store/ services/ composables/ lib/ __tests__/ index.ts)
```

- Una función solo importa de otra por su `index.ts` (`@/features/<función>`); dentro de la función, rutas relativas. Entre capas se usa el alias `@/`.
- `shared` no importa de `features` ni de `app`. Las funciones no importan de `app`.
- Lo que usa una sola función va dentro; lo que usan varias va a `shared`.
- Los tests van en el `__tests__` de su función (o de `shared`/`app`).
- Los límites los hace cumplir `eslint .` (`eslint.boundaries.js`): importaciones profundas, ciclos nuevos entre funciones y dependencias hacia `app` fallan. Los 10 pares circulares que ya existían están listados allí como deuda a reducir, no como norma: no se añaden pares nuevos.
- Antes de mover o crear módulos entre funciones, mira `documentacion/estructura.md`.
