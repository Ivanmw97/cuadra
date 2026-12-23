# Mejoras vistas y no implementadas

Apuntadas durante la fase 3 por estar fuera de su alcance (solo lo necesario para que la app funcione o no se pierdan datos). No se han tocado.

**Antes y después de los cambios hechos (capturas en `documentacion/capturas/`)**
- Resumen a 390 px: `resumen-390-antes.jpg` y `resumen-390-despues.jpg`.
- Invitado a cuenta: `invitado-antes.jpg` (el recuadro de Ajustes, sin aviso al entrar) y `aviso-invitado-despues.jpg` (el aviso al entrar con una cuenta).

**Visibles**
- Bienvenida (splash) en cada carga completa y entrada escalonada de las pantallas: medido 1,2 a 2,0 s hasta que todo es opaco.
- Las miniaturas de tendencia de Ingresos y Gastos pasan por encima de la cifra hacia 1200 px de ancho.
- El onboarding vuelve a preguntar «¿Cómo te llamamos?» aunque el registro ya pidió el nombre.
- Los miembros de un espacio se llaman como el prefijo del correo («ana»), no como el alias del perfil.
- «Eliminar espacio» está dentro del diálogo de miembros, junto a «Invitar».
- Cerrar el onboarding con Escape no lo marca como hecho: reaparece.
- El mensaje de contraseña débil dice 6 caracteres y la app exige 8.
- Hay 5 o 6 objetivos táctiles de menos de 36 px en Resumen y Estadísticas a 390 px.
- La URL conserva `oobCode` y `apiKey` tras usar un enlace.

**Funcionales**
- Los ahorros manuales a metas y `debts.settleDue` escriben un valor calculado sobre datos cargados (mismo patrón que se corrigió en `goals.applyDue`).
- Traspasos entre cuentas y borrados de pareja no son atómicos (`writeBatch`).
- Sin conexión, las escrituras de Firestore no resuelven y los botones quedan cargando; falta un estado «sin conexión».
- Ajustes de aportación a metas y movimientos reflejados de espacios van siempre a la cuenta principal.
- `spacesService.remove` borra los gastos y luego el espacio en pasos separados.
- Importar un extracto no deja elegir la cuenta de destino.

**Fuera de alcance por decisión tuya**
- Textos legales y borrado de cuenta (diseño en `propuestas-fase-3.md`).
- Reglas de Firestore (propuesta en `propuesta-reglas.md`).
