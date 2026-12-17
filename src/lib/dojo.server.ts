// Acceso directo y obligatorio al Supabase externo del dueño. No hay datos ficticios
// ni respaldo local: cualquier fallo de red, tabla o permiso se devuelve para mostrarlo.
import { supabaseExterno } from "./supabase-externo";
import {
  aplicarAsistencia,
  camposAutorregistro,
  bienvenidaDisponible,
  type MovimientoPase,
  aplicarCanje,
  selloEstaSemana,
  calcularEstadoPlan,
  cicloExpirado,
  CUPOS_ACTIVOS,
  diasEntre,
  esCumpleanos,
  hoyChile,
  MAX_CLIENTES_POR_LOCAL,
  MAX_LOCALES,
  sellosVigentes,
  sumarDias,
  vencimientoTrasPago,
  type AvisoVista,
  type ClienteVista,
  type Fallo,
  type LocalVista,
  type DiasSellosTipo,
  resumenDiasSellos,
  type Res,
  type ResultadoRegla,
} from "./reglas";

export interface NegocioRow {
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
  dias_sellos_tipo: DiasSellosTipo | null;
  dias_sellos_detalle: string | null;
  bienvenida_activa: boolean;
  bienvenida_texto: string;
  bienvenida_video_url: string | null;
  modulo_combates: boolean;
  mensaje_lunes: string;
  pin_dueno: string;
  color_primario: string | null;
  pin_intentos: number;
  pin_bloqueado_hasta: string | null;
  created_at: string;
}

