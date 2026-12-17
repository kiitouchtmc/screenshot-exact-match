import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import * as dojo from "./dojo.server";
import { DIAS_EXPIRACION, DIAS_SELLOS, detalleDiasSellos, METAS_SELLOS, RUBROS } from "./reglas";

const texto = (max: number) => z.string().trim().max(max);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const fechaOpcional = fecha.nullable();
const token = z.string().min(10).max(600);
const conCliente = z.object({ token, clienteId: z.string().uuid() });

// ---- Alumno ----
export const getLocalRegistro = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ slug: texto(40).min(2).regex(/^[a-z0-9-]+$/) }).parse(d))
  .handler(({ data }) => dojo.localRegistro(data.slug));

export const crearMiPase = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ slug: texto(40).min(2).regex(/^[a-z0-9-]+$/), nombre: texto(80).min(2), telefono: texto(30),
    fecha_nacimiento: fechaOpcional, disciplina_o_nota: texto(80), meta_personal: texto(300) }).parse(d))
  .handler(({ data: { slug, ...datos } }) => dojo.crearMiPase(slug, datos));

export const confirmarBienvenida = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(({ data }) => dojo.confirmarBienvenida(data.id));

export const prepararWallet = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(({ data }) => dojo.prepararWallet(data.id));

export const getPase = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().max(60) }).parse(d))
  .handler(({ data }) => dojo.obtenerPase(data.id));

export const guardarMisDatos = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        nombre: texto(80).min(2),
        telefono: texto(30),
        fecha_nacimiento: fechaOpcional,
        disciplina_o_nota: texto(80),
        meta_personal: texto(300),
      })
      .parse(d),
  )
  .handler(({ data: { id, ...datos } }) => dojo.guardarMisDatos(id, datos));

// ---- Recepción ----
export const loginDueno = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ slug: texto(60).min(1), pin: z.string().min(1).max(12) }).parse(d))
  .handler(({ data }) => dojo.loginDueno(data.slug, data.pin));

export const getRecepcion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token }).parse(d))
  .handler(({ data }) => dojo.datosRecepcion(data.token));

export const registrarPago = createServerFn({ method: "POST" })
  .inputValidator((d) => conCliente.parse(d))
  .handler(({ data }) => dojo.registrarPago(data.token, data.clienteId));

export const marcarVencido = createServerFn({ method: "POST" })
  .inputValidator((d) => conCliente.parse(d))
  .handler(({ data }) => dojo.marcarVencido(data.token, data.clienteId));

export const sumarSello = createServerFn({ method: "POST" })
  .inputValidator((d) => conCliente.parse(d))
  .handler(({ data }) => dojo.sumarSello(data.token, data.clienteId));

export const canjear = createServerFn({ method: "POST" })
  .inputValidator((d) => conCliente.extend({ beneficio: texto(120).min(2) }).parse(d))
  .handler(({ data }) => dojo.canjear(data.token, data.clienteId, data.beneficio));

export const nuevoAlumno = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token,
        nombre: texto(80).min(2),
        telefono: texto(30),
        fecha_nacimiento: fechaOpcional,
        disciplina_o_nota: texto(80),
        fecha_inicio: fecha,
      })
      .parse(d),
  )
  .handler(({ data: { token: t, ...datos } }) => dojo.nuevoAlumno(t, datos));

export const guardarMensajeLunes = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, mensaje: texto(400) }).parse(d))
  .handler(({ data }) => dojo.guardarMensajeLunes(data.token, data.mensaje));

export const enviarAviso = createServerFn({ method: "POST" })
  .inputValidator((d) => conCliente.extend({ tipo: texto(30).min(1), texto: texto(400).min(2) }).parse(d))
  .handler(({ data }) => dojo.enviarAviso(data.token, data.clienteId, data.tipo, data.texto));

// ---- Administrador ----
export const loginAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ clave: z.string().min(1).max(200) }).parse(d))
  .handler(({ data }) => dojo.loginAdmin(data.clave));

export const getAdminLocales = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token }).parse(d))
  .handler(({ data }) => dojo.adminLocales(data.token));

const metas: readonly number[] = METAS_SELLOS;
const plazos: readonly number[] = DIAS_EXPIRACION;
const localCampos = z.object({
  nombre: texto(80).min(2),
  slug: z.string().trim().regex(/^[a-z0-9-]{2,40}$/),
  logo_url: z.string().trim().max(500).nullable(),
  rubro: z.enum(RUBROS),
  meta_sellos: z.number().refine((n) => metas.includes(n)),
  dias_expiracion_ciclo: z.number().refine((n) => plazos.includes(n)).nullable(),
  requiere_mensualidad: z.boolean(),
  combates_habilitados: z.boolean(),
  bienvenida_habilitada: z.boolean(),
  dias_sellos_tipo: z.enum(DIAS_SELLOS).nullable(),
  dias_sellos_detalle: texto(600).nullable(),
  bienvenida_activa: z.boolean(),
  bienvenida_texto: texto(1000),
  bienvenida_video_url: z.string().trim().url().max(500).refine((url) => url.startsWith("https://"), "Usa un enlace HTTPS").nullable(),
  modulo_combates: z.boolean(),
  pin_dueno: z.string().regex(/^\d{4,8}$/),
  color_primario: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
}).refine((f) => f.dias_sellos_tipo !== "personalizado" || detalleDiasSellos(f.dias_sellos_detalle).dias.length > 0 || detalleDiasSellos(f.dias_sellos_detalle).etiqueta.trim().length > 0, { message: "Selecciona días o escribe una regla personalizada", path: ["dias_sellos_detalle"] });

export const adminGuardarLocal = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, id: z.string().uuid().nullable(), campos: localCampos }).parse(d))
  .handler(({ data }) => dojo.adminGuardarLocal(data.token, data.id, data.campos));

export const getAdminClientes = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, localId: z.string().uuid() }).parse(d))
  .handler(({ data }) => dojo.adminClientes(data.token, data.localId));

export const adminCorregirCliente = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token,
        id: z.string().uuid(),
        nombre: texto(80).min(2),
        sellos_actuales: z.number().int().min(0).max(12),
        fecha_vencimiento_plan: fechaOpcional,
        estado_plan: z.enum(["activo", "vencido"]),
      })
      .parse(d),
  )
  .handler(({ data: { token: t, id, ...c } }) => dojo.adminCorregirCliente(t, id, c));

export const adminEliminarCliente = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, id: z.string().uuid() }).parse(d))
  .handler(({ data }) => dojo.adminEliminarCliente(data.token, data.id));

export const adminExportar = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, localId: z.string().uuid() }).parse(d))
  .handler(({ data }) => dojo.adminExportar(data.token, data.localId));

export const getAdminEventos = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, localId: z.string().uuid() }).parse(d))
  .handler(({ data }) => dojo.adminEventos(data.token, data.localId));

export const adminGuardarEvento = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({
      token,
      localId: z.string().uuid(),
      id: z.string().uuid().nullable(),
      campos: z.object({
        titulo: texto(120).min(2),
        descripcion: texto(500),
        fecha_evento: fechaOpcional,
        estado: z.enum(["programado", "realizado", "cancelado"]),
      }),
    }).parse(d),
  )
  .handler(({ data }) => dojo.adminGuardarEvento(data.token, data.localId, data.id, data.campos));
