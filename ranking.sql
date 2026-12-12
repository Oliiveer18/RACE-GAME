-- Ranking global de Autopista al Límite (carreras online de 5 km).
-- Pégalo entero en Supabase → SQL Editor → Run.
create table if not exists public.ranking (
  uid text not null,
  tipo text not null check (tipo in ('moto','coche')),
  nombre text not null check (char_length(nombre) between 1 and 14),
  vehiculo text not null check (char_length(vehiculo) <= 24),
  tiempo_ms int not null check (tiempo_ms between 40000 and 1800000),
  vmax int not null default 0 check (vmax between 0 and 600),
  actualizado timestamptz not null default now(),
  primary key (uid, tipo)
);
create index if not exists ranking_tiempo on public.ranking (tipo, tiempo_ms);
alter table public.ranking enable row level security;
drop policy if exists "lectura publica" on public.ranking;
create policy "lectura publica" on public.ranking for select using (true);
-- No hay políticas de insert/update/delete: nadie puede escribir directamente, solo a través de la función de abajo.
revoke all on public.ranking from anon, authenticated;
grant select on public.ranking to anon, authenticated;

create or replace function public.enviar_tiempo(p_uid text, p_tipo text, p_nombre text, p_vehiculo text, p_ms int, p_vmax int)
returns void language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if p_tipo not in ('moto','coche') or p_ms is null or p_ms < 40000 or p_ms > 1800000 or char_length(coalesce(p_uid,'')) < 8 or char_length(p_uid) > 64 then
    raise exception 'datos no validos';
  end if;
  n := left(trim(regexp_replace(coalesce(p_nombre,''), '[^[:alnum:] _.-]', '', 'g')), 14);
  if n = '' then n := 'PILOTO'; end if;
  -- máximo un envío cada 15 s por jugador
  if exists (select 1 from ranking where uid = p_uid and actualizado > now() - interval '15 seconds') then return; end if;
  insert into ranking (uid, tipo, nombre, vehiculo, tiempo_ms, vmax)
  values (p_uid, p_tipo, n, left(coalesce(p_vehiculo,''), 24), p_ms, greatest(0, least(coalesce(p_vmax,0), 600)))
  on conflict (uid, tipo) do update
    set nombre = excluded.nombre,
        vehiculo = case when excluded.tiempo_ms < ranking.tiempo_ms then excluded.vehiculo else ranking.vehiculo end,
        vmax = case when excluded.tiempo_ms < ranking.tiempo_ms then excluded.vmax else ranking.vmax end,
        tiempo_ms = least(excluded.tiempo_ms, ranking.tiempo_ms),
        actualizado = now();
end $$;
revoke all on function public.enviar_tiempo(text, text, text, text, int, int) from public;
grant execute on function public.enviar_tiempo(text, text, text, text, int, int) to anon, authenticated;
