import { describe, expect, it } from "vitest";
import {
  aplicarAsistencia,
  aplicarCanje,
  calcularEstadoPlan,
  cicloExpirado,
  diaSelloPermitido,
  vencimientoTrasPago,
  type ClienteReglas,
  type LocalReglas,
} from "@/lib/reglas";

const hoy = "2026-12-07"; // lunes
const dojo: LocalReglas = { meta_sellos: 8, dias_expiracion_ciclo: null, requiere_mensualidad: true };
const cafe: LocalReglas = { meta_sellos: 6, dias_expiracion_ciclo: 30, requiere_mensualidad: false };
const base: ClienteReglas = {
  estado_plan: "activo",
  fecha_vencimiento_plan: "2026-12-30",
  sellos_actuales: 2,
  fecha_inicio_ciclo_sellos: "2026-12-01",
  racha_semanal: 1,
  reto_3_semanas_progreso: 1,
  recompensas_canjeadas: 0,
  ultima_asistencia: "2026-12-02",
};

describe("estado del plan con mensualidad", () => {
  it("por vencer cuando faltan entre 3 y 5 días", () => {
    for (const f of ["2026-12-10", "2026-12-11", "2026-12-12"]) {
      expect(calcularEstadoPlan(dojo, { estado_plan: "activo", fecha_vencimiento_plan: f }, hoy)).toBe("por_vencer");
    }
  });
  it("activo cuando faltan más de 5 días", () => {
    expect(calcularEstadoPlan(dojo, { estado_plan: "activo", fecha_vencimiento_plan: "2026-12-13" }, hoy)).toBe("activo");
  });
  it("vencido si ya pasó la fecha", () => {
    expect(calcularEstadoPlan(dojo, { estado_plan: "activo", fecha_vencimiento_plan: "2026-12-06" }, hoy)).toBe("vencido");
  });
  it("vencido si recepción lo pausó aunque la fecha no haya pasado", () => {
    expect(calcularEstadoPlan(dojo, { estado_plan: "vencido", fecha_vencimiento_plan: "2026-12-30" }, hoy)).toBe("vencido");
  });
  it("sin mensualidad siempre activo", () => {
    expect(calcularEstadoPlan(cafe, { estado_plan: "activo", fecha_vencimiento_plan: null }, hoy)).toBe("activo");
  });
});

describe("pago", () => {
  it("suma 30 días desde hoy si ya venció", () => {
    expect(vencimientoTrasPago("2026-11-20", hoy)).toBe("2027-01-06");
  });
  it("suma 30 días al vencimiento vigente", () => {
    expect(vencimientoTrasPago("2026-12-10", hoy)).toBe("2027-01-09");
  });
});

