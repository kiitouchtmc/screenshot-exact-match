CREATE TABLE public.locales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  slug text NOT NULL UNIQUE,
  logo_url text,
  rubro text NOT NULL DEFAULT 'dojo' CHECK (rubro IN ('dojo','cafeteria','barberia','peluqueria','restaurante')),
  meta_sellos integer NOT NULL DEFAULT 8 CHECK (meta_sellos IN (4,6,8,12)),
  dias_expiracion_ciclo integer CHECK (dias_expiracion_ciclo IS NULL OR dias_expiracion_ciclo IN (30,60,90,180,365)),
  requiere_mensualidad boolean NOT NULL DEFAULT true,
  mensaje_lunes text NOT NULL DEFAULT '',
  pin_dueno text NOT NULL,
  color_primario text,
  pin_intentos integer NOT NULL DEFAULT 0,
  pin_bloqueado_hasta timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id uuid NOT NULL REFERENCES public.locales(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  telefono text NOT NULL DEFAULT '',
  fecha_nacimiento date,
  disciplina_o_nota text NOT NULL DEFAULT '',
  meta_personal text NOT NULL DEFAULT '',
  fecha_inicio date NOT NULL DEFAULT CURRENT_DATE,
  fecha_vencimiento_plan date,
  estado_plan text NOT NULL DEFAULT 'activo' CHECK (estado_plan IN ('activo','por_vencer','vencido')),
  sellos_actuales integer NOT NULL DEFAULT 0 CHECK (sellos_actuales >= 0),
  fecha_inicio_ciclo_sellos date,
  racha_semanal integer NOT NULL DEFAULT 0,
  reto_3_semanas_progreso integer NOT NULL DEFAULT 0,
  recompensas_canjeadas integer NOT NULL DEFAULT 0,
  ultima_asistencia date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clientes_local_id_idx ON public.clientes (local_id);
CREATE INDEX clientes_local_nombre_idx ON public.clientes (local_id, nombre);

CREATE TABLE public.avisos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id uuid NOT NULL REFERENCES public.locales(id) ON DELETE CASCADE,
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'general',
  texto text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX avisos_cliente_id_idx ON public.avisos (cliente_id, created_at DESC);
CREATE INDEX avisos_local_id_idx ON public.avisos (local_id);

-- Solo el servidor de la app (service_role) accede; sin políticas para anon/authenticated a propósito.
GRANT ALL ON public.locales, public.clientes, public.avisos TO service_role;
ALTER TABLE public.locales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avisos ENABLE ROW LEVEL SECURITY;

INSERT INTO public.locales (id, nombre, slug, rubro, meta_sellos, dias_expiracion_ciclo, requiere_mensualidad, mensaje_lunes, pin_dueno)
VALUES ('00000000-0000-4000-8000-000000000001', 'EYEXEL artes marciales', 'eyexel', 'dojo', 8, NULL, true,
  'Nueva semana, nuevo round. La constancia le gana al talento: nos vemos en el tatami.', '1234');

INSERT INTO public.clientes (local_id, nombre, telefono, fecha_nacimiento, disciplina_o_nota, fecha_inicio, fecha_vencimiento_plan, estado_plan, sellos_actuales, fecha_inicio_ciclo_sellos, racha_semanal, reto_3_semanas_progreso, ultima_asistencia)
VALUES
 ('00000000-0000-4000-8000-000000000001', 'Alumno Demo Activo', '+56 9 0000 0001', '1995-03-14', 'Boxeo', CURRENT_DATE - 10, CURRENT_DATE + 20, 'activo', 5, CURRENT_DATE - 9, 2, 2, CURRENT_DATE - 1),
 ('00000000-0000-4000-8000-000000000001', 'Alumna Demo Por Vencer', '+56 9 0000 0002', '2000-08-02', 'MMA', CURRENT_DATE - 26, CURRENT_DATE + 4, 'por_vencer', 8, CURRENT_DATE - 25, 1, 1, CURRENT_DATE - 2),
 ('00000000-0000-4000-8000-000000000001', 'Alumno Demo Vencido', '+56 9 0000 0003', '1988-11-23', 'Mini Gym', CURRENT_DATE - 45, CURRENT_DATE - 6, 'vencido', 2, CURRENT_DATE - 40, 0, 0, CURRENT_DATE - 15);