export interface MiembroRow {
  id: string;
  local_id: string;
  nombre: string;
  telefono: string;
  fecha_nacimiento: string | null;
  disciplina_o_nota: string;
  meta_personal: string;
  fecha_inicio: string;
  fecha_vencimiento_plan: string | null;
  estado_plan: string;
  sellos_actuales: number;
  fecha_inicio_ciclo_sellos: string | null;
  racha_semanal: number;
  reto_3_semanas_progreso: number;
  recompensas_canjeadas: number;
  ultima_asistencia: string | null;
  bienvenida_vista: boolean;
  codigo_corto: string | null;
  created_at: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODIGO = /^(?:[a-z0-9]{6,12}|#?EYX-[a-z0-9]{3,12})$/i;
const fallo = (error: string): Fallo => ({ ok: false, error });
const SESION: Fallo = { ok: false, error: "Tu sesión expiró. Vuelve a ingresar.", sesion: true };

type ErrorRemoto = { message: string; code?: string; hint?: string | null; details?: string | null };
function textoError(tabla: string, error: ErrorRemoto): string {
  const detalle = error.hint || error.details;
  return `Supabase · ${tabla}: ${error.message}${error.code ? ` [${error.code}]` : ""}${detalle ? ` — ${detalle}` : ""}`;
}
function falloError(tabla: string, error: ErrorRemoto | null): Fallo {
  return fallo(error ? textoError(tabla, error) : `Supabase · ${tabla}: la operación no devolvió confirmación.`);
}

// ---------- Sesiones firmadas (solo acceso; nunca sustituyen datos de la base) ----------
type Sesion = { r: "dueno"; l: string; exp: number } | { r: "admin"; exp: number };
const enc = new TextEncoder();
const HORAS_SESION = 12;

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function deB64url(s: string): string {
  return atob(s.replace(/-/g, "+").replace(/_/g, "/"));
}
async function firma(texto: string): Promise<string> {
  const secreto = process.env["SESSION_SECRET"];
  if (!secreto) throw new Error("SESSION_SECRET no está configurado");
  const clave = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", clave, enc.encode(texto))));
}
function iguales(a: string, b: string): boolean {
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}
async function crearToken(s: Sesion): Promise<string> {
  const cuerpo = b64url(enc.encode(JSON.stringify(s)));
  return `${cuerpo}.${await firma(cuerpo)}`;
}
async function leerToken(token: string): Promise<Sesion | null> {
  const [cuerpo, sello] = token.split(".");
  if (!cuerpo || !sello || !iguales(sello, await firma(cuerpo))) return null;
  try {
    const s = JSON.parse(deB64url(cuerpo)) as Sesion;
    return s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}
const expira = () => Date.now() + HORAS_SESION * 3_600_000;

// ---------- Vistas ----------
function localVista(l: NegocioRow): LocalVista {
  return {
    id: l.id,
    nombre: l.nombre,
    slug: l.slug,
    logo_url: l.logo_url,
    rubro: l.rubro,
    meta_sellos: l.meta_sellos,
    dias_expiracion_ciclo: l.dias_expiracion_ciclo,
    requiere_mensualidad: l.requiere_mensualidad,
    combates_habilitados: l.modulo_combates ?? l.combates_habilitados ?? false,
    bienvenida_habilitada: l.bienvenida_activa ?? l.bienvenida_habilitada ?? false,
    modulo_combates: l.modulo_combates ?? l.combates_habilitados ?? false,
    bienvenida_activa: l.bienvenida_activa ?? l.bienvenida_habilitada ?? false,
    bienvenida_texto: l.bienvenida_texto ?? "",
    bienvenida_video_url: l.bienvenida_video_url ?? null,
    dias_sellos_tipo: l.dias_sellos_tipo ?? null,
    dias_sellos_detalle: l.dias_sellos_detalle ?? null,
    mensaje_lunes: l.mensaje_lunes,
    color_primario: l.color_primario,
  };
}

function clienteVista(c: MiembroRow, l: NegocioRow, hoy: string): ClienteVista {
  const estado = calcularEstadoPlan(l, c, hoy);
  return {
    id: c.id,
    local_id: c.local_id,
    nombre: c.nombre,
    telefono: c.telefono,
    fecha_nacimiento: c.fecha_nacimiento,
    disciplina_o_nota: c.disciplina_o_nota,
    meta_personal: c.meta_personal,
    fecha_inicio: c.fecha_inicio,
    fecha_vencimiento_plan: c.fecha_vencimiento_plan,
    estado,
    dias_restantes: l.requiere_mensualidad && c.fecha_vencimiento_plan ? diasEntre(hoy, c.fecha_vencimiento_plan) : null,
    sellos_actuales: sellosVigentes(l, c, hoy),
    racha_semanal: c.racha_semanal,
    reto_3_semanas_progreso: c.reto_3_semanas_progreso,
    recompensas_canjeadas: c.recompensas_canjeadas,
    ultima_asistencia: c.ultima_asistencia,
    sello_semana: selloEstaSemana(c.ultima_asistencia, hoy),
    cumple_hoy: esCumpleanos(c.fecha_nacimiento, hoy),
    bienvenida_vista: c.bienvenida_vista ?? false,
    codigo_corto: c.codigo_corto,
  };
}

// ---------- Alumno ----------
export async function obtenerPase(id: string) {
  const esUuid = UUID.test(id);
  if (!esUuid && !CODIGO.test(id)) return null;
  let consulta = supabaseExterno().from("miembros").select("*");
  consulta = esUuid ? consulta.eq("id", id) : consulta.eq("codigo_corto", id.toUpperCase());
  const { data, error } = await consulta.maybeSingle();
  if (error) throw new Error(textoError("miembros", error));
  const c = data as MiembroRow | null;
  if (!c) return null;
  const { data: negocio, error: errorLocal } = await supabaseExterno().from("negocios").select("*").eq("id", c.local_id).maybeSingle();
  if (errorLocal) throw new Error(textoError("negocios", errorLocal));
  const l = negocio as NegocioRow | null;
  if (!l) return null;
  const hoy = hoyChile();

  let cliente = c;
  if (cicloExpirado(l, c, hoy)) {
    const cambios = { sellos_actuales: 0, fecha_inicio_ciclo_sellos: null };
    const { data: reiniciado, error: errorReinicio } = await supabaseExterno().from("miembros").update(cambios).eq("id", c.id).select("id");
    if (!reiniciado?.length && !errorReinicio) throw new Error("No se confirmó el reinicio de sellos");
    if (errorReinicio) throw new Error(textoError("miembros", errorReinicio));
    cliente = { ...c, ...cambios };
  }

  const vista = clienteVista(cliente, l, hoy);
  const { data: guardados, error: errorAvisos } = await supabaseExterno()
    .from("recompensas_y_alertas")
    .select("id, tipo, texto, created_at")
    .eq("cliente_id", cliente.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (errorAvisos) throw new Error(textoError("recompensas_y_alertas", errorAvisos));

  const avisos: AvisoVista[] = [];
  const primerNombre = vista.nombre.split(" ")[0] ?? vista.nombre;
  if (bienvenidaDisponible(localVista(l)) && !cliente.bienvenida_vista) {
    avisos.push({ id: "auto-bienvenida", tipo: "bienvenida", texto: l.bienvenida_texto?.trim() || `¡Bienvenido a ${l.nombre}, ${primerNombre}! Este es tu pase personal de asistencia y beneficios.`, fecha: hoy });
  }
  if (vista.cumple_hoy) {
    avisos.push({ id: "auto-cumple", tipo: "cumpleanos", texto: `¡Feliz cumpleaños, ${primerNombre}! Todo el equipo de ${l.nombre} te desea un gran día.`, fecha: hoy });
  }
  if (vista.estado === "vencido") {
    avisos.push({ id: "auto-vencido", tipo: "vencimiento", texto: "Tu plan está vencido. Regulariza tu pago en recepción para seguir entrenando y sumando sellos.", fecha: hoy });
  } else if (vista.estado === "por_vencer" && vista.dias_restantes !== null) {
    const d = vista.dias_restantes;
    avisos.push({ id: "auto-por-vencer", tipo: "vencimiento", texto: d === 0 ? "Tu plan vence hoy. Renueva en recepción para no perder tu ritmo." : `Tu plan vence en ${d} ${d === 1 ? "día" : "días"}. Renueva en recepción para no perder tu ritmo.`, fecha: hoy });
  }
  if (l.mensaje_lunes.trim()) avisos.push({ id: "auto-lunes", tipo: "motivacion", texto: l.mensaje_lunes, fecha: hoy });
  for (const a of (guardados ?? []) as { id: string; tipo: string; texto: string; created_at: string }[]) {
    if (!l.requiere_mensualidad && a.tipo === "vencimiento") continue;
    if (!(l.modulo_combates ?? l.combates_habilitados) && ["combate", "evento"].includes(a.tipo)) continue;
    if (!(l.bienvenida_activa ?? l.bienvenida_habilitada) && a.tipo === "bienvenida") continue;
    avisos.push({ id: a.id, tipo: a.tipo, texto: a.texto, fecha: a.created_at.slice(0, 10) });
  }

  const { data: movimientos, error: errorMovimientos } = await supabaseExterno().from("registros")
    .select("id, tipo, detalle, created_at").eq("cliente_id", cliente.id).eq("local_id", l.id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(10);
  if (errorMovimientos) throw new Error(textoError("registros", errorMovimientos));
  const historial: MovimientoPase[] = (movimientos ?? []).map((m: { id: string; tipo: string; detalle: string; created_at: string }) => ({ id: m.id, tipo: m.tipo, detalle: m.detalle, fecha: m.created_at }));
  return { local: localVista(l), cliente: vista, avisos, historial };
}

export interface MisDatos {
  nombre: string;
  telefono: string;
  fecha_nacimiento: string | null;
  disciplina_o_nota: string;
  meta_personal: string;
}

/** Solo identidad pública del local: nunca alumnos, PIN ni historial. */
export async function localRegistro(slug: string): Promise<Res<{ local: Pick<LocalVista, "id" | "nombre" | "slug" | "logo_url" | "rubro" | "requiere_mensualidad"> }>> {
  const { data, error } = await supabaseExterno().from("negocios").select("id, nombre, slug, logo_url, rubro, requiere_mensualidad").eq("slug", slug).maybeSingle();
  if (error) return falloError("negocios", error);
  if (!data) return fallo("No encontramos ese local. Revisa el enlace entregado por recepción.");
  return { ok: true, local: data };
}

export async function crearMiPase(slug: string, datos: MisDatos): Promise<Res<{ id: string }>> {
  const r = await localRegistro(slug);
  if (!r.ok) return r;
  const { local } = r;
  const { count, error: errorCupos } = await supabaseExterno().from("miembros").select("id", { count: "exact", head: true }).eq("local_id", local.id);
  if (errorCupos) return falloError("miembros", errorCupos);
  if ((count ?? 0) >= MAX_CLIENTES_POR_LOCAL) return fallo("Este local no tiene cupos disponibles. Consulta en recepción.");
  // Lista explícita: ni el navegador ni un llamador externo pueden fijar sellos o pagos.
  const { data, error } = await supabaseExterno().from("miembros").insert({
    local_id: local.id, nombre: datos.nombre, telefono: datos.telefono, fecha_nacimiento: datos.fecha_nacimiento,
    disciplina_o_nota: datos.disciplina_o_nota, meta_personal: datos.meta_personal,
    ...camposAutorregistro(local.requiere_mensualidad, hoyChile()), codigo_corto: nuevoCodigoCorto(),
  }).select("id").single();
  if (error || !data) return falloError("miembros", error);
  return { ok: true, id: data.id };
}

export async function confirmarBienvenida(id: string): Promise<Res> {
  if (!UUID.test(id)) return fallo("Pase no encontrado");
  const { data, error } = await supabaseExterno().from("miembros").update({ bienvenida_vista: true }).eq("id", id).select("id");
  if (error || !data?.length) return falloError("miembros", error);
  return { ok: true };
}

/** Adaptador listo para conectar: no llama ni envía datos a WalletWallet sin conexión autorizada. */
export async function prepararWallet(id: string): Promise<Res<{ modo: "alternativa" }>> {
  if (!UUID.test(id)) return fallo("Pase no encontrado");
  const { data, error } = await supabaseExterno().from("miembros").select("id").eq("id", id).maybeSingle();
  if (error) return falloError("miembros", error);
  if (!data) return fallo("Pase no encontrado");
  return { ok: true, modo: "alternativa" };
}

/** El alumno solo puede cambiar estos cinco campos de su propia ficha. */
export async function guardarMisDatos(id: string, d: MisDatos): Promise<Res> {
  if (!UUID.test(id)) return fallo("Pase no encontrado");
  const { data, error } = await supabaseExterno()
    .from("miembros")
    .update({
      nombre: d.nombre,
      telefono: d.telefono,
      fecha_nacimiento: d.fecha_nacimiento,
      disciplina_o_nota: d.disciplina_o_nota,
      meta_personal: d.meta_personal,
    })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return falloError("miembros", error);
  return { ok: true };
}

// ---------- Recepción ----------
export async function loginDueno(slug: string, pin: string): Promise<Res<{ token: string }>> {
  const { data, error } = await supabaseExterno().from("negocios").select("*").eq("slug", slug).maybeSingle();
  if (error) return falloError("negocios", error);
  const l = data as NegocioRow | null;
  if (!l) return fallo("Local no encontrado en tu proyecto Supabase");
  if (l.pin_bloqueado_hasta && new Date(l.pin_bloqueado_hasta) > new Date()) return fallo("Demasiados intentos. Espera 5 minutos y vuelve a probar.");
  if (!iguales(pin, l.pin_dueno)) {
    const intentos = l.pin_intentos + 1;
    const bloquear = intentos >= 5;
    const { error: errorIntento } = await supabaseExterno()
      .from("negocios")
      .update({ pin_intentos: bloquear ? 0 : intentos, pin_bloqueado_hasta: bloquear ? new Date(Date.now() + 5 * 60_000).toISOString() : null })
      .eq("id", l.id)
      .select("id");
    if (errorIntento) return falloError("negocios", errorIntento);
    return fallo("PIN incorrecto");
  }
  if (l.pin_intentos > 0) {
    const { error: errorReinicio } = await supabaseExterno().from("negocios").update({ pin_intentos: 0, pin_bloqueado_hasta: null }).eq("id", l.id).select("id");
    if (errorReinicio) return falloError("negocios", errorReinicio);
  }
  return { ok: true, token: await crearToken({ r: "dueno", l: l.id, exp: expira() }) };
}

async function localDeDueno(token: string): Promise<NegocioRow | Fallo> {
  const s = await leerToken(token);
  if (!s || s.r !== "dueno") return SESION;
  const { data, error } = await supabaseExterno().from("negocios").select("*").eq("id", s.l).maybeSingle();
  if (error) return falloError("negocios", error);
  return (data as NegocioRow | null) ?? SESION;
}

export async function datosRecepcion(token: string): Promise<Res<{ local: LocalVista; clientes: ClienteVista[]; hoy: string; cupos: number }>> {
  const resultado = await localDeDueno(token);
  if ("ok" in resultado) return resultado;
  const l = resultado;
  const hoy = hoyChile();
  const { data, error } = await supabaseExterno().from("miembros").select("*").eq("local_id", l.id).order("nombre").limit(MAX_CLIENTES_POR_LOCAL + 50);
  if (error) return falloError("miembros", error);
  return { ok: true, local: localVista(l), clientes: ((data ?? []) as MiembroRow[]).map((c) => clienteVista(c, l, hoy)), hoy, cupos: MAX_CLIENTES_POR_LOCAL };
}

async function contexto(token: string, clienteId: string): Promise<{ l: NegocioRow; c: MiembroRow } | Fallo> {
  const resultado = await localDeDueno(token);
  if ("ok" in resultado) return resultado;
  const l = resultado;
  if (!UUID.test(clienteId)) return fallo("Alumno no encontrado");
  const { data, error } = await supabaseExterno().from("miembros").select("*").eq("id", clienteId).eq("local_id", l.id).maybeSingle();
  if (error) return falloError("miembros", error);
  const c = data as MiembroRow | null;
  if (!c) return fallo("Alumno no encontrado en este negocio");
  return { l, c };
}

const MOTIVOS: Record<Extract<ResultadoRegla, { ok: false }>["motivo"], string> = {
  vencido: "Plan vencido — Regularizar pago para continuar entrenando",
  tarjeta_completa: "La tarjeta ya está completa: canjea el beneficio primero",
  tarjeta_incompleta: "Aún faltan sellos para canjear",
  sello_semanal: "Este alumno ya tiene su sello de esta semana (máximo 1 por semana)",
  dia_no_permitido: "Hoy no es un día habilitado para entregar sellos",
};

async function aviso(l: NegocioRow, clienteId: string, tipo: string, texto: string): Promise<string | null> {
  const { data, error } = await supabaseExterno().from("recompensas_y_alertas").insert({ local_id: l.id, cliente_id: clienteId, tipo, texto }).select("id");
  return error || !data?.length ? textoError("recompensas_y_alertas", error ?? { message: "la inserción no devolvió confirmación" }) : null;
}

async function historial(l: NegocioRow, clienteId: string, tipo: string, detalle: string): Promise<string | null> {
  const { data, error } = await supabaseExterno().from("registros").insert({ local_id: l.id, cliente_id: clienteId, tipo, detalle }).select("id");
  return error || !data?.length ? textoError("registros", error ?? { message: "la inserción no devolvió confirmación" }) : null;
}

async function actualizarMiembro(id: string, cambios: object): Promise<string | null> {
  const { data, error } = await supabaseExterno().from("miembros").update(cambios).eq("id", id).select("id");
  return error || !data?.length ? textoError("miembros", error ?? { message: "la actualización no devolvió confirmación" }) : null;
}

export async function registrarPago(token: string, clienteId: string): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  if (!x.l.requiere_mensualidad) return fallo("Este local no requiere mensualidad");
  const vence = vencimientoTrasPago(x.c.fecha_vencimiento_plan, hoyChile());
  const errorPago = await actualizarMiembro(x.c.id, { fecha_vencimiento_plan: vence, estado_plan: "activo" });
  if (errorPago) return fallo(errorPago);
  const errorHistorial = await historial(x.l, x.c.id, "pago", `Pago registrado; nuevo vencimiento: ${vence}`);
  return errorHistorial ? fallo(`El pago se guardó, pero falta su historial: ${errorHistorial}`) : { ok: true };
}

export async function marcarVencido(token: string, clienteId: string): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  if (!x.l.requiere_mensualidad) return fallo("Este local no requiere mensualidad");
  const errorPausa = await actualizarMiembro(x.c.id, { estado_plan: "vencido" });
  if (errorPausa) return fallo(errorPausa);
  const errorHistorial = await historial(x.l, x.c.id, "pausa", "Plan marcado como vencido o pausado");
  return errorHistorial ? fallo(`La pausa se guardó, pero falta su historial: ${errorHistorial}`) : { ok: true };
}

type Regla = typeof aplicarAsistencia;
async function aplicar(
  token: string,
  clienteId: string,
  regla: Regla,
  operacion: { tipo: string; detalle: string },
  despues?: (l: NegocioRow) => Promise<string | null>,
): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  const r = regla(x.l, x.c, hoyChile());
  if (!r.ok) return fallo(r.motivo === "dia_no_permitido" ? `${MOTIVOS[r.motivo]}: ${resumenDiasSellos(x.l)}` : MOTIVOS[r.motivo]);
  const errorCambio = await actualizarMiembro(x.c.id, r.cambios);
  if (errorCambio) return fallo(errorCambio);
  const errorHistorial = await historial(x.l, x.c.id, operacion.tipo, operacion.detalle);
  const errorPosterior = (await despues?.(x.l)) ?? null;
  const errores = [errorHistorial, errorPosterior].filter(Boolean).join(" · ");
  return errores ? fallo(`El cambio del alumno se guardó, pero faltó una operación relacionada: ${errores}`) : { ok: true };
}

export const sumarSello = (token: string, clienteId: string) =>
  aplicar(token, clienteId, aplicarAsistencia, { tipo: "sello", detalle: "Asistencia registrada: +1 sello" });
export const canjear = (token: string, clienteId: string, beneficio: string) =>
  aplicar(token, clienteId, aplicarCanje, { tipo: "canje", detalle: `Beneficio canjeado: ${beneficio}` }, (l) =>
    aviso(l, clienteId, "canje", `Canjeaste tu beneficio: ${beneficio}. ¡Tu tarjeta vuelve a empezar!`),
  );

export interface NuevoAlumno {
  nombre: string;
  telefono: string;
  fecha_nacimiento: string | null;
  disciplina_o_nota: string;
  fecha_inicio: string;
}

function nuevoCodigoCorto(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return `EYX-${Array.from(bytes, (b) => (b % 36).toString(36)).join("").toUpperCase()}`;
}

export async function nuevoAlumno(token: string, d: NuevoAlumno): Promise<Res<{ id: string }>> {
  const resultado = await localDeDueno(token);
  if ("ok" in resultado) return resultado;
  const l = resultado;
  const { count, error: errorCupos } = await supabaseExterno().from("miembros").select("id", { count: "exact", head: true }).eq("local_id", l.id);
  if (errorCupos) return falloError("miembros", errorCupos);
  if ((count ?? 0) >= MAX_CLIENTES_POR_LOCAL) return fallo(`Se alcanzó el máximo de ${MAX_CLIENTES_POR_LOCAL} cupos`);
  const { data, error } = await supabaseExterno()
    .from("miembros")
    .insert({
      local_id: l.id,
      nombre: d.nombre,
      telefono: d.telefono,
      fecha_nacimiento: d.fecha_nacimiento,
      disciplina_o_nota: d.disciplina_o_nota,
      fecha_inicio: d.fecha_inicio,
      fecha_vencimiento_plan: l.requiere_mensualidad ? sumarDias(d.fecha_inicio, 30) : null,
      bienvenida_vista: false,
      codigo_corto: nuevoCodigoCorto(),
    })
    .select("id")
    .single();
  if (error || !data) return falloError("miembros", error);
  return { ok: true, id: (data as { id: string }).id };
}

export async function guardarMensajeLunes(token: string, mensaje: string): Promise<Res> {
  const resultado = await localDeDueno(token);
  if ("ok" in resultado) return resultado;
  const { data, error } = await supabaseExterno().from("negocios").update({ mensaje_lunes: mensaje }).eq("id", resultado.id).select("id");
  if (error || !data?.length) return falloError("negocios", error);
  return { ok: true };
}

export async function enviarAviso(token: string, clienteId: string, tipo: string, texto: string): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  const error = await aviso(x.l, x.c.id, tipo, texto);
  return error ? fallo(error) : { ok: true };
}

// ---------- Administrador ----------
export async function loginAdmin(clave: string): Promise<Res<{ token: string }>> {
  const maestra = process.env["ADMIN_MASTER_KEY"];
  if (!maestra) return fallo("La clave maestra aún no está configurada");
  if (!iguales(clave, maestra)) return fallo("Clave incorrecta");
  return { ok: true, token: await crearToken({ r: "admin", exp: expira() }) };
}

async function esAdmin(token: string): Promise<boolean> {
  const s = await leerToken(token);
  return s?.r === "admin";
}

export type LocalAdmin = LocalVista & { pin_dueno: string; total: number; activos: number };

export async function adminLocales(token: string): Promise<Res<{ locales: LocalAdmin[]; maxLocales: number; cupos: number; cuposActivos: number }>> {
  if (!(await esAdmin(token))) return SESION;
  const hoy = hoyChile();
  const { data, error } = await supabaseExterno().from("negocios").select("*").order("created_at").limit(MAX_LOCALES + 5);
  if (error) return falloError("negocios", error);
  const { data: miembros, error: errorMiembros } = await supabaseExterno()
    .from("miembros")
    .select("local_id, estado_plan, fecha_vencimiento_plan")
    .limit(MAX_LOCALES * (MAX_CLIENTES_POR_LOCAL + 50));
  if (errorMiembros) return falloError("miembros", errorMiembros);
  const filas = (miembros ?? []) as Pick<MiembroRow, "local_id" | "estado_plan" | "fecha_vencimiento_plan">[];
  const locales = ((data ?? []) as NegocioRow[]).map((l) => {
    const delLocal = filas.filter((c) => c.local_id === l.id);
    const activos = l.requiere_mensualidad
      ? delLocal.filter((c) => c.estado_plan !== "vencido" && !!c.fecha_vencimiento_plan && c.fecha_vencimiento_plan >= hoy).length
      : delLocal.length;
    return { ...localVista(l), pin_dueno: l.pin_dueno, total: delLocal.length, activos };
  });
  return { ok: true, locales, maxLocales: MAX_LOCALES, cupos: MAX_CLIENTES_POR_LOCAL, cuposActivos: CUPOS_ACTIVOS };
}

export interface LocalCampos {
  nombre: string;
  slug: string;
  logo_url: string | null;
  rubro: string;
  meta_sellos: number;
  dias_expiracion_ciclo: number | null;
  requiere_mensualidad: boolean;
  combates_habilitados: boolean;
  bienvenida_habilitada: boolean;
  dias_sellos_tipo: DiasSellosTipo | null;
  dias_sellos_detalle: string | null;
  bienvenida_activa: boolean;
  bienvenida_texto: string;
  bienvenida_video_url: string | null;
  modulo_combates: boolean;
  pin_dueno: string;
  color_primario: string | null;
}

export async function adminGuardarLocal(token: string, id: string | null, campos: LocalCampos): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  if (id) {
    const { data, error } = await supabaseExterno().from("negocios").update(campos).eq("id", id).select("id");
    if (error || !data?.length) return fallo(error?.code === "23505" ? "Ese enlace corto ya está en uso" : textoError("negocios", error ?? { message: "la actualización no devolvió confirmación" }));
    return { ok: true };
  }
  const { count, error: errorLimite } = await supabaseExterno().from("negocios").select("id", { count: "exact", head: true });
  if (errorLimite) return falloError("negocios", errorLimite);
  if ((count ?? 0) >= MAX_LOCALES) return fallo(`Se alcanzó el máximo de ${MAX_LOCALES} locales`);
  const { data, error } = await supabaseExterno().from("negocios").insert(campos).select("id");
  if (error || !data?.length) return fallo(error?.code === "23505" ? "Ese enlace corto ya está en uso" : textoError("negocios", error ?? { message: "la inserción no devolvió confirmación" }));
  return { ok: true };
}

