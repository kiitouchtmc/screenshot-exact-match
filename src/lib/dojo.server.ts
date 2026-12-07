// Acceso a datos del sistema de fidelidad. Solo servidor: usa el cliente con privilegios,
// así que cada función comprueba primero quién llama (enlace del alumno, PIN o clave maestra).
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import {
  aplicarAsistencia,
  aplicarBonoReto,
  aplicarCanje,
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
  type Res,
  type ResultadoRegla,
} from "./reglas";

type LocalRow = Database["public"]["Tables"]["locales"]["Row"];
type ClienteRow = Database["public"]["Tables"]["clientes"]["Row"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fallo = (error: string): Fallo => ({ ok: false, error });
const SESION: Fallo = { ok: false, error: "Tu sesión expiró. Vuelve a ingresar.", sesion: true };

// ---------- Sesiones firmadas ----------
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
function localVista(l: LocalRow): LocalVista {
  return {
    id: l.id,
    nombre: l.nombre,
    slug: l.slug,
    logo_url: l.logo_url,
    rubro: l.rubro,
    meta_sellos: l.meta_sellos,
    dias_expiracion_ciclo: l.dias_expiracion_ciclo,
    requiere_mensualidad: l.requiere_mensualidad,
    mensaje_lunes: l.mensaje_lunes,
    color_primario: l.color_primario,
  };
}

function clienteVista(c: ClienteRow, l: LocalRow, hoy: string): ClienteVista {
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
    cumple_hoy: esCumpleanos(c.fecha_nacimiento, hoy),
  };
}

// ---------- Alumno ----------
export async function obtenerPase(id: string) {
  if (!UUID.test(id)) return null;
  const { data: c } = await db.from("clientes").select("*").eq("id", id).maybeSingle();
  if (!c) return null;
  const { data: l } = await db.from("locales").select("*").eq("id", c.local_id).maybeSingle();
  if (!l) return null;
  const hoy = hoyChile();

  let cliente = c;
  if (cicloExpirado(l, c, hoy)) {
    const cambios = { sellos_actuales: 0, fecha_inicio_ciclo_sellos: null };
    await db.from("clientes").update(cambios).eq("id", id);
    cliente = { ...c, ...cambios };
  }
  const vista = clienteVista(cliente, l, hoy);

  const { data: guardados } = await db
    .from("avisos")
    .select("id, tipo, texto, created_at")
    .eq("cliente_id", id)
    .order("created_at", { ascending: false })
    .limit(20);

  const avisos: AvisoVista[] = [];
  const primerNombre = vista.nombre.split(" ")[0] ?? vista.nombre;
  if (vista.cumple_hoy) {
    avisos.push({ id: "auto-cumple", tipo: "cumpleanos", texto: `¡Feliz cumpleaños, ${primerNombre}! Todo el equipo de ${l.nombre} te desea un gran día.`, fecha: hoy });
  }
  if (vista.estado === "vencido") {
    avisos.push({ id: "auto-vencido", tipo: "vencimiento", texto: "Tu plan está vencido. Regulariza tu pago en recepción para seguir entrenando y sumando sellos.", fecha: hoy });
  } else if (vista.estado === "por_vencer" && vista.dias_restantes !== null) {
    const d = vista.dias_restantes;
    avisos.push({ id: "auto-por-vencer", tipo: "vencimiento", texto: d === 0 ? "Tu plan vence hoy. Renueva en recepción para no perder tu ritmo." : `Tu plan vence en ${d} ${d === 1 ? "día" : "días"}. Renueva en recepción para no perder tu ritmo.`, fecha: hoy });
  }
  if (l.mensaje_lunes.trim()) {
    avisos.push({ id: "auto-lunes", tipo: "motivacion", texto: l.mensaje_lunes, fecha: hoy });
  }
  for (const a of guardados ?? []) avisos.push({ id: a.id, tipo: a.tipo, texto: a.texto, fecha: a.created_at.slice(0, 10) });

  return { local: localVista(l), cliente: vista, avisos };
}

export interface MisDatos {
  nombre: string;
  telefono: string;
  fecha_nacimiento: string | null;
  disciplina_o_nota: string;
  meta_personal: string;
}

/** El alumno solo puede cambiar estos cinco campos de su propia ficha. */
export async function guardarMisDatos(id: string, d: MisDatos): Promise<Res> {
  if (!UUID.test(id)) return fallo("Pase no encontrado");
  const { data, error } = await db
    .from("clientes")
    .update({
      nombre: d.nombre,
      telefono: d.telefono,
      fecha_nacimiento: d.fecha_nacimiento,
      disciplina_o_nota: d.disciplina_o_nota,
      meta_personal: d.meta_personal,
    })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return fallo("No se pudieron guardar tus datos");
  return { ok: true };
}

