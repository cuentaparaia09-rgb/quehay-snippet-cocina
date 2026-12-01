# QuéHay · Snippet experimental "¿Qué cocino?" (Gloria)

Fragmento aislado del IUP **QuéHay** (https://quehay-iup.vercel.app) para un experimento de **Product Performance**.

## Experimento
- **Pregunta:** ¿la sección ¿Qué cocino? ayuda a una persona a decidir correctamente qué puede cocinar y qué le falta comprar, rápido y sin ayuda?
- **Tarea 1:** elegir 3 recetas que se puedan preparar sin comprar nada.
- **Tarea 2:** armar la lista de compras con solo lo que falta para Tacos dorados de pollo.
- **Tarea 3:** elegir una receta con pollo que se pueda preparar ya.
- **Tarea 4:** la alacena cambia (se acaban los jitomates); responder cuántas recetas se pueden preparar.
- **Hipótesis:** 3/3 recetas correctas en ≤ 2 min, lista exacta en T2 y receta correcta en T3.
- **Versión evaluada:** `cocina-v1.0` (en `config.js`).

## Datos (Supabase)
`cocina_sesiones` (una fila por participante con todas las métricas) y `cocina_eventos` (cada acción con hora).
No se guarda información personal; solo un código elegido por el participante, con aviso y consentimiento.

## Reportes
- Individual: `/#/resultado?s=<id>` (aparece al terminar).
- Comparativo: `/#/reporte` (se actualiza solo).