export interface HistorialVista {
  id: string;
  cliente: string;
  tipo: string;
  detalle: string;
  fecha: string;
}

export async function adminClientes(token: string, localId: string): Promise<Res<{ clientes: ClienteVista[]; historial: HistorialVista[] }>> {
  if (!(await esAdmin(token))) return SESION;
  const { data: negocio, error: errorLocal } = await supabaseExterno().from("negocios").select("*").eq("id", localId).maybeSingle();
  if (errorLocal) return falloError("negocios", errorLocal);
  const l = negocio as NegocioRow | null;
  if (!l) return fallo("Local no encontrado");
  const hoy = hoyChile();
  const { data, error } = await supabaseExterno().from("miembros").select("*").eq("local_id", localId).order("nombre").limit(MAX_CLIENTES_POR_LOCAL + 50);
  if (error) return falloError("miembros", error);
  const clientes = ((data ?? []) as MiembroRow[]).map((c) => clienteVista(c, l, hoy));
  const { data: registros, error: errorRegistros } = await supabaseExterno()
    .from("registros")
    .select("id, cliente_id, tipo, detalle, created_at")
    .eq("local_id", localId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (errorRegistros) return falloError("registros", errorRegistros);
  const historialVista = ((registros ?? []) as { id: string; cliente_id: string; tipo: string; detalle: string; created_at: string }[]).map((r) => ({
    id: r.id,
    cliente: clientes.find((c) => c.id === r.cliente_id)?.nombre ?? "Alumno eliminado",
    tipo: r.tipo,
    detalle: r.detalle,
    fecha: r.created_at,
  }));
  return { ok: true, clientes, historial: historialVista };
}

export interface Correccion {
  nombre: string;
  sellos_actuales: number;
  fecha_vencimiento_plan: string | null;
  estado_plan: "activo" | "vencido";
}

export async function adminCorregirCliente(token: string, id: string, c: Correccion): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  const errorCambio = await actualizarMiembro(id, c);
  return errorCambio ? fallo(errorCambio) : { ok: true };
}

