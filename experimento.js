// Definición del experimento "¿Qué cocino?": alacena fija, tareas, calificación e hipótesis.
import { RECETAS } from './recetas-data.js';

// Alacena fija de la prueba (igual a los datos de ejemplo del IUP)
export const ALACENA = [
  ['Huevos', 10, 'pz'], ['Leche', 1, 'L'], ['Queso Oaxaca', 1, 'paquete'], ['Crema', 0, 'botella'],
  ['Tortillas', 20, 'pz'], ['Pollo', 1, 'kg'], ['Carne molida', 0.5, 'kg'], ['Arroz', 1, 'kg'],
  ['Frijoles', 1, 'bolsa'], ['Pasta', 2, 'paquete'], ['Aceite', 1, 'botella'], ['Sal', 1, 'paquete'],
  ['Atún', 2, 'lata'], ['Jitomate', 4, 'pz'], ['Cebolla', 2, 'pz'], ['Ajo', 1, 'pz'],
  ['Chile serrano', 5, 'pz'], ['Limones', 6, 'pz'], ['Aguacate', 2, 'pz'], ['Papas', 3, 'pz'],
].map(([nombre, cantidad, unidad]) => ({ nombre, cantidad, unidad }));

// Tarea 4: la alacena cambia (se acabaron los jitomates)
export const ALACENA_T4 = ALACENA.map((i) => (i.nombre === 'Jitomate' ? { ...i, cantidad: 0 } : i));

export const RECETA_T2 = 'tacos-dorados'; // receta objetivo de la tarea 2

// Hipótesis
export const META_SEGUNDOS_T1 = 120;
export const META_ACIERTOS_T1 = 3;

// ---- comparación de nombres (misma lógica del IUP) ----
export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'para', 'en']);
const variantes = (p) => { const v = new Set([p]); if (p.endsWith('es')) v.add(p.slice(0, -2)); if (p.endsWith('s')) v.add(p.slice(0, -1)); return v; };
const tokens = (t) => norm(t).split(/[^a-zñ0-9]+/).filter((x) => x && !STOP.has(x));
export function coincide(a, b) {
  const pa = tokens(a).map(variantes);
  const tb = tokens(b);
  return tb.length > 0 && tb.every((t) => { const vt = variantes(t); return pa.some((vp) => [...vt].some((x) => vp.has(x))); });
}

// Misma lógica de la sección ¿Qué cocino? del IUP
export function analizar(alacena) {
  const tengo = (ing) => alacena.some((i) => i.cantidad > 0 && coincide(i.nombre, ing));
  return RECETAS.map((r) => ({ ...r, faltan: r.ingredientes.filter((ing) => !tengo(ing)) }))
    .sort((a, b) => a.faltan.length - b.faltan.length || a.tiempo - b.tiempo);
}

export const recetaPorId = (id) => RECETAS.find((r) => r.id === id);

// ---- Calificación ----
export function calificarT1(elegidas) {
  const a = analizar(ALACENA);
  const detalle = elegidas.map((id) => {
    const r = a.find((x) => x.id === id);
    return { receta: r.nombre, faltan: r.faltan, correcta: r.faltan.length === 0 };
  });
  return { detalle, aciertos: detalle.filter((d) => d.correcta).length, total: META_ACIERTOS_T1 };
}

export function calificarT2(lista) {
  const r = analizar(ALACENA).find((x) => x.id === RECETA_T2);
  const correctos = r.faltan.filter((f) => lista.some((l) => coincide(l, f) || coincide(f, l)));
  const sobrantes = lista.filter((l) => !r.faltan.some((f) => coincide(l, f) || coincide(f, l)));
  return {
    faltantesReales: r.faltan,
    correctos: correctos.length,
    total: r.faltan.length,
    sobrantes,
    exacta: correctos.length === r.faltan.length && sobrantes.length === 0,
  };
}

// Tarea 3: elegir una receta CON POLLO que se pueda preparar ya, sin comprar nada
export const INGREDIENTE_T3 = 'pollo';
export function calificarT3(id) {
  const a = analizar(ALACENA);
  const r = a.find((x) => x.id === id);
  const opciones = a.filter((x) => x.faltan.length === 0 && x.ingredientes.some((i) => coincide(i, INGREDIENTE_T3)));
  return {
    receta: r?.nombre ?? null,
    faltan: r?.faltan ?? [],
    llevaPollo: Boolean(r) && r.ingredientes.some((i) => coincide(i, INGREDIENTE_T3)),
    sePuedeHacer: Boolean(r) && r.faltan.length === 0,
    correcta: Boolean(r) && opciones.some((o) => o.id === r.id),
    opcionesCorrectas: opciones.map((o) => o.nombre),
  };
}

export function calificarT4(respuesta) {
  const real = analizar(ALACENA_T4).filter((r) => r.faltan.length === 0).length;
  return { respuesta, real, correcta: Number(respuesta) === real };
}
