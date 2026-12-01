-- Ejecutar en Supabase → SQL Editor → New query → Run
-- Tablas del snippet "¿Qué cocino?" (Gloria). Conviven con las del snippet "Mi alacena".

create table if not exists public.cocina_sesiones (
  id uuid primary key,
  participante text not null,
  version text not null,
  inicio timestamptz not null default now(),
  fin timestamptz,
  completada boolean not null default false,
  -- Tarea 1: elegir 3 recetas que se puedan hacer sin comprar nada
  t1_segundos numeric, t1_aciertos int, t1_total int, t1_cambios int,
  -- Tarea 2: armar la lista con solo lo que falta para una receta
  t2_segundos numeric, t2_faltantes_correctos int, t2_faltantes_total int, t2_sobrantes int, t2_exacta boolean, t2_cambios int,
  -- Tarea 3: elegir una receta con pollo que se pueda hacer ya
  t3_segundos numeric, t3_receta text, t3_correcta boolean, t3_cambios int,
  -- Tarea 4: contar recetas posibles cuando cambia la alacena
  t4_segundos numeric, t4_respuesta int, t4_valor_real int, t4_correcta boolean,
  tareas_correctas int,
  segundos_totales numeric,
  cumple_hipotesis boolean,
  detalle jsonb
);

create table if not exists public.cocina_eventos (
  id bigint generated always as identity primary key,
  sesion_id uuid not null references public.cocina_sesiones(id) on delete cascade,
  tipo text not null,
  datos jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now()
);

create index if not exists cocina_eventos_sesion_idx on public.cocina_eventos (sesion_id);
create index if not exists cocina_sesiones_version_idx on public.cocina_sesiones (version);

alter table public.cocina_sesiones enable row level security;
alter table public.cocina_eventos enable row level security;

create policy "cocina inserta sesiones" on public.cocina_sesiones for insert to anon with check (true);
create policy "cocina actualiza sesiones" on public.cocina_sesiones for update to anon using (true) with check (true);
create policy "cocina lee sesiones" on public.cocina_sesiones for select to anon using (true);
create policy "cocina inserta eventos" on public.cocina_eventos for insert to anon with check (true);
create policy "cocina lee eventos" on public.cocina_eventos for select to anon using (true);

grant select, insert, update on public.cocina_sesiones to anon;
grant select, insert on public.cocina_eventos to anon;