// ---------- Recepción ----------
export async function loginDueno(slug: string, pin: string): Promise<Res<{ token: string }>> {
  const { data: l } = await db.from("locales").select("*").eq("slug", slug).maybeSingle();
  if (!l) return fallo("Local no encontrado");
  if (l.pin_bloqueado_hasta && new Date(l.pin_bloqueado_hasta) > new Date()) {
    return fallo("Demasiados intentos. Espera 5 minutos y vuelve a probar.");
  }
  if (!iguales(pin, l.pin_dueno)) {
    const intentos = l.pin_intentos + 1;
    const bloquear = intentos >= 5;
    await db
      .from("locales")
      .update({ pin_intentos: bloquear ? 0 : intentos, pin_bloqueado_hasta: bloquear ? new Date(Date.now() + 5 * 60_000).toISOString() : null })
      .eq("id", l.id);
    return fallo("PIN incorrecto");
  }
  if (l.pin_intentos > 0) await db.from("locales").update({ pin_intentos: 0, pin_bloqueado_hasta: null }).eq("id", l.id);
  return { ok: true, token: await crearToken({ r: "dueno", l: l.id, exp: expira() }) };
}

async function localDeDueno(token: string): Promise<LocalRow | null> {
  const s = await leerToken(token);
  if (!s || s.r !== "dueno") return null;
  const { data } = await db.from("locales").select("*").eq("id", s.l).maybeSingle();
  return data;
}

export async function datosRecepcion(token: string): Promise<Res<{ local: LocalVista; clientes: ClienteVista[]; hoy: string; cupos: number }>> {
  const l = await localDeDueno(token);
  if (!l) return SESION;
  const hoy = hoyChile();
  const { data } = await db.from("clientes").select("*").eq("local_id", l.id).order("nombre").limit(MAX_CLIENTES_POR_LOCAL + 50);
  return { ok: true, local: localVista(l), clientes: (data ?? []).map((c) => clienteVista(c, l, hoy)), hoy, cupos: MAX_CLIENTES_POR_LOCAL };
}

async function contexto(token: string, clienteId: string): Promise<{ l: LocalRow; c: ClienteRow } | Fallo> {
  const l = await localDeDueno(token);
  if (!l) return SESION;
  if (!UUID.test(clienteId)) return fallo("Alumno no encontrado");
  // Filtrado por local: recepción nunca toca alumnos de otro local.
  const { data: c } = await db.from("clientes").select("*").eq("id", clienteId).eq("local_id", l.id).maybeSingle();
  if (!c) return fallo("Alumno no encontrado");
  return { l, c };
}

const MOTIVOS: Record<Extract<ResultadoRegla, { ok: false }>["motivo"], string> = {
  vencido: "Plan vencido — Regularizar pago para continuar entrenando",
  tarjeta_completa: "La tarjeta ya está completa: canjea el beneficio primero",
  tarjeta_incompleta: "Aún faltan sellos para canjear",
  reto_incompleto: "El reto de 3 semanas aún no está completo",
};

async function aviso(l: LocalRow, clienteId: string, tipo: string, texto: string) {
  await db.from("avisos").insert({ local_id: l.id, cliente_id: clienteId, tipo, texto });
}

export async function registrarPago(token: string, clienteId: string): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  const vence = vencimientoTrasPago(x.c.fecha_vencimiento_plan, hoyChile());
  const { error } = await db.from("clientes").update({ fecha_vencimiento_plan: vence, estado_plan: "activo" }).eq("id", x.c.id);
  return error ? fallo("No se pudo registrar el pago") : { ok: true };
}

export async function marcarVencido(token: string, clienteId: string): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  const { error } = await db.from("clientes").update({ estado_plan: "vencido" }).eq("id", x.c.id);
  return error ? fallo("No se pudo actualizar") : { ok: true };
}

type Regla = typeof aplicarAsistencia;
async function aplicar(token: string, clienteId: string, regla: Regla, despues?: (l: LocalRow) => Promise<void>): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  const r = regla(x.l, x.c, hoyChile());
  if (!r.ok) return fallo(MOTIVOS[r.motivo]);
  const { error } = await db.from("clientes").update(r.cambios).eq("id", x.c.id);
  if (error) return fallo("No se pudo guardar");
  await despues?.(x.l);
  return { ok: true };
}

export const sumarSello = (token: string, clienteId: string) => aplicar(token, clienteId, aplicarAsistencia);
export const bonoReto = (token: string, clienteId: string) =>
  aplicar(token, clienteId, aplicarBonoReto, (l) => aviso(l, clienteId, "bono", "¡Completaste el reto de 3 semanas seguidas! Ganaste un sello extra."));
export const canjear = (token: string, clienteId: string, beneficio: string) =>
  aplicar(token, clienteId, aplicarCanje, (l) => aviso(l, clienteId, "canje", `Canjeaste tu beneficio: ${beneficio}. ¡Tu tarjeta vuelve a empezar!`));

export interface NuevoAlumno {
  nombre: string;
  telefono: string;
  fecha_nacimiento: string | null;
  disciplina_o_nota: string;
  fecha_inicio: string;
}

