// Capa de datos: guarda sesiones y eventos en Supabase.
// Si config.js no tiene credenciales, usa el navegador (solo para pruebas locales) y lo avisa en pantalla.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const conectado = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.startsWith('TU-') && !SUPABASE_ANON_KEY.startsWith('TU-'));

let client = null;
async function sb() {
  if (!client) {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}

// ---- respaldo local (solo pruebas) ----
const LK = 'snippet-cocina-local';
const local = () => { try { return JSON.parse(localStorage.getItem(LK)) || { sesiones: [], eventos: [] }; } catch { return { sesiones: [], eventos: [] }; } };
const guardarLocal = (d) => { try { localStorage.setItem(LK, JSON.stringify(d)); } catch { /* */ } };

export async function crearSesion(row) {
  if (!conectado) { const d = local(); d.sesiones.push(row); guardarLocal(d); return; }
  const { error } = await (await sb()).from('cocina_sesiones').insert(row);
  if (error) throw error;
}

export async function actualizarSesion(id, cambios) {
  if (!conectado) {
    const d = local(); const s = d.sesiones.find((x) => x.id === id);
    if (s) Object.assign(s, cambios); guardarLocal(d); return;
  }
  const { error } = await (await sb()).from('cocina_sesiones').update(cambios).eq('id', id);
  if (error) throw error;
}

export function registrarEvento(sesion_id, tipo, datos = {}) {
  const row = { sesion_id, tipo, datos, creado_en: new Date().toISOString() };
  if (!conectado) { const d = local(); d.eventos.push(row); guardarLocal(d); return; }
  sb().then((c) => c.from('cocina_eventos').insert(row)).then((r) => r?.error && console.error(r.error))
    .catch((e) => console.error(e));
}

export async function leerSesion(id) {
  if (!conectado) return local().sesiones.find((x) => x.id === id) || null;
  const { data, error } = await (await sb()).from('cocina_sesiones').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function leerSesiones(version) {
  if (!conectado) return local().sesiones.filter((s) => s.version === version && s.completada);
  const { data, error } = await (await sb()).from('cocina_sesiones').select('*')
    .eq('version', version).eq('completada', true).order('inicio', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function contarEventos(sesion_id) {
  if (!conectado) return local().eventos.filter((e) => e.sesion_id === sesion_id).length;
  const { count, error } = await (await sb()).from('cocina_eventos')
    .select('*', { count: 'exact', head: true }).eq('sesion_id', sesion_id);
  if (error) throw error;
  return count || 0;
}
