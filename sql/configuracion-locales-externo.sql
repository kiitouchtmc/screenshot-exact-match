-- Aplicar únicamente en el proyecto externo del dueño.
-- Tablas confirmadas: negocios y miembros. No crea tablas paralelas.
-- Conserva filas, códigos, configuraciones previas y todas las políticas de acceso.
begin;

alter table public.negocios add column if not exists dias_sellos_tipo text;
alter table public.negocios add column if not exists dias_sellos_detalle text;
alter table public.negocios add column if not exists bienvenida_texto text default '';
alter table public.negocios add column if not exists bienvenida_video_url text;
alter table public.negocios add column if not exists requiere_mensualidad boolean default true;

-- Solo copiar los switches antiguos cuando se añade por primera vez su nuevo nombre.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'negocios' and column_name = 'bienvenida_activa') then
    alter table public.negocios add column bienvenida_activa boolean default false;
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'negocios' and column_name = 'bienvenida_habilitada') then
      update public.negocios set bienvenida_activa = coalesce(bienvenida_habilitada, false);
    end if;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'negocios' and column_name = 'modulo_combates') then
    alter table public.negocios add column modulo_combates boolean default false;
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'negocios' and column_name = 'combates_habilitados') then
      update public.negocios set modulo_combates = coalesce(combates_habilitados, false);
    end if;
  end if;
end $$;

alter table public.negocios alter column bienvenida_activa set default false;
alter table public.miembros add column if not exists bienvenida_vista boolean default false;
alter table public.miembros add column if not exists codigo_corto text;

-- No sustituir códigos existentes. Asignar EYX-001, EYX-002... a fichas sin código,
-- omitiendo valores ya usados. El bloqueo evita que un alta compita con este backfill.
lock table public.miembros in share row exclusive mode;
do $$
declare
  miembro_id uuid;
  numero bigint := 1;
  candidato text;
begin
  for miembro_id in select id from public.miembros where codigo_corto is null order by id loop
    loop
      candidato := 'EYX-' || case when numero < 1000 then lpad(numero::text, 3, '0') else numero::text end;
      exit when not exists (select 1 from public.miembros where codigo_corto = candidato);
      numero := numero + 1;
    end loop;
    update public.miembros set codigo_corto = candidato where id = miembro_id and codigo_corto is null;
    numero := numero + 1;
  end loop;
end $$;
create unique index if not exists miembros_codigo_corto_key on public.miembros(codigo_corto) where codigo_corto is not null;

comment on column public.negocios.dias_sellos_tipo is 'Días habilitados; NULL conserva locales previos sin restricción. Opciones: lunes_viernes, lunes_miercoles, martes_viernes, solo_viernes, solo_martes, solo_jueves, personalizado.';
comment on column public.negocios.dias_sellos_detalle is 'JSON de texto: dias (0 domingo a 6 sábado), etiqueta. Etiqueta sola requiere verificación manual en recepción.';

-- No conceder acceso público ni cambiar RLS: alumnos, PIN e historial son privados.
notify pgrst, 'reload schema';
commit;