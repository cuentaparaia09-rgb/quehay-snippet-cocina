// Snippet "¿Qué cocino?" — experimento de desempeño (Gloria)
import { VERSION } from './config.js';
import * as db from './db.js';
import {
  ALACENA, ALACENA_T4, RECETA_T2, META_SEGUNDOS_T1, META_ACIERTOS_T1,
  analizar, recetaPorId, calificarT1, calificarT2, calificarT3, calificarT4,
} from './experimento.js';
import { renderReporteIndividual, renderReporteComparativo } from './reporte.js';

const view = document.getElementById('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(1));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const segDesde = (t) => Math.round(((Date.now() - t) / 1000) * 10) / 10;

let S = null; // sesión en curso

if (!db.conectado) {
  const a = document.getElementById('aviso');
  a.textContent = '⚠️ Modo prueba: falta configurar Supabase en config.js. Los datos solo se guardan en este navegador.';
  a.hidden = false;
}

// ---------------- Router ----------------
function ruta() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path: path || 'inicio', params: new URLSearchParams(qs || '') };
}
function render() {
  const { path, params } = ruta();
  window.scrollTo(0, 0);
  if (path === 'reporte') return renderReporteComparativo(view, params.get('s'));
  if (path === 'resultado') return renderReporteIndividual(view, params.get('s'));
  if (S) return pintarTarea();
  return vistaInicio();
}
window.addEventListener('hashchange', render);

// ---------------- Inicio ----------------
function vistaInicio() {
  view.innerHTML = `
    <h2>Prueba: ¿Qué cocino?</h2>
    <p class="sub">Parte de la app <strong>QuéHay</strong>. Vas a usar la sección que te sugiere recetas con lo que tienes en casa. Son 4 tareas cortas; dura unos 10 minutos.</p>
    <div class="card">
      <strong>Antes de empezar</strong>
      <ul class="steps">
        <li>Hazlo tú solo(a), sin ayuda de nadie.</li>
        <li>Sigue las instrucciones de cada pantalla.</li>
        <li>No hay respuestas "buenas" o "malas" sobre ti: estamos evaluando la app, no a ti.</li>
      </ul>
    </div>
    <div class="card">
      <strong>Aviso de captura de datos</strong>
      <p class="meta" style="margin:6px 0 0">
        Esta prueba registra automáticamente lo que haces en la pantalla (recetas que eliges, botones que tocas y tiempos)
        y lo guarda en una base de datos (Supabase) para un trabajo escolar del Tec de Monterrey.
        <strong>No se pide nombre completo, correo ni ningún dato personal</strong>; solo un código que tú eliges.
      </p>
    </div>
    <form id="f-inicio" class="card form">
      <div class="full">
        <label for="codigo">Código de participante</label>
        <input id="codigo" required maxlength="20" placeholder="Ej. LUIS, PROFE, P3" />
      </div>
      <label class="full" style="display:flex;gap:8px;align-items:flex-start;font-size:.9rem;color:var(--ink)">
        <input id="acepto" type="checkbox" required style="width:auto;margin-top:3px" />
        Entiendo y acepto que se registren estos datos de uso.
      </label>
      <button class="btn full" type="submit">Empezar prueba</button>
    </form>
    <p class="meta" style="text-align:center"><a href="#/reporte">Ver reporte comparativo</a> · Versión ${VERSION}</p>`;

  view.querySelector('#f-inicio').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = 'Preparando…';
    const participante = view.querySelector('#codigo').value.trim().toUpperCase().slice(0, 20);
    S = { id: crypto.randomUUID(), participante, fase: 1, filtro: 'ya', abiertas: new Set(), res: {} };
    try {
      await db.crearSesion({ id: S.id, participante, version: VERSION, inicio: new Date().toISOString(), completada: false });
      db.registrarEvento(S.id, 'consentimiento', { acepto: true });
      iniciarTarea(1);
    } catch (err) {
      console.error(err);
      S = null;
      btn.disabled = false; btn.textContent = 'Empezar prueba';
      alert('No se pudo conectar con la base de datos. Revisa tu internet e intenta de nuevo.');
    }
  });
}

