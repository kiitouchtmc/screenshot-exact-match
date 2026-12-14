-- Estructura aditiva para el proyecto Supabase externo de EYEXEL.
-- No elimina tablas, columnas ni datos. Ejecutar en ese proyecto, no en Lovable Cloud.
-- La clave pública no puede ejecutar este SQL ni cambiar políticas RLS.

create table if not exists public.negocios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null,
  logo_url text,
  rubro text not null default 'dojo',
  meta_sellos integer not null default 8,
  dias_expiracion_ciclo integer,
  requiere_mensualidad boolean not null default true,
  combates_habilitados boolean not null default false,
  bienvenida_habilitada boolean not null default true,
  mensaje_lunes text not null default '',
  pin_dueno text not null,
  color_primario text,
  pin_intentos integer not null default 0,
  pin_bloqueado_hasta timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.miembros (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.negocios(id) on delete cascade,
  nombre text not null,
  telefono text not null default '',
  fecha_nacimiento date,
  disciplina_o_nota text not null default '',
  meta_personal text not null default '',
  fecha_inicio date not null default current_date,
  fecha_vencimiento_plan date,
  estado_plan text not null default 'activo',
  sellos_actuales integer not null default 0,
  fecha_inicio_ciclo_sellos date,
  racha_semanal integer not null default 0,
  reto_3_semanas_progreso integer not null default 0,
  recompensas_canjeadas integer not null default 0,
  ultima_asistencia date,
  bienvenida_vista boolean not null default false,
  codigo_corto text,
  created_at timestamptz not null default now()
);

create table if not exists public.registros (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.negocios(id) on delete cascade,
  cliente_id uuid not null references public.miembros(id) on delete cascade,
  tipo text not null,
  detalle text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.negocios(id) on delete cascade,
  titulo text not null,
  descripcion text not null default '',
  fecha_evento timestamptz,
  estado text not null default 'programado',
  created_at timestamptz not null default now()
);

create table if not exists public.recompensas_y_alertas (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.negocios(id) on delete cascade,
  cliente_id uuid not null references public.miembros(id) on delete cascade,
  tipo text not null default 'general',
  texto text not null,
  created_at timestamptz not null default now()
);

-- Columnas requeridas cuando las tablas ya existían. Son cambios exclusivamente aditivos.
alter table public.negocios add column if not exists nombre text;
alter table public.negocios add column if not exists slug text;
alter table public.negocios add column if not exists logo_url text;
alter table public.negocios add column if not exists rubro text default 'dojo';
alter table public.negocios add column if not exists meta_sellos integer default 8;
alter table public.negocios add column if not exists dias_expiracion_ciclo integer;
alter table public.negocios add column if not exists requiere_mensualidad boolean default true;
alter table public.negocios add column if not exists combates_habilitados boolean default false;
alter table public.negocios add column if not exists bienvenida_habilitada boolean default true;
alter table public.negocios add column if not exists mensaje_lunes text default '';
alter table public.negocios add column if not exists pin_dueno text;
alter table public.negocios add column if not exists color_primario text;
alter table public.negocios add column if not exists pin_intentos integer default 0;
alter table public.negocios add column if not exists pin_bloqueado_hasta timestamptz;
alter table public.negocios add column if not exists created_at timestamptz default now();

alter table public.miembros add column if not exists local_id uuid references public.negocios(id) on delete cascade;
alter table public.miembros add column if not exists nombre text;
alter table public.miembros add column if not exists telefono text default '';
alter table public.miembros add column if not exists fecha_nacimiento date;
alter table public.miembros add column if not exists disciplina_o_nota text default '';
alter table public.miembros add column if not exists meta_personal text default '';
alter table public.miembros add column if not exists fecha_inicio date default current_date;
alter table public.miembros add column if not exists fecha_vencimiento_plan date;
alter table public.miembros add column if not exists estado_plan text default 'activo';
alter table public.miembros add column if not exists sellos_actuales integer default 0;
alter table public.miembros add column if not exists fecha_inicio_ciclo_sellos date;
alter table public.miembros add column if not exists racha_semanal integer default 0;
alter table public.miembros add column if not exists reto_3_semanas_progreso integer default 0;
alter table public.miembros add column if not exists recompensas_canjeadas integer default 0;
alter table public.miembros add column if not exists ultima_asistencia date;
alter table public.miembros add column if not exists bienvenida_vista boolean default false;
alter table public.miembros add column if not exists codigo_corto text;
alter table public.miembros add column if not exists created_at timestamptz default now();

alter table public.registros add column if not exists local_id uuid references public.negocios(id) on delete cascade;
alter table public.registros add column if not exists cliente_id uuid references public.miembros(id) on delete cascade;
alter table public.registros add column if not exists tipo text;
alter table public.registros add column if not exists detalle text default '';
alter table public.registros add column if not exists created_at timestamptz default now();

alter table public.eventos add column if not exists local_id uuid references public.negocios(id) on delete cascade;
alter table public.eventos add column if not exists titulo text;
alter table public.eventos add column if not exists descripcion text default '';
alter table public.eventos add column if not exists fecha_evento timestamptz;
alter table public.eventos add column if not exists estado text default 'programado';
alter table public.eventos add column if not exists created_at timestamptz default now();

alter table public.recompensas_y_alertas add column if not exists local_id uuid references public.negocios(id) on delete cascade;
alter table public.recompensas_y_alertas add column if not exists cliente_id uuid references public.miembros(id) on delete cascade;
alter table public.recompensas_y_alertas add column if not exists tipo text default 'general';
alter table public.recompensas_y_alertas add column if not exists texto text;
alter table public.recompensas_y_alertas add column if not exists created_at timestamptz default now();

create unique index if not exists negocios_slug_key on public.negocios (slug);
create unique index if not exists miembros_codigo_corto_key on public.miembros (codigo_corto) where codigo_corto is not null;
create index if not exists miembros_local_nombre_idx on public.miembros (local_id, nombre);
create index if not exists registros_cliente_fecha_idx on public.registros (cliente_id, created_at desc);
create index if not exists registros_local_fecha_idx on public.registros (local_id, created_at desc);
create index if not exists eventos_local_fecha_idx on public.eventos (local_id, fecha_evento);
create index if not exists alertas_cliente_fecha_idx on public.recompensas_y_alertas (cliente_id, created_at desc);

alter table public.negocios enable row level security;
alter table public.miembros enable row level security;
alter table public.registros enable row level security;
alter table public.eventos enable row level security;
alter table public.recompensas_y_alertas enable row level security;

-- Sin políticas públicas permisivas: una clave pública no debe exponer alumnos, PIN ni historial.
-- La aplicación mostrará cualquier error de permisos en pantalla, sin simular operaciones exitosas.
