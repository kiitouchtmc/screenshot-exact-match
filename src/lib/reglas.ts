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
export const DISCIPLINAS = ["Boxeo", "MMA", "Artes Marciales", "Mini Gym"] as const;
export const BENEFICIOS = [
  "Pase invitado para traer un amigo",
  "Sesión extra de mini-gym",
  "Descuento en implementos",
  "Beneficio de renovación",
] as const;

export interface LocalReglas {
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
  | { ok: false; motivo: "vencido" | "tarjeta_completa" | "tarjeta_incompleta" | "reto_incompleto" };

/** +1 sello por asistencia. Bloqueado con plan vencido o tarjeta completa sin canjear. */
export function aplicarAsistencia(local: LocalReglas, cliente: ClienteReglas, hoy: string): ResultadoRegla {
  if (calcularEstadoPlan(local, cliente, hoy) === "vencido") return { ok: false, motivo: "vencido" };
  const expirado = cicloExpirado(local, cliente, hoy);
  const sellos = expirado ? 0 : cliente.sellos_actuales;
  if (sellos >= local.meta_sellos) return { ok: false, motivo: "tarjeta_completa" };

  const lunesHoy = lunesDe(hoy);
  const lunesUltima = cliente.ultima_asistencia ? lunesDe(cliente.ultima_asistencia) : null;
  let racha = cliente.racha_semanal;
  let reto = cliente.reto_3_semanas_progreso;
  if (lunesUltima === lunesHoy) {
    racha += 1;
  } else {
    racha = 1;
    if (reto < 3) {
      const semanaSeguida = lunesUltima !== null && diasEntre(lunesUltima, lunesHoy) === 7;
      reto = semanaSeguida ? reto + 1 : 1;
    }
  }
  return {
    ok: true,
    cambios: {
      sellos_actuales: sellos + 1,
      fecha_inicio_ciclo_sellos: sellos === 0 || !cliente.fecha_inicio_ciclo_sellos ? hoy : cliente.fecha_inicio_ciclo_sellos,
      racha_semanal: racha,
      reto_3_semanas_progreso: reto,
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

/** Bono del reto: +1 sello al completar 3 semanas seguidas; reinicia el reto. */
export function aplicarBonoReto(local: LocalReglas, cliente: ClienteReglas, hoy: string): ResultadoRegla {
  if (calcularEstadoPlan(local, cliente, hoy) === "vencido") return { ok: false, motivo: "vencido" };
  if (cliente.reto_3_semanas_progreso < 3) return { ok: false, motivo: "reto_incompleto" };
  const sellos = sellosVigentes(local, cliente, hoy);
  if (sellos >= local.meta_sellos) return { ok: false, motivo: "tarjeta_completa" };
  return {
    ok: true,
    cambios: {
      sellos_actuales: sellos + 1,
      fecha_inicio_ciclo_sellos: sellos === 0 || !cliente.fecha_inicio_ciclo_sellos ? hoy : cliente.fecha_inicio_ciclo_sellos,
      reto_3_semanas_progreso: 0,
    },
  };
}

// ---- Formas de datos que viajan al navegador ----

export interface LocalVista {
  id: string;
  nombre: string;
  slug: string;
  logo_url: string | null;
  rubro: string;
  meta_sellos: number;
  dias_expiracion_ciclo: number | null;
  requiere_mensualidad: boolean;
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
  cumple_hoy: boolean;
}

export interface AvisoVista {
  id: string;
  tipo: string;
  texto: string;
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
