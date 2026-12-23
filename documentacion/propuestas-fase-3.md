# Propuestas de la fase 3 que cambian lo visible o dependen de una decisión tuya

Nada de esto está implementado. Las capturas «después» salen de prototipos desechables en una copia aparte del proyecto (no están en la rama), contra el emulador de Firebase, con datos inventados. Las capturas están en `documentacion/capturas/`.

Las reglas de Firestore siguen solo en `documentacion/propuesta-reglas.md`.

## 1. Restaurar movimientos con `spaceId` cuando la cuenta no es miembro de ese espacio

**Qué pasa hoy.** Al restaurar una copia en otra cuenta, los movimientos con `spaceId` y `spaceExpenseId` conservan el enlace a un espacio que esa cuenta no ve. Consecuencias, comprobadas en el código:
- El formulario (`src/features/transactions/components/TransactionForm.vue`) los trata como «de un espacio» y no deja editarlos; el texto manda a «editarlo allí», donde no existe. Solo se pueden borrar.
- Un **ingreso** con `spaceId` es un reembolso: no cuenta como ingreso (`isMovement` en `shared/lib/summary.ts`). Un **gasto** con `spaceId` sí cuenta como gasto.
- Aparecen bajo el filtro «Espacios», sin nombre de espacio.

**Opciones.**
- **A. Descartar el enlace** siempre que el espacio no esté entre los de la cuenta: pasan a movimientos personales normales y editables. Efecto colateral: los reembolsos pasan a contar como ingreso y suben las estadísticas.
- **B. Avisar y conservar** todo: nada cambia en los importes, pero quedan movimientos bloqueados que solo se pueden borrar.
- **C. (Recomendada) Mixta:** los **gastos** pierden el enlace (editables, mismo gasto); los **reembolsos** conservan el enlace para seguir sin contar como ingreso. En los dos casos se avisa al final de la restauración.

**Cómo se detecta.** `restoreBackup` recibiría el conjunto de ids de espacios que la cuenta ve (`useSpaceStore().spaces`, que `settings` ya puede importar). Si el espacio sí está, no se toca nada.

**Texto visible nuevo (necesita tu OK).** Aviso tras restaurar, solo si hay movimientos afectados: «N movimientos venían de espacios que esta cuenta no tiene. Los gastos ahora son personales; los reembolsos solo se pueden borrar.»

## 2. Pasar de invitado a cuenta sin perder datos

**Hoy.** «Crear una cuenta» (Ajustes › Perfil) lleva a `/auth`; al iniciar sesión, `discardGuestData()` borra el almacenamiento de invitado sin avisar (`features/auth/composables/useAuth.ts`). El recuadro dice «con una cuenta se guardan en la nube», lo que sugiere que se trasladan.

| Antes | Después (prototipo, opción 1) |
|---|---|
| ![antes](capturas/invitado-antes.jpg) | ![después](capturas/invitado-despues-prototipo.jpg) |

**Opción 1 (mínima).** Al pulsar «Crear una cuenta» se abre un aviso: los datos de invitado no pasan solos y se pueden descargar antes (copia JSON, ya completa tras el arreglo de la copia) o continuar sin ellos. La restauración se hace dentro de la cuenta, en Ajustes › Datos. Textos nuevos en el diálogo (los de la captura son una propuesta).

**Opción 2 (recomendada a medio plazo).** Antes de borrar, se genera la copia en memoria; al entrar en la cuenta se pregunta «¿Traer tus datos de invitado a esta cuenta?» y, si se acepta, se restauran con `restoreBackup` (fusiona por id, sin duplicar). Sin descargar nada. Requiere una pantalla de aviso tras entrar y conservar la copia en `sessionStorage` entre el registro y el aviso.

Aplicar también al caso de entrar con Google o enlace desde el modo invitado, que hoy borran igual.

## 3. Resumen con scroll horizontal a 390 px

**Causa.** `src/features/dashboard/views/Dashboard.vue:115`: la rejilla de «Últimos movimientos» y «Mis cuentas» tiene una sola columna sin límite (`auto`) y la tabla interior tiene `min-w-120`; la columna se estira a 522 px y la página mide 538 px.

| Antes (538 px de ancho, importes fuera de pantalla) | Después, opción A | Después, opción B |
|---|---|---|
| ![antes](capturas/resumen-390-antes.jpg) | ![A](capturas/resumen-390-despues-opcion-a.jpg) | ![B](capturas/resumen-390-despues-opcion-b.jpg) |

- **A. Solo el arreglo de ancho** (`grid-cols-[minmax(0,1fr)]` en esa sección): la página mide 390 px; la tabla hace scroll dentro de su tarjeta y el **importe queda fuera de pantalla** hasta desplazarla.
- **B. (Recomendada) A + ocultar «Categoría» por debajo de `sm`** (la columna aparece desde 640 px): fecha, descripción e importe caben sin scroll. La categoría sigue en Movimientos. Es un cambio visible en móvil.

