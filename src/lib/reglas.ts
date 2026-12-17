// Reglas de negocio puras (sin acceso a datos): estado del plan, sellos, rachas y pagos.
// Las fechas son cadenas "AAAA-MM-DD".

export type EstadoPlan = "activo" | "por_vencer" | "vencido";

export const METAS_SELLOS = [4, 6, 8, 12] as const;
export const DIAS_EXPIRACION = [30, 60, 90, 180, 365] as const;
export const RUBROS = ["dojo", "cafeteria", "barberia", "peluqueria", "restaurante"] as const;
export const MAX_LOCALES = 20;
export const MAX_CLIENTES_POR_LOCAL = 300;
export const CUPOS_ACTIVOS = 150;
export const DIAS_PAGO = 30;
export const DIAS_AVISO_VENCIMIENTO = 5;
export const DIAS_ABANDONO = 10;
/** Plazo por defecto para reiniciar la tarjeta de sellos: 2 meses. */
export const DIAS_REINICIO_DEFECTO = 60;
export const DISCIPLINAS = ["Boxeo", "MMA", "Artes Marciales", "Mini Gym"] as const;
export const DIAS_SELLOS = ["lunes_viernes", "lunes_miercoles", "martes_viernes", "solo_viernes", "solo_martes", "solo_jueves", "personalizado"] as const;
export type DiasSellosTipo = (typeof DIAS_SELLOS)[number];
export const DIAS_SELLOS_LABEL: Record<DiasSellosTipo, string> = {
  lunes_viernes: "Lunes a viernes", lunes_miercoles: "Lunes a miércoles", martes_viernes: "Martes a viernes",
  solo_viernes: "Solo los viernes", solo_martes: "Solo los martes", solo_jueves: "Solo los jueves", personalizado: "Libre elección / Personalizado",
};
export const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
const DIAS_POR_TIPO: Record<DiasSellosTipo, readonly number[]> = {
  lunes_viernes: [1, 2, 3, 4, 5], lunes_miercoles: [1, 2, 3], martes_viernes: [2, 3, 4, 5],
  solo_viernes: [5], solo_martes: [2], solo_jueves: [4], personalizado: [],
};
/** El detalle personalizado guarda días (0=domingo) y una etiqueta en JSON. */
export function detalleDiasSellos(detalle: string | null | undefined): { dias: number[]; etiqueta: string } {
  try {
    const valor = JSON.parse(detalle || "{}") as { dias?: unknown; etiqueta?: unknown };
    return { dias: Array.isArray(valor.dias) ? valor.dias.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6) : [], etiqueta: typeof valor.etiqueta === "string" ? valor.etiqueta : "" };
  } catch { return { dias: [], etiqueta: detalle || "" }; }
}
export function diaSelloPermitido(local: Pick<LocalReglas, "dias_sellos_tipo" | "dias_sellos_detalle">, hoy: string): boolean {
  if (!local.dias_sellos_tipo) return true; // Conserva las reglas de locales aún no configurados.
  const dias = local.dias_sellos_tipo === "personalizado" ? detalleDiasSellos(local.dias_sellos_detalle).dias : DIAS_POR_TIPO[local.dias_sellos_tipo];
  // Una regla escrita sin días exactos se muestra al dueño, no se interpreta automáticamente.
  return (local.dias_sellos_tipo === "personalizado" && dias.length === 0) || dias.includes(new Date(aUtc(hoy)).getUTCDay());
}
export function resumenDiasSellos(local: Pick<LocalReglas, "dias_sellos_tipo" | "dias_sellos_detalle">): string {
  if (!local.dias_sellos_tipo) return "Días sin restricción";
  if (local.dias_sellos_tipo !== "personalizado") return DIAS_SELLOS_LABEL[local.dias_sellos_tipo];
  const { dias, etiqueta } = detalleDiasSellos(local.dias_sellos_detalle);
  return [dias.map((d) => DIAS_SEMANA[d]).join(", "), etiqueta].filter(Boolean).join(" · ") || "Días sin restricción";
}
export const BENEFICIOS = [
  "Pase invitado para traer un amigo",
  "Sesión extra de mini-gym",
  "Descuento en implementos",
  "Beneficio de renovación",
] as const;

