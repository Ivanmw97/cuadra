# Propuesta de cambios en `firestore.rules`

Estado: **propuesta, no aplicada**. `firestore.rules` no se ha tocado. Las reglas de abajo se probaron con el emulador de Firestore (7 casos, 0 fallos) contra los abusos que describe la auditoría; hace falta tu permiso explícito para publicarlas.

## 1. Bloqueante B5: invitaciones sin correo verificado

**Problema.** `invitedEmail()` compara `request.auth.token.email` con `invitedEmails` sin exigir `email_verified` (`firestore.rules:18-22`). El alta con contraseña no verifica el correo, así que quien se registre antes con el correo de un invitado entra en el espacio y lee sus gastos.

**Solución en reglas.** Exigir `request.auth.token.email_verified == true` en `verifiedEmail()` e `invited()` (abajo). Google y el enlace por correo ya llegan con el correo verificado.

**Solución en el cliente.**
- Hecho (commit "pedir la verificación del correo al crear la cuenta"): `AppUser.emailVerified` y envío del correo de verificación al crear la cuenta con contraseña (`src/store/user.ts`, `src/services/auth.ts`). No cambia pantallas.
- **Pendiente de tu OK (visible):** un aviso para quien tenga el correo sin verificar («Verifica tu correo para ver tus invitaciones», con botón «Reenviar») y que, tras verificar, se refresque el token (`user.getIdToken(true)`) sin cerrar sesión. Propuesta: tarjeta discreta en Ajustes › Seguridad y en Espacios cuando haya invitaciones sin poder aceptar.

**Orden de despliegue (para no dejar a nadie fuera).**
1. Publicar el cliente con el envío de verificación (ya hecho en la rama).
2. Cambiar la plantilla «Verificación de correo» en Firebase Authentication para que su URL de acción apunte a `https://ivanmw97.github.io/financial-manager/` (o la que corresponda) y probarla.
3. Cuentas con contraseña ya existentes que no estén verificadas: enviarles la verificación al próximo inicio de sesión (decisión tuya).
4. Publicar las reglas.

## 2. Importante I1: espacios demasiado permisivos

Con las reglas actuales, un miembro puede hacerse dueño, expulsar al dueño, añadir UIDs arbitrarios, y cualquier miembro puede guardar gastos con importes negativos o repartos de personas ajenas; un invitado puede reescribir `invitedEmails` y la ficha de otros miembros al aceptar.

Las reglas propuestas:
- **Crear**: forma estricta (solo las claves conocidas), nombre de 1 a 80 caracteres, `invitedEmails` vacío (se invita después).
- **Miembro**: solo cambia `name`, `skin`, `icon`, `kind`, `invitedEmails` (máximo 20), o se quita **a sí mismo** de `memberIds`. Nunca añade miembros ni expulsa a otros. Solo el dueño cambia `ownerId`, y a alguien que sea miembro (así el dueño puede irse transfiriendo el espacio, como hace `spacesService.leave`).
- **Invitado verificado**: rechazar (solo quita su correo) o aceptar (se añade **solo a sí mismo**, con su propia ficha en `members`, y consume su invitación). No puede tocar `ownerId` ni fichas ajenas.
- **Borrar espacio**: solo el dueño (igual que ahora).
- **Gastos**: leer y escribir los miembros (igual que ahora), pero validados: solo las claves del modelo, `amountCents` entero positivo, `paidBy` y las claves de `split` deben ser miembros, `status` válido, descripción ≤ 200.

Lo que **no** se puede validar en reglas: que `split` sume `amountCents` (no hay forma de sumar los valores de un mapa), ni que el pagador sea quien escribe. Cualquier miembro seguirá pudiendo editar o borrar gastos de otro miembro: es necesario para que el receptor acepte un pago (`payment.state`). Si quieres limitarlo, hay que modelar quién puede cambiar qué campo; dime y lo detallo.

Compatibilidad con el código actual (`src/services/spaces.ts`): crear, `setLook`, `leave`, `invite`/`cancelInvite`, `accept`/`decline`, añadir/editar/borrar gastos y borrar espacio encajan con estas reglas. Los espacios antiguos sin `kind` siguen funcionando. Un espacio con gastos antiguos inválidos (p. ej. importes ≤ 0) no podrá reescribirse hasta corregirlos.

