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