export interface LocalReglas {
  dias_sellos_tipo?: DiasSellosTipo | null;
  dias_sellos_detalle?: string | null;
  meta_sellos: number;
  dias_expiracion_ciclo: number | null;
  requiere_mensualidad: boolean;
}

export interface ClienteReglas {
  estado_plan: string;
  fecha_vencimiento_plan: string | null;
  sellos_actuales: number;
  fecha_inicio_ciclo_sellos: string | null;
  racha_semanal: number;
  reto_3_semanas_progreso: number;
  recompensas_canjeadas: number;
  ultima_asistencia: string | null;
}

function aUtc(fecha: string): number {
  const [a, m, d] = fecha.split("-").map(Number);
  return Date.UTC(a ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Días desde `desde` hasta `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date(aUtc(fecha) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Lunes de la semana de la fecha dada. */
export function lunesDe(fecha: string): string {
  const dia = new Date(aUtc(fecha)).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, -((dia + 6) % 7));
}

export function hoyChile(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(ahora);
}

/** Un autorregistro nunca activa el plan ni entrega sellos. */
export function camposAutorregistro(requiereMensualidad: boolean, hoy: string) {
  return { fecha_inicio: hoy, estado_plan: requiereMensualidad ? "vencido" : "activo", fecha_vencimiento_plan: null,
    bienvenida_vista: false, sellos_actuales: 0, recompensas_canjeadas: 0, ultima_asistencia: null };
}

export function bienvenidaDisponible(local: Pick<LocalVista, "bienvenida_activa" | "bienvenida_texto">): boolean {
  return local.bienvenida_activa || !!local.bienvenida_texto.trim();
}

export function esCumpleanos(fechaNacimiento: string | null, hoy: string): boolean {
  return !!fechaNacimiento && fechaNacimiento.slice(5) === hoy.slice(5);
}

/**
 * Estado del plan. Sin mensualidad siempre es activo. Con mensualidad: vencido si se pausó
 * a mano o ya pasó la fecha; por vencer cuando faltan 5 días o menos; activo en otro caso.
 */
export function calcularEstadoPlan(
  local: Pick<LocalReglas, "requiere_mensualidad">,
  cliente: Pick<ClienteReglas, "estado_plan" | "fecha_vencimiento_plan">,
  hoy: string,
): EstadoPlan {
  if (!local.requiere_mensualidad) return "activo";
  if (cliente.estado_plan === "vencido") return "vencido";
  if (!cliente.fecha_vencimiento_plan) return "vencido";
  const faltan = diasEntre(hoy, cliente.fecha_vencimiento_plan);
  if (faltan < 0) return "vencido";
  if (faltan <= DIAS_AVISO_VENCIMIENTO) return "por_vencer";
  return "activo";
}

/** El ciclo de sellos expira si pasó el plazo desde el primer sello sin completar la tarjeta. */
export function cicloExpirado(
  local: LocalReglas,
  cliente: Pick<ClienteReglas, "sellos_actuales" | "fecha_inicio_ciclo_sellos">,
  hoy: string,
): boolean {
  if (local.dias_expiracion_ciclo == null || !cliente.fecha_inicio_ciclo_sellos) return false;
  if (cliente.sellos_actuales >= local.meta_sellos) return false;
  return diasEntre(cliente.fecha_inicio_ciclo_sellos, hoy) > local.dias_expiracion_ciclo;
}

/** Sellos que valen hoy (0 si el ciclo expiró). */
export function sellosVigentes(local: LocalReglas, cliente: ClienteReglas, hoy: string): number {
  return cicloExpirado(local, cliente, hoy) ? 0 : Math.min(cliente.sellos_actuales, local.meta_sellos);
}

/** Nueva fecha de vencimiento al registrar un pago: +30 días desde el vencimiento vigente, o desde hoy si ya venció. */
export function vencimientoTrasPago(vencimientoActual: string | null, hoy: string): string {
  const base = vencimientoActual && diasEntre(hoy, vencimientoActual) >= 0 ? vencimientoActual : hoy;
  return sumarDias(base, DIAS_PAGO);
}

export type CambiosCliente = Partial<
  Pick<
    ClienteReglas,
    | "sellos_actuales"
    | "fecha_inicio_ciclo_sellos"
    | "racha_semanal"
    | "reto_3_semanas_progreso"
    | "recompensas_canjeadas"
    | "ultima_asistencia"
  >
>;

export type ResultadoRegla =
  | { ok: true; cambios: CambiosCliente }
  | { ok: false; motivo: "vencido" | "tarjeta_completa" | "tarjeta_incompleta" | "sello_semanal" | "dia_no_permitido" };

/** ¿Ya recibió su sello en la semana (lunes a domingo) de `hoy`? */
export function selloEstaSemana(ultimaAsistencia: string | null, hoy: string): boolean {
  return !!ultimaAsistencia && lunesDe(ultimaAsistencia) === lunesDe(hoy);
}

/** +1 sello por asistencia, máximo uno por semana. Bloqueado con plan vencido o tarjeta completa sin canjear. */
export function aplicarAsistencia(local: LocalReglas, cliente: ClienteReglas, hoy: string): ResultadoRegla {
  if (calcularEstadoPlan(local, cliente, hoy) === "vencido") return { ok: false, motivo: "vencido" };
  const expirado = cicloExpirado(local, cliente, hoy);
  const sellos = expirado ? 0 : cliente.sellos_actuales;
  if (sellos >= local.meta_sellos) return { ok: false, motivo: "tarjeta_completa" };
  if (selloEstaSemana(cliente.ultima_asistencia, hoy)) return { ok: false, motivo: "sello_semanal" };
  if (!diaSelloPermitido(local, hoy)) return { ok: false, motivo: "dia_no_permitido" };
  return {
    ok: true,
    cambios: {
      sellos_actuales: sellos + 1,
      fecha_inicio_ciclo_sellos: sellos === 0 || !cliente.fecha_inicio_ciclo_sellos ? hoy : cliente.fecha_inicio_ciclo_sellos,
      racha_semanal: 1,
      ultima_asistencia: hoy,
    },
  };
}

/** Canje: solo con la tarjeta completa; reinicia el contador a 0. */
export function aplicarCanje(local: LocalReglas, cliente: ClienteReglas, hoy: string): ResultadoRegla {
  if (calcularEstadoPlan(local, cliente, hoy) === "vencido") return { ok: false, motivo: "vencido" };
  if (sellosVigentes(local, cliente, hoy) < local.meta_sellos) return { ok: false, motivo: "tarjeta_incompleta" };
  return {
    ok: true,
    cambios: {
      sellos_actuales: 0,
      fecha_inicio_ciclo_sellos: null,
      recompensas_canjeadas: cliente.recompensas_canjeadas + 1,
    },
  };
}

// ---- Formas de datos que viajan al navegador ----

export interface LocalVista {
  dias_sellos_tipo: DiasSellosTipo | null;
  dias_sellos_detalle: string | null;
  bienvenida_activa: boolean;
  bienvenida_texto: string;
  bienvenida_video_url: string | null;
  modulo_combates: boolean;
  id: string;
  nombre: string;
  slug: string;
  logo_url: string | null;
  rubro: string;
  meta_sellos: number;
  dias_expiracion_ciclo: number | null;
  requiere_mensualidad: boolean;
  combates_habilitados: boolean;
  bienvenida_habilitada: boolean;
  mensaje_lunes: string;
  color_primario: string | null;
}

export interface ClienteVista {
  id: string;
  local_id: string;
  nombre: string;
  telefono: string;
  fecha_nacimiento: string | null;
  disciplina_o_nota: string;
  meta_personal: string;
  fecha_inicio: string;
  fecha_vencimiento_plan: string | null;
  estado: EstadoPlan;
  dias_restantes: number | null;
  sellos_actuales: number;
  racha_semanal: number;
  reto_3_semanas_progreso: number;
  recompensas_canjeadas: number;
  ultima_asistencia: string | null;
  sello_semana: boolean;
  cumple_hoy: boolean;
  bienvenida_vista: boolean;
  codigo_corto: string | null;
}

export interface AvisoVista {
  id: string;
  tipo: string;
  texto: string;
  fecha: string;
}

export interface MovimientoPase {
  id: string;
  tipo: string;
  detalle: string;
  fecha: string;
}

export type Fallo = { ok: false; error: string; sesion?: true };
export type Res<T = object> = ({ ok: true } & T) | Fallo;

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function formatoFecha(fecha: string | null): string {
  if (!fecha) return "—";
  const [a, m, d] = fecha.slice(0, 10).split("-");
  return `${Number(d)} ${MESES[Number(m) - 1] ?? ""} ${a}`;
}