// ---------------- Tareas ----------------
const TAREAS = {
  1: {
    titulo: 'Elige 3 recetas para esta semana',
    instruccion: 'Usa la app para elegir <strong>3 recetas que puedas preparar hoy sin comprar nada</strong>. Toca "Elegir" en cada una. Cuando tengas tus 3, toca "Terminé".',
    alacena: ALACENA, elegir: 3,
  },
  2: {
    titulo: 'Arma tu lista para una receta',
    instruccion: `Mañana quieres preparar <strong>${esc(recetaPorId(RECETA_T2).nombre)}</strong>. Usa la app para agregar a tu lista de compras <strong>solo lo que te falta</strong> para hacerla. Cuando tu lista esté lista, toca "Terminé".`,
    alacena: ALACENA, lista: true,
  },
  3: {
    titulo: 'Algo con pollo',
    instruccion: 'Hoy se te antoja <strong>algo con pollo</strong> y no quieres ir a la tienda. Elige <strong>una receta con pollo que puedas preparar ya</strong>, sin comprar nada.',
    alacena: ALACENA, elegir: 1,
  },
  4: {
    titulo: 'Tu alacena cambió',
    instruccion: '<strong>Se acabaron los jitomates</strong> (la app ya lo sabe). Usando la app, responde: <strong>¿cuántas recetas puedes preparar ahora sin comprar nada?</strong>',
    alacena: ALACENA_T4, pregunta: true,
  },
};

function iniciarTarea(n) {
  S.fase = n;
  S.inicio = Date.now();
  S.elegidas = [];
  S.lista = [];
  S.cambios = 0;
  S.filtro = 'ya';
  S.abiertas = new Set();
  S.resp = undefined;
  db.registrarEvento(S.id, `inicio_t${n}`);
  pintarTarea();
  window.scrollTo(0, 0);
}

function pintarTarea() {
  const t = TAREAS[S.fase];
  const todas = analizar(t.alacena);
  const ya = todas.filter((r) => r.faltan.length === 0);
  const casi = todas.filter((r) => r.faltan.length >= 1 && r.faltan.length <= 2);
  const visibles = S.filtro === 'ya' ? ya : S.filtro === 'casi' ? casi : todas;
  const listo = t.elegir ? S.elegidas.length === t.elegir : true;

  view.innerHTML = `
    <div class="pill">Tarea ${S.fase} de 4</div>
    <h2>${t.titulo}</h2>
    <div class="card instruccion">${t.instruccion}</div>

    <details class="card"><summary><strong>🧊 Ver lo que hay en mi alacena</strong></summary>
      <ul class="ing-list" style="margin-top:10px">${t.alacena.map((i) => `<li class="${i.cantidad > 0 ? 'have' : 'miss'}">${esc(i.nombre)} · ${fmt(i.cantidad)} ${esc(i.unidad)}</li>`).join('')}</ul>
    </details>

    ${t.elegir ? `<div class="card"><strong>Mis elegidas (${S.elegidas.length}/${t.elegir})</strong>
      <div class="meta">${S.elegidas.length ? S.elegidas.map((id) => esc(recetaPorId(id).nombre)).join(' · ') : 'Aún no eliges ninguna.'}</div></div>` : ''}

    ${t.lista ? `<div class="card"><strong>🛒 Mi lista de compras (${S.lista.length})</strong>
      ${S.lista.length ? S.lista.map((l, i) => `<div class="row"><div class="grow">${esc(l)}</div><button class="btn-del" data-quitar-lista="${i}" aria-label="Quitar">✕</button></div>`).join('') : '<div class="meta">Tu lista está vacía.</div>'}
      <form id="f-lista" class="form" style="margin-top:8px" autocomplete="off">
        <input id="l-nombre" placeholder="Agregar a mano (ej. Tortillas)" />
        <button class="btn-soft" type="submit">+ Agregar</button>
      </form></div>` : ''}

    ${t.pregunta ? `<form id="f-resp" class="card form">
      <div class="full"><label for="resp">Número de recetas que puedes preparar ahora</label>
      <input id="resp" type="number" min="0" max="50" required value="${esc(S.resp ?? '')}" /></div></form>` : ''}

    <h3>🍳 ¿Qué cocino hoy?</h3>
    <p class="sub">Con lo que hay en tu alacena puedes preparar <strong>${ya.length}</strong> recetas, y a <strong>${casi.length}</strong> les falta poquito.</p>
    <div class="chips">
      <button class="chip ${S.filtro === 'ya' ? 'active' : ''}" data-f="ya">✅ Puedes hacerla ya (${ya.length})</button>
      <button class="chip ${S.filtro === 'casi' ? 'active' : ''}" data-f="casi">🟠 Te faltan 1–2 (${casi.length})</button>
      <button class="chip ${S.filtro === 'todas' ? 'active' : ''}" data-f="todas">Todas (${todas.length})</button>
    </div>
    ${visibles.map((r) => tarjeta(r, t)).join('')}

    <div class="actions sticky"><button class="btn" id="fin" ${listo ? '' : 'disabled'}>Terminé la tarea ${S.fase}</button></div>`;

  conectar(t, todas);
}