## 3. Reglas propuestas completas

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Datos personales: solo su dueño.
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    match /spaces/{spaceId} {
      function signedIn() {
        return request.auth != null;
      }
      // Una invitación solo vale para quien ha demostrado que el correo es suyo.
      function verifiedEmail() {
        return signedIn()
          && request.auth.token.email != null
          && request.auth.token.email_verified == true;
      }
      function isMember() {
        return signedIn() && request.auth.uid in resource.data.memberIds;
      }
      function invited() {
        return verifiedEmail() && request.auth.token.email.lower() in resource.data.invitedEmails;
      }
      function changed() {
        return request.resource.data.diff(resource.data).affectedKeys();
      }
      function myEmail() {
        return request.auth.token.email.lower();
      }

      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['name', 'ownerId', 'memberIds', 'members', 'invitedEmails', 'skin', 'icon', 'kind'])
        && request.resource.data.name is string
        && request.resource.data.name.size() > 0 && request.resource.data.name.size() <= 80
        && request.resource.data.ownerId == request.auth.uid
        && request.resource.data.memberIds == [request.auth.uid]
        && request.resource.data.members.keys().hasOnly([request.auth.uid])
        && request.resource.data.invitedEmails.size() == 0;

      allow read: if isMember() || invited();

      allow update: if
        // Un miembro cambia el aspecto, invita o cancela invitaciones, o se va él mismo; nunca añade miembros ni toca al dueño de otro.
        (isMember()
          && changed().hasOnly(['name', 'skin', 'icon', 'kind', 'invitedEmails', 'memberIds', 'ownerId'])
          && request.resource.data.invitedEmails.size() <= 20
          && (!changed().hasAny(['memberIds'])
              || request.resource.data.memberIds.toSet() == resource.data.memberIds.toSet().difference([request.auth.uid].toSet()))
          && (!changed().hasAny(['ownerId'])
              || (resource.data.ownerId == request.auth.uid
                  && request.resource.data.ownerId in request.resource.data.memberIds)))
        // Quien tiene una invitación pendiente puede rechazarla...
        || (invited()
          && changed().hasOnly(['invitedEmails'])
          && request.resource.data.invitedEmails.toSet() == resource.data.invitedEmails.toSet().difference([myEmail()].toSet()))
        // ...o aceptarla: se añade solo a sí mismo, con su propia ficha, y consume su invitación.
        || (invited()
          && changed().hasOnly(['memberIds', 'members', 'invitedEmails'])
          && request.resource.data.memberIds.toSet() == resource.data.memberIds.toSet().union([request.auth.uid].toSet())
          && request.resource.data.memberIds.size() == resource.data.memberIds.size() + 1
          && request.resource.data.members.diff(resource.data.members).affectedKeys().hasOnly([request.auth.uid])
          && request.resource.data.invitedEmails.toSet() == resource.data.invitedEmails.toSet().difference([myEmail()].toSet()));

      allow delete: if signedIn() && request.auth.uid == resource.data.ownerId;

      match /expenses/{expenseId} {
        function parent() {
          return get(/databases/$(database)/documents/spaces/$(spaceId)).data;
        }
        function member() {
          return signedIn() && request.auth.uid in parent().memberIds;
        }
        function valid() {
          return request.resource.data.keys().hasOnly(['description', 'amountCents', 'paidBy', 'date', 'split', 'status', 'notes', 'payment'])
            && request.resource.data.description is string && request.resource.data.description.size() <= 200
            && request.resource.data.amountCents is int && request.resource.data.amountCents > 0
            && request.resource.data.paidBy in parent().memberIds
            && request.resource.data.split.keys().hasOnly(parent().memberIds)
            && request.resource.data.status in ['pending', 'paid', 'settled'];
        }

        allow read: if member();
        allow create, update: if member() && valid();
        allow delete: if member();
      }
    }
  }
}
```

## 4. Cómo se comprobó

Emulador local de Firestore, `@firebase/rules-unit-testing`, proyecto `demo-*`. Casos: aislamiento de `users/*`; creación válida e inválida; invitado con y sin correo verificado (leer, aceptar, leer gastos); aceptar/rechazar con abusos (añadir a un tercero, cambiar dueño, reescribir invitaciones, suplantar ficha); miembro (hacerse dueño, expulsar al dueño, añadir UID, salir, invitar, cancelar, cambiar aspecto); dueño (transferir al salir, borrar); gastos (válidos, importes negativos o decimales, pagador ajeno, reparto a ajenos, estado raro, claves extra, lectura por ajenos e invitados pendientes).