**Aparte (ya existía antes de migrar):** a unos 1200 px de ancho, las miniaturas de tendencia de «Ingresos» y «Gastos» pasan por encima de la cifra. No lo he tocado; propongo acotar la miniatura a su esquina si te parece bien.

## 4. Pantalla de bienvenida (splash) y entrada escalonada

**Medido** (servidor de desarrollo, modo invitado, pantalla de la ventana de 1211 px): hasta que **todos** los bloques de una pantalla quedan opacos tras pulsar el menú, **1,2 s (Resumen), 1,6 s (Movimientos), 1,8 s (Cuentas) y 2,0 s (Estadísticas)**. Viene de `src/shared/styles/main.css:151-162`: retraso de 220 ms + 80 ms por bloque y 650 ms de animación, con desenfoque.
La bienvenida dura **2,6 s + 0,8 s de salida en cada carga completa** (`src/app/components/Splash.vue:44-46`), aunque no haya nada que cargar.

**Propuesta.**
1. Bienvenida solo la primera carga de cada sesión del navegador (`sessionStorage`) y con un mínimo de 1,2 s en lugar de 2,6 s. Se mantiene el ajuste actual de Preferencias para quitarla del todo.
2. Entrada de pantallas: retraso inicial 0 ms, escalón 40 ms y animación de 350 ms, sin desenfoque (coste de pintado). Máximo teórico ~0,6 s para 7 bloques frente a ~1,4 s.
3. Con `prefers-reduced-motion`, la bienvenida pasa a 0,8 s.

No hay captura porque la diferencia es de tiempo; puedo preparar un prototipo y medirlo si lo prefieres.

## 5. Texto del aviso de invitación

**Hoy.** Tras invitar sale «Invitación enviada», pero la app no envía ningún correo: la persona solo la ve si entra con ese correo.

| Antes | Después (prototipo) |
|---|---|
| ![antes](capturas/invitacion-antes.jpg) | ![después](capturas/invitacion-despues.jpg) |

**Propuesta.** «Invitación guardada. No se envía ningún correo: avísale tú.» (`src/features/spaces/views/SpaceDetail.vue:501`). El texto de ayuda bajo el campo («Tendrá que entrar en Cuadra con ese mismo correo para ver la invitación.») ya es correcto y no cambia.

## 6. Textos legales y borrado de cuenta (solo diseño)

### Textos legales
- **Dónde van los enlaces.** En el registro (`src/features/auth/views/Auth.vue:57-60`), «Acepto los términos de uso y la política de privacidad» pasa a llevar dos enlaces (se abren en el mismo sitio, sin perder lo escrito). También en Ajustes › Acerca de.
- **Dónde viven los textos.** Dos páginas públicas sin menú, `/terminos` y `/privacidad` (como `/reset-password`), con un botón «Volver».
- **Contenido mínimo de la política** (lo redactas o lo revisa quien corresponda): quién es el responsable y cómo contactar, qué datos se guardan (correo, nombre, movimientos, espacios compartidos), para qué, base legal, con quién se comparten (Google/Firebase como encargado del tratamiento y los miembros de un espacio), cuánto se conservan, y cómo ejercer acceso, rectificación, supresión y portabilidad (la copia JSON y el borrado de cuenta).
- Hasta que existan los textos, la casilla actual pide aceptar algo que el usuario no puede leer.

### Borrar mi cuenta
- **Dónde.** Ajustes › Seguridad, nueva tarjeta «Eliminar mi cuenta» en rojo, debajo de «Sesión».
- **Flujo.** (1) Diálogo que explica qué se borra (movimientos, cuentas, presupuestos, metas, deudas, fijos y categorías) y qué no (los gastos que registraste en espacios compartidos siguen visibles para los demás con tu nombre). (2) Si eres dueño de un espacio con más miembros, se te pide transferirlo o salir antes. (3) Reautenticación: contraseña, o ventana de Google si entraste con Google. (4) Escribir ELIMINAR para habilitar el botón. (5) Se borran las colecciones de `users/{uid}`, se sale de los espacios, se borra el documento de perfil y, al final, la cuenta de Firebase (`deleteUser`).
- **Detalle técnico.** Se hace desde el cliente, por lotes y en ese orden, para que un fallo a medias deje la cuenta intacta y se pueda repetir. La alternativa es la extensión oficial «Delete User Data» (necesita plan de pago).
- Mensaje final y vuelta a la pantalla de acceso, con aviso de que no se puede deshacer.

## 7. Corrección sobre las metas

En el resumen de la fase 1 dije que `goals.applyDue` podía sumar dos veces a `savedCents` entre dos pestañas. Al escribir el test vi que no: ambas pestañas escribían el mismo valor absoluto. El fallo real era otro: **pisaba un ahorro apuntado a mano desde otra pestaña** entre la carga y la aplicación. Está corregido con `modify` (lectura y escritura atómicas) y cubierto por un test que fallaba antes. El mismo patrón (escribir un valor calculado sobre datos cargados) existe en los ahorros manuales y en `debts.settleDue`; no lo he cambiado.