export async function nuevoAlumno(token: string, d: NuevoAlumno): Promise<Res<{ id: string }>> {
  const l = await localDeDueno(token);
  if (!l) return SESION;
  const { count } = await db.from("clientes").select("id", { count: "exact", head: true }).eq("local_id", l.id);
  if ((count ?? 0) >= MAX_CLIENTES_POR_LOCAL) return fallo(`Se alcanzó el máximo de ${MAX_CLIENTES_POR_LOCAL} cupos`);
  const { data, error } = await db
    .from("clientes")
    .insert({
      local_id: l.id,
      nombre: d.nombre,
      telefono: d.telefono,
      fecha_nacimiento: d.fecha_nacimiento,
      disciplina_o_nota: d.disciplina_o_nota,
      fecha_inicio: d.fecha_inicio,
      fecha_vencimiento_plan: l.requiere_mensualidad ? sumarDias(d.fecha_inicio, 30) : null,
    })
    .select("id")
    .single();
  if (error || !data) return fallo("No se pudo crear el alumno");
  return { ok: true, id: data.id };
}

export async function guardarMensajeLunes(token: string, mensaje: string): Promise<Res> {
  const l = await localDeDueno(token);
  if (!l) return SESION;
  const { error } = await db.from("locales").update({ mensaje_lunes: mensaje }).eq("id", l.id);
  return error ? fallo("No se pudo guardar el mensaje") : { ok: true };
}

export async function enviarAviso(token: string, clienteId: string, tipo: string, texto: string): Promise<Res> {
  const x = await contexto(token, clienteId);
  if ("ok" in x) return x;
  await aviso(x.l, x.c.id, tipo, texto);
  return { ok: true };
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
  const { data } = await db.from("locales").select("*").order("created_at");
  const locales = await Promise.all(
    (data ?? []).map(async (l) => {
      const total = (await db.from("clientes").select("id", { count: "exact", head: true }).eq("local_id", l.id)).count ?? 0;
      let activos = total;
      if (l.requiere_mensualidad) {
        activos =
          (await db.from("clientes").select("id", { count: "exact", head: true }).eq("local_id", l.id).neq("estado_plan", "vencido").gte("fecha_vencimiento_plan", hoy)).count ?? 0;
      }
      return { ...localVista(l), pin_dueno: l.pin_dueno, total, activos };
    }),
  );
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
  pin_dueno: string;
  color_primario: string | null;
}

export async function adminGuardarLocal(token: string, id: string | null, campos: LocalCampos): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  if (id) {
    const { error } = await db.from("locales").update(campos).eq("id", id);
    if (error) return fallo(error.code === "23505" ? "Ese enlace corto ya está en uso" : "No se pudo guardar el local");
    return { ok: true };
  }
  const { count } = await db.from("locales").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_LOCALES) return fallo(`Se alcanzó el máximo de ${MAX_LOCALES} locales`);
  const { error } = await db.from("locales").insert(campos);
  if (error) return fallo(error.code === "23505" ? "Ese enlace corto ya está en uso" : "No se pudo crear el local");
  return { ok: true };
}

export async function adminClientes(token: string, localId: string): Promise<Res<{ clientes: ClienteVista[] }>> {
  if (!(await esAdmin(token))) return SESION;
  const { data: l } = await db.from("locales").select("*").eq("id", localId).maybeSingle();
  if (!l) return fallo("Local no encontrado");
  const hoy = hoyChile();
  const { data } = await db.from("clientes").select("*").eq("local_id", localId).order("nombre");
  return { ok: true, clientes: (data ?? []).map((c) => clienteVista(c, l, hoy)) };
}

export interface Correccion {
  nombre: string;
  sellos_actuales: number;
  fecha_vencimiento_plan: string | null;
  estado_plan: "activo" | "vencido";
}

export async function adminCorregirCliente(token: string, id: string, c: Correccion): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  const { error } = await db.from("clientes").update(c).eq("id", id);
  return error ? fallo("No se pudo corregir el registro") : { ok: true };
}

export async function adminEliminarCliente(token: string, id: string): Promise<Res> {
  if (!(await esAdmin(token))) return SESION;
  const { error } = await db.from("clientes").delete().eq("id", id);
  return error ? fallo("No se pudo eliminar el registro") : { ok: true };
}

export async function adminExportar(token: string, localId: string): Promise<Res<{ csv: string; nombre: string }>> {
  if (!(await esAdmin(token))) return SESION;
  const { data: l } = await db.from("locales").select("slug").eq("id", localId).maybeSingle();
  if (!l) return fallo("Local no encontrado");
  const { data } = await db.from("clientes").select("*").eq("local_id", localId).order("nombre");
  const filas = data ?? [];
  const columnas = [
    "id", "nombre", "telefono", "fecha_nacimiento", "disciplina_o_nota", "meta_personal", "fecha_inicio",
    "fecha_vencimiento_plan", "estado_plan", "sellos_actuales", "fecha_inicio_ciclo_sellos", "racha_semanal",
    "reto_3_semanas_progreso", "recompensas_canjeadas", "ultima_asistencia",
  ] as const;
  const celda = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita fórmulas al abrir en planillas
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [columnas.join(","), ...filas.map((f) => columnas.map((k) => celda(f[k])).join(","))].join("\r\n");
  return { ok: true, csv: `\uFEFF${csv}`, nombre: `respaldo-${l.slug}-${hoyChile()}.csv` };
}