describe("sellos", () => {
  it.each([
    ["lunes_viernes", "2026-12-07", true], ["lunes_viernes", "2026-12-13", false],
    ["lunes_miercoles", "2026-12-09", true], ["lunes_miercoles", "2026-12-10", false],
    ["martes_viernes", "2026-12-07", false], ["martes_viernes", "2026-12-08", true],
    ["solo_viernes", "2026-12-11", true], ["solo_viernes", "2026-12-10", false],
    ["solo_martes", "2026-12-08", true], ["solo_martes", "2026-12-09", false],
    ["solo_jueves", "2026-12-10", true], ["solo_jueves", "2026-12-11", false],
  ] as const)("%s en %s permite=%s", (tipo, fecha, permitido) => {
    expect(diaSelloPermitido({ dias_sellos_tipo: tipo }, fecha)).toBe(permitido);
  });
  it("aplica los días personalizados exactos", () => {
    const local = { ...cafe, dias_sellos_tipo: "personalizado" as const, dias_sellos_detalle: JSON.stringify({ dias: [2, 6], etiqueta: "Dos turnos" }) };
    expect(diaSelloPermitido(local, "2026-12-08")).toBe(true);
    expect(diaSelloPermitido(local, "2026-12-07")).toBe(false);
    expect(aplicarAsistencia(local, base, hoy)).toEqual({ ok: false, motivo: "dia_no_permitido" });
  });
  it("no interpreta una regla de texto como días automáticos", () => {
    expect(diaSelloPermitido({ dias_sellos_tipo: "personalizado", dias_sellos_detalle: JSON.stringify({ dias: [], etiqueta: "Solo con compra" }) }, hoy)).toBe(true);
  });
  it("conserva los días de locales anteriores sin configuración", () => {
    expect(diaSelloPermitido(cafe, "2026-12-13")).toBe(true);
  });
  it("sin mensualidad permite sellos y canjes aunque la ficha antigua esté vencida", () => {
    expect(aplicarAsistencia(cafe, { ...base, estado_plan: "vencido" }, hoy).ok).toBe(true);
    expect(aplicarCanje(cafe, { ...base, estado_plan: "vencido", sellos_actuales: 6 }, hoy).ok).toBe(true);
  });
  it("bloquea la suma de sellos con plan vencido", () => {
    expect(aplicarAsistencia(dojo, { ...base, fecha_vencimiento_plan: "2026-12-01" }, hoy)).toEqual({ ok: false, motivo: "vencido" });
  });
  it("suma un sello y registra la asistencia", () => {
    const r = aplicarAsistencia(dojo, base, hoy);
    expect(r.ok && r.cambios.sellos_actuales).toBe(3);
    expect(r.ok && r.cambios.ultima_asistencia).toBe(hoy);
  });
  it("no pasa de la meta: hay que canjear", () => {
    expect(aplicarAsistencia(dojo, { ...base, sellos_actuales: 8 }, hoy)).toEqual({ ok: false, motivo: "tarjeta_completa" });
  });
  it("el ciclo expira pasado el plazo sin completar y el sello siguiente parte de 0", () => {
    const viejo = { ...base, sellos_actuales: 4, fecha_inicio_ciclo_sellos: "2026-11-01" };
    expect(cicloExpirado(cafe, viejo, hoy)).toBe(true);
    const r = aplicarAsistencia(cafe, viejo, hoy);
    expect(r.ok && r.cambios).toMatchObject({ sellos_actuales: 1, fecha_inicio_ciclo_sellos: hoy });
  });
  it("no expira dentro del plazo ni si no hay plazo configurado", () => {
    expect(cicloExpirado(cafe, { sellos_actuales: 4, fecha_inicio_ciclo_sellos: "2026-11-20" }, hoy)).toBe(false);
    expect(cicloExpirado(dojo, { sellos_actuales: 4, fecha_inicio_ciclo_sellos: "2025-01-01" }, hoy)).toBe(false);
  });
  it("canjear exige la tarjeta completa y reinicia a 0", () => {
    expect(aplicarCanje(dojo, base, hoy)).toEqual({ ok: false, motivo: "tarjeta_incompleta" });
    const r = aplicarCanje(dojo, { ...base, sellos_actuales: 8 }, hoy);
    expect(r.ok && r.cambios).toMatchObject({ sellos_actuales: 0, recompensas_canjeadas: 1 });
  });
});

describe("un sello por semana", () => {
  it("no suma un segundo sello en la misma semana", () => {
    expect(aplicarAsistencia(dojo, { ...base, ultima_asistencia: hoy }, "2026-12-09")).toEqual({ ok: false, motivo: "sello_semanal" });
    expect(aplicarAsistencia(dojo, { ...base, ultima_asistencia: hoy }, "2026-12-13")).toEqual({ ok: false, motivo: "sello_semanal" });
  });
  it("vuelve a sumar desde el lunes siguiente", () => {
    const r = aplicarAsistencia(dojo, { ...base, ultima_asistencia: hoy }, "2026-12-14");
    expect(r.ok && r.cambios.sellos_actuales).toBe(3);
  });
  it("la tarjeta se reinicia a los 2 meses sin completar", () => {
    const dosMeses: LocalReglas = { ...dojo, dias_expiracion_ciclo: 60 };
    expect(cicloExpirado(dosMeses, { sellos_actuales: 4, fecha_inicio_ciclo_sellos: "2026-10-08" }, hoy)).toBe(false);
    expect(cicloExpirado(dosMeses, { sellos_actuales: 4, fecha_inicio_ciclo_sellos: "2026-10-07" }, hoy)).toBe(true);
  });
});
