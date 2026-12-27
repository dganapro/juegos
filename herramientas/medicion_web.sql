-- Visitas y mensajes de la web de GanaDev Games (Supabase "gaviota-salas", cuenta personal).
-- Pegar entero en SQL Editor y pulsar Run. Se puede repetir sin perder datos.
-- La web solo puede llamar a visita_web() y mensaje_web(); nadie de fuera puede leer nada.
-- Visitas: un número al azar por navegador, sin nombre, correo ni IP. Todo se borra a los 180 días.
create schema if not exists web;
revoke all on schema web from public, anon, authenticated;

create table if not exists web.eventos (
	id bigint generated always as identity primary key,
	at timestamptz not null default now(),
	visitante uuid not null,
	evento text not null,
	equipo text not null,
	origen text not null
);
create index if not exists web_eventos_at on web.eventos (at);
create index if not exists web_eventos_visitante on web.eventos (visitante, at);
alter table web.eventos enable row level security;

create table if not exists web.mensajes (
	id bigint generated always as identity primary key,
	at timestamptz not null default now(),
	visitante uuid not null,
	tema text not null,
	texto text not null,
	contacto text not null,
	equipo text not null
);
create index if not exists web_mensajes_at on web.mensajes (at);
alter table web.mensajes enable row level security;
revoke all on all tables in schema web from public, anon, authenticated;

create or replace function public.visita_web(p_visitante uuid, p_evento text, p_equipo text, p_origen text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
	if p_visitante is null
		or coalesce(p_evento, '') not in ('visita', 'jugar', 'descargar', 'video')
		or coalesce(p_equipo, '') not in ('celular', 'computador')
		or coalesce(p_origen, '') !~ '^[a-z0-9._-]{1,40}$' then
		return false;
	end if;
	-- Topes por visitante y en total, para que nadie pueda llenar la base gratuita.
	if (select count(*) from web.eventos where visitante = p_visitante and at > now() - interval '1 day') >= 60
		or (select count(*) from web.eventos where at > now() - interval '1 day') >= 20000 then
		return false;
	end if;
	insert into web.eventos (visitante, evento, equipo, origen) values (p_visitante, p_evento, p_equipo, p_origen);
	if random() < 0.02 then
		delete from web.eventos where at < now() - interval '180 days';
		delete from web.mensajes where at < now() - interval '180 days';
	end if;
	return true;
end $$;

create or replace function public.mensaje_web(p_visitante uuid, p_tema text, p_texto text, p_contacto text, p_equipo text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
	if p_visitante is null
		or coalesce(p_tema, '') not in ('error', 'idea', 'otro')
		or coalesce(p_equipo, '') not in ('celular', 'computador')
		or length(trim(coalesce(p_texto, ''))) not between 5 and 1500
		or length(coalesce(p_contacto, '')) > 120 then
		return false;
	end if;
	if (select count(*) from web.mensajes where visitante = p_visitante and at > now() - interval '1 day') >= 5
		or (select count(*) from web.mensajes where at > now() - interval '1 day') >= 200 then
		return false;
	end if;
	insert into web.mensajes (visitante, tema, texto, contacto, equipo)
	values (p_visitante, p_tema, trim(p_texto), trim(coalesce(p_contacto, '')), p_equipo);
	return true;
end $$;

revoke execute on function public.visita_web(uuid, text, text, text) from public;
revoke execute on function public.mensaje_web(uuid, text, text, text, text) from public;
grant execute on function public.visita_web(uuid, text, text, text) to anon, authenticated;
grant execute on function public.mensaje_web(uuid, text, text, text, text) to anon, authenticated;

-- =====================================================================
-- Consultas para ti (SQL Editor):
--   select * from web.resumen;     por día: visitantes, cuántos pulsaron Jugar, Descargar y vieron el video
--   select * from web.origenes;    de dónde llegan y qué parte pulsa Jugar
--   select at, tema, texto, contacto from web.mensajes order by at desc;
-- =====================================================================
create or replace view web.resumen as
select (at at time zone 'America/Santiago')::date as dia,
	count(distinct visitante) as visitantes,
	count(distinct visitante) filter (where evento = 'jugar') as pulsaron_jugar,
	count(distinct visitante) filter (where evento = 'descargar') as descargaron,
	count(distinct visitante) filter (where evento = 'video') as vieron_video,
	count(distinct visitante) filter (where equipo = 'celular') as desde_celular
from web.eventos group by 1 order by 1 desc;

create or replace view web.origenes as
select origen, count(distinct visitante) as visitantes,
	count(distinct visitante) filter (where evento = 'jugar') as pulsaron_jugar
from web.eventos group by origen order by visitantes desc;
revoke all on web.resumen, web.origenes from public, anon, authenticated;
