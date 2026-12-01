// Reportes automáticos calculados con los datos guardados en Supabase
import { VERSION } from './config.js';
import * as db from './db.js';
import { META_SEGUNDOS_T1, META_ACIERTOS_T1 } from './experimento.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => `${Math.round(Number(x) * 100)}%`;
const seg = (x) => { const s = Math.round(Number(x)); return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`; };
const prom = (arr) => (arr.length ? arr.reduce((a, b) => a + Number(b), 0) / arr.length : 0);
const si = (b) => (b ? '✅' : '❌');

function metricasHTML(s) {
  const fila = (n, v, m, ok) => `<tr><td>${n}</td><td><strong>${v}</strong></td><td>${m}</td><td>${ok === null ? '—' : si(ok)}</td></tr>`;
  return `
    <table class="tabla">
      <thead><tr><th>Métrica</th><th>Resultado</th><th>Meta</th><th></th></tr></thead>
      <tbody>
        ${fila('T1 · Recetas elegidas que sí se pueden hacer', `${s.t1_aciertos}/${s.t1_total}`, `${META_ACIERTOS_T1}/${META_ACIERTOS_T1}`, s.t1_aciertos >= META_ACIERTOS_T1)}
        ${fila('T1 · Tiempo', seg(s.t1_segundos), `≤ ${seg(META_SEGUNDOS_T1)}`, s.t1_segundos <= META_SEGUNDOS_T1)}
        ${fila('T2 · Faltantes correctos en la lista', `${s.t2_faltantes_correctos}/${s.t2_faltantes_total}`, '—', null)}
        ${fila('T2 · Productos de más en la lista', s.t2_sobrantes, '0', null)}
        ${fila('T2 · Lista exacta', s.t2_exacta ? 'Sí' : 'No', 'Sí', s.t2_exacta)}
        ${fila('T2 · Tiempo', seg(s.t2_segundos), '—', null)}
        ${fila('T3 · Receta con pollo elegida', esc(s.t3_receta ?? '—'), 'Que se pueda hacer ya', s.t3_correcta)}
        ${fila('T3 · Tiempo', seg(s.t3_segundos), '—', null)}
        ${fila('T4 · Respuesta (recetas sin jitomate)', `${s.t4_respuesta} (real: ${s.t4_valor_real})`, '—', null)}
        ${fila('T4 · Tiempo', seg(s.t4_segundos), '—', null)}
        ${fila('Tareas 100% correctas', `${s.tareas_correctas}/4`, '—', null)}
        ${fila('Tiempo total de las 4 tareas', seg(s.segundos_totales), '—', null)}
      </tbody>
    </table>`;
}

export async function renderReporteIndividual(root, id) {
  root.innerHTML = '<div class="card empty">Cargando datos…</div>';
  try {
    const s = await db.leerSesion(id);
    if (!s) { root.innerHTML = '<div class="card empty">No se encontró esa sesión.</div>'; return; }
    const eventos = await db.contarEventos(id);
    const d = s.detalle || {};
    root.innerHTML = `
      <h2>¡Gracias, ${esc(s.participante)}!</h2>
      <p class="sub">Este es tu reporte individual, calculado con los datos guardados de tu sesión.</p>
      <div class="card">
        <div class="row" style="padding:0;border:0">
          <div class="grow"><strong>Resultado frente a la hipótesis</strong>
            <div class="meta">Sesión ${esc(String(s.id).slice(0, 8))} · ${new Date(s.inicio).toLocaleString('es-MX')} · ${eventos} eventos registrados · ${esc(s.version)}</div>
          </div>
          <span class="badge ${s.cumple_hipotesis ? 'ok' : 'warn'}">${s.cumple_hipotesis ? 'Cumple' : 'No cumple'}</span>
        </div>
        ${metricasHTML(s)}
      </div>

      <h3>Detalle</h3>
      <div class="card">
        <p><strong>T1 · Recetas elegidas</strong></p>
        <ul class="steps">${(d.t1 || []).map((r) => `<li>${si(r.correcta)} ${esc(r.receta)}${r.faltan.length ? ` (le falta: ${esc(r.faltan.join(', '))})` : ''}</li>`).join('')}</ul>
        <p><strong>T2 · Tu lista:</strong> ${esc((d.t2?.lista || []).join(', ') || 'vacía')}<br />
        <span class="meta">Lo que realmente faltaba: ${esc((d.t2?.faltantes_reales || []).join(', '))}</span></p>
        <p><strong>T3 · Opciones correctas:</strong> ${esc((d.t3?.opcionesCorrectas || []).join(', '))}</p>
      </div>

      <div class="actions"><a class="btn" style="text-decoration:none" href="#/reporte?s=${esc(s.id)}">Comparar con otros participantes</a></div>`;
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="card empty">No se pudo cargar el reporte. Revisa tu conexión.</div>';
  }
}

export async function renderReporteComparativo(root, resaltar) {
  root.innerHTML = '<div class="card empty">Cargando datos…</div>';
  try {
    const ses = await db.leerSesiones(VERSION);
    if (!ses.length) {
      root.innerHTML = `<h2>Reporte comparativo</h2><div class="card empty">Aún no hay sesiones completas de ${esc(VERSION)}.</div>
        <p class="meta" style="text-align:center"><a href="#/">Volver al inicio</a></p>`;
      return;
    }
    const n = ses.length;
    const tasa = (f) => ses.filter(f).length / n;
    root.innerHTML = `
      <h2>Reporte comparativo</h2>
      <p class="sub">${n} sesiones completas · versión ${esc(VERSION)} · se actualiza solo con cada participante nuevo.</p>
      <div class="kpis">
        <div class="card kpi"><div class="meta">T1 aciertos promedio</div><strong>${prom(ses.map((s) => s.t1_aciertos)).toFixed(1)}/3</strong><div class="meta">en ${seg(prom(ses.map((s) => s.t1_segundos)))}</div></div>
        <div class="card kpi"><div class="meta">T2 listas exactas</div><strong>${pct(tasa((s) => s.t2_exacta))}</strong><div class="meta">${prom(ses.map((s) => s.t2_sobrantes)).toFixed(1)} productos de más en promedio</div></div>
        <div class="card kpi"><div class="meta">T3 correctas</div><strong>${pct(tasa((s) => s.t3_correcta))}</strong><div class="meta">receta con pollo posible</div></div>
        <div class="card kpi"><div class="meta">T4 correctas</div><strong>${pct(tasa((s) => s.t4_correcta))}</strong><div class="meta">conteo sin jitomate</div></div>
        <div class="card kpi"><div class="meta">Tiempo total promedio</div><strong>${seg(prom(ses.map((s) => s.segundos_totales)))}</strong><div class="meta">4 tareas</div></div>
        <div class="card kpi"><div class="meta">Cumplen hipótesis</div><strong>${ses.filter((s) => s.cumple_hipotesis).length}/${n}</strong><div class="meta">${pct(tasa((s) => s.cumple_hipotesis))}</div></div>
      </div>
      <h3>Participantes</h3>
      <div class="card" style="overflow-x:auto">
        <table class="tabla">
          <thead><tr><th>Código</th><th>Fecha</th><th>T1</th><th>T1 tiempo</th><th>T2 exacta</th><th>T3</th><th>T4</th><th>Total</th><th>Hipótesis</th></tr></thead>
          <tbody>${ses.map((s) => `
            <tr class="${s.id === resaltar ? 'resaltada' : ''}">
              <td><a href="#/resultado?s=${esc(s.id)}">${esc(s.participante)}</a>${s.id === resaltar ? ' (tú)' : ''}</td>
              <td>${new Date(s.inicio).toLocaleDateString('es-MX')}</td>
              <td>${s.t1_aciertos}/${s.t1_total}</td>
              <td>${seg(s.t1_segundos)}</td>
              <td>${si(s.t2_exacta)}</td>
              <td>${si(s.t3_correcta)}</td>
              <td>${si(s.t4_correcta)}</td>
              <td>${seg(s.segundos_totales)}</td>
              <td>${si(s.cumple_hipotesis)}</td>
            </tr>`).join('')}</tbody>
        </table>
      </div>
      <p class="meta" style="text-align:center"><a href="#/">Volver al inicio</a></p>`;
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="card empty">No se pudo cargar el reporte. Revisa tu conexión.</div>';
  }
}