function tarjeta(r, t) {
  const badge = r.faltan.length === 0
    ? '<span class="badge ok">Puedes hacerla</span>'
    : `<span class="badge warn">Falta${r.faltan.length > 1 ? 'n' : ''} ${r.faltan.length}</span>`;
  const abierta = S.abiertas.has(r.id);
  const elegida = S.elegidas.includes(r.id);
  return `
    <div class="card ${elegida ? 'elegida' : ''}">
      <div class="row" style="padding:0;border:0">
        <div class="grow"><div class="name">${esc(r.nombre)}</div><div class="meta">⏱ ${r.tiempo} min · 🍽 ${r.porciones} porciones</div></div>
        ${badge}
      </div>
      <ul class="ing-list">${r.ingredientes.map((ing) => `<li class="${r.faltan.includes(ing) ? 'miss' : 'have'}">${r.faltan.includes(ing) ? '✗' : '✓'} ${esc(ing)}</li>`).join('')}</ul>
      ${abierta ? `<ol class="steps">${r.pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
      <div class="actions">
        <button class="btn-soft" data-pasos="${r.id}">${abierta ? 'Ocultar pasos' : 'Ver pasos'}</button>
        ${t.lista && r.faltan.length ? `<button class="btn-ghost" data-faltan="${r.id}">+ Faltantes a mi lista</button>` : ''}
        ${t.elegir ? `<button class="${elegida ? 'btn' : 'btn-ghost'}" data-elegir="${r.id}">${elegida ? '✓ Elegida (quitar)' : 'Elegir'}</button>` : ''}
      </div>
    </div>`;
}

function conectar(t, todas) {
  const ev = (tipo, datos) => db.registrarEvento(S.id, tipo, { ...datos, tarea: S.fase });

  view.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    S.filtro = c.dataset.f; ev('filtro', { filtro: S.filtro }); pintarTarea();
  }));
  view.querySelectorAll('[data-pasos]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.pasos;
    if (S.abiertas.has(id)) S.abiertas.delete(id); else { S.abiertas.add(id); ev('ver_pasos', { receta: id }); }
    pintarTarea();
  }));
  view.querySelectorAll('[data-elegir]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.elegir;
    if (S.elegidas.includes(id)) {
      S.elegidas = S.elegidas.filter((x) => x !== id); S.cambios += 1; ev('quitar_eleccion', { receta: id });
    } else {
      if (S.elegidas.length >= t.elegir) { alert(`Solo puedes elegir ${t.elegir}. Quita una antes de elegir otra.`); return; }
      S.elegidas.push(id); ev('elegir', { receta: id });
    }
    pintarTarea();
  }));
  view.querySelectorAll('[data-faltan]').forEach((b) => b.addEventListener('click', () => {
    const r = todas.find((x) => x.id === b.dataset.faltan);
    const nuevos = r.faltan.map(cap).filter((f) => !S.lista.some((l) => l.toLowerCase() === f.toLowerCase()));
    S.lista.push(...nuevos);
    ev('faltantes_a_lista', { receta: r.id, agregados: nuevos });
    pintarTarea();
  }));
  view.querySelectorAll('[data-quitar-lista]').forEach((b) => b.addEventListener('click', () => {
    const [quitado] = S.lista.splice(Number(b.dataset.quitarLista), 1);
    S.cambios += 1; ev('quitar_de_lista', { producto: quitado }); pintarTarea();
  }));
  view.querySelector('#f-lista')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = view.querySelector('#l-nombre').value.trim();
    if (!v) return;
    if (!S.lista.some((l) => l.toLowerCase() === v.toLowerCase())) S.lista.push(v);
    ev('agregar_manual', { producto: v }); pintarTarea();
  });
  view.querySelector('#resp')?.addEventListener('input', (e) => { S.resp = e.target.value; });
  view.querySelector('#f-resp')?.addEventListener('submit', (e) => e.preventDefault());

  view.querySelector('#fin').addEventListener('click', terminarTarea);
}

async function terminarTarea(e) {
  const n = S.fase;
  const seg = segDesde(S.inicio);
  let cambiosBD = {};
  if (n === 1) {
    const r = calificarT1(S.elegidas);
    S.res.t1 = { seg, ...r };
    cambiosBD = { t1_segundos: seg, t1_aciertos: r.aciertos, t1_total: r.total, t1_cambios: S.cambios };
  }
  if (n === 2) {
    if (!S.lista.length && !confirm('Tu lista está vacía. ¿Seguro que terminaste?')) return;
    const r = calificarT2(S.lista);
    S.res.t2 = { seg, lista: [...S.lista], ...r };
    cambiosBD = {
      t2_segundos: seg, t2_faltantes_correctos: r.correctos, t2_faltantes_total: r.total,
      t2_sobrantes: r.sobrantes.length, t2_exacta: r.exacta, t2_cambios: S.cambios,
    };
  }
  if (n === 3) {
    const r = calificarT3(S.elegidas[0]);
    S.res.t3 = { seg, ...r };
    cambiosBD = { t3_segundos: seg, t3_receta: r.receta, t3_correcta: r.correcta, t3_cambios: S.cambios };
  }
  if (n === 4) {
    const v = S.resp ?? '';
    if (v === '') { alert('Escribe tu respuesta antes de terminar.'); return; }
    const r = calificarT4(v);
    S.res.t4 = { seg, ...r };
    cambiosBD = { t4_segundos: seg, t4_respuesta: Number(v), t4_valor_real: r.real, t4_correcta: r.correcta };
  }
  db.registrarEvento(S.id, `fin_t${n}`, { segundos: seg });

  if (n < 4) {
    db.actualizarSesion(S.id, cambiosBD).catch(console.error);
    iniciarTarea(n + 1);
    return;
  }

  // Cierre de la sesión
  const btn = e.target;
  btn.disabled = true; btn.textContent = 'Guardando resultados…';
  const { t1, t2, t3, t4 } = S.res;
  const correctas = [t1.aciertos === t1.total, t2.exacta, t3.correcta, t4.correcta].filter(Boolean).length;
  const cumple = t1.aciertos >= META_ACIERTOS_T1 && t1.seg <= META_SEGUNDOS_T1 && t2.exacta && t3.correcta;
  try {
    await db.actualizarSesion(S.id, {
      ...cambiosBD,
      tareas_correctas: correctas,
      segundos_totales: Math.round((t1.seg + t2.seg + t3.seg + t4.seg) * 10) / 10,
      cumple_hipotesis: cumple,
      completada: true,
      fin: new Date().toISOString(),
      detalle: { t1: t1.detalle, t2: { lista: t2.lista, faltantes_reales: t2.faltantesReales, sobrantes: t2.sobrantes }, t3, t4 },
    });
    const id = S.id;
    S = null;
    location.hash = `#/resultado?s=${id}`;
  } catch (err) {
    console.error(err);
    btn.disabled = false; btn.textContent = 'Reintentar guardar';
    alert('No se pudieron guardar los resultados. Revisa tu internet y vuelve a tocar el botón.');
  }
}

render();