export async function adminEliminarCliente(token: string, id: string): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  const { data, error } = await supabaseExterno().from("miembros").delete().eq("id", id).select("id");
  if (error || !data?.length) return falloError("miembros", error);
  return { ok: true };
}

export async function adminExportar(token: string, localId: string): Promise<Res<{ csv: string; nombre: string }>> {
  if (!(await esAdmin(token))) return SESION;
  const { data: negocio, error: errorLocal } = await supabaseExterno().from("negocios").select("slug").eq("id", localId).maybeSingle();
  if (errorLocal) return falloError("negocios", errorLocal);
  const l = negocio as { slug: string } | null;
  if (!l) return fallo("Local no encontrado");
  const { data, error } = await supabaseExterno().from("miembros").select("*").eq("local_id", localId).order("nombre").limit(MAX_CLIENTES_POR_LOCAL + 50);
  if (error) return falloError("miembros", error);
  const filas = (data ?? []) as MiembroRow[];
  const columnas = [
    "id", "local_id", "nombre", "telefono", "fecha_nacimiento", "disciplina_o_nota", "meta_personal", "fecha_inicio",
    "fecha_vencimiento_plan", "estado_plan", "sellos_actuales", "fecha_inicio_ciclo_sellos", "racha_semanal",
    "reto_3_semanas_progreso", "recompensas_canjeadas", "ultima_asistencia", "bienvenida_vista", "codigo_corto", "created_at",
  ] as const;
  const celda = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [columnas.join(","), ...filas.map((f) => columnas.map((k) => celda(f[k])).join(","))].join("\r\n");
  return { ok: true, csv: `\uFEFF${csv}`, nombre: `respaldo-${l.slug}-${hoyChile()}.csv` };
}

export interface EventoVista {
  id: string;
  local_id: string;
  titulo: string;
  descripcion: string;
  fecha_evento: string | null;
  estado: string;
  created_at: string;
}

export interface EventoCampos {
  titulo: string;
  descripcion: string;
  fecha_evento: string | null;
  estado: "programado" | "realizado" | "cancelado";
}

export async function adminEventos(token: string, localId: string): Promise<Res<{ eventos: EventoVista[] }>> {
  if (!(await esAdmin(token))) return SESION;
  const { data, error } = await supabaseExterno().from("eventos").select("*").eq("local_id", localId).order("fecha_evento", { ascending: false }).limit(100);
  if (error) return falloError("eventos", error);
  return { ok: true, eventos: (data ?? []) as EventoVista[] };
}

export async function adminGuardarEvento(token: string, localId: string, id: string | null, campos: EventoCampos): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  const consulta = id
    ? supabaseExterno().from("eventos").update(campos).eq("id", id).eq("local_id", localId)
    : supabaseExterno().from("eventos").insert({ ...campos, local_id: localId });
  const { data, error } = await consulta.select("id");
  if (error || !data?.length) return falloError("eventos", error);
  return { ok: true };
}
