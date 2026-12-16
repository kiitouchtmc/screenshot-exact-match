import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { Route as Admin } from "@/routes/admin-master";
import { Route as Recepcion } from "@/routes/recepcion";

const estado = vi.hoisted(() => ({ datos: {} as object }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: estado.datos }), useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn, createServerFn: () => ({ inputValidator: () => ({ handler: () => vi.fn() }) }) }));
vi.mock("@/hooks/use-sesion", () => ({ useSesion: () => ({ listo: true, token: "token-de-prueba", guardar: vi.fn() }) }));
vi.mock("@/hooks/use-acciones", () => ({ useAcciones: () => ({ run: vi.fn(), ocupado: false }) }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options, useSearch: () => ({ local: "prueba" }) }),
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

// Datos exclusivos de pruebas: nunca se usan como respaldo en la aplicación.
const local = { id: "local-prueba", nombre: "Local de prueba", slug: "prueba", rubro: "cafeteria", logo_url: null, meta_sellos: 4, dias_expiracion_ciclo: 60,
  requiere_mensualidad: false, combates_habilitados: false, modulo_combates: false, bienvenida_activa: false, bienvenida_habilitada: false,
  bienvenida_texto: "", bienvenida_video_url: null, dias_sellos_tipo: "solo_martes", dias_sellos_detalle: null, mensaje_lunes: "", color_primario: null, total: 0, activos: 0, pin_dueno: "5678" };

afterEach(cleanup);
describe("Configuración de módulos por local", () => {
  it("permite elegir días exactos y bienvenida desactivada por defecto en nuevos locales", () => {
    estado.datos = { ok: true, locales: [], maxLocales: 20, cupos: 300, cuposActivos: 150 };
    const Pantalla = Admin.options.component as ComponentType;
    render(<Pantalla />);
    fireEvent.click(screen.getByRole("button", { name: "Nuevo local" }));
    expect(screen.getByRole("switch", { name: "Activar bienvenida" })).not.toBeChecked();
    fireEvent.change(screen.getByLabelText("Días habilitados"), { target: { value: "personalizado" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /^Martes$/ }));
    expect(screen.getByRole("checkbox", { name: /^Martes$/ })).toBeChecked();
    fireEvent.click(screen.getByRole("switch", { name: "Activar bienvenida" }));
    expect(screen.getByLabelText("Texto de bienvenida")).toBeVisible();
    expect(screen.getByLabelText("Enlace del video de bienvenida")).toBeVisible();
  });
  it("sin mensualidad oculta filtros, pagos y avisos de vencimiento", () => {
    estado.datos = { ok: true, local, clientes: [], hoy: "2026-12-14", cupos: 300 };
    const Pantalla = Recepcion.options.component as ComponentType;
    render(<Pantalla />);
    expect(screen.queryByRole("tab", { name: "Alumnos y Pagos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Por vencer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Registrar Pago/ })).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Mensajes y Avisos" }), { button: 0, ctrlKey: false });
    expect(screen.queryByText("Por vencer (desde 5 días antes)")).not.toBeInTheDocument();
    expect(screen.getByText("Cumpleaños de hoy")).toBeVisible();
    expect(screen.queryByText("Bienvenida del primer mes")).not.toBeInTheDocument();
  });
  it("con mensualidad muestra filtros y avisos de vencimiento", () => {
    estado.datos = { ok: true, local: { ...local, requiere_mensualidad: true }, clientes: [], hoy: "2026-12-14", cupos: 300 };
    const Pantalla = Recepcion.options.component as ComponentType;
    render(<Pantalla />);
    expect(screen.getByRole("tab", { name: "Alumnos y Pagos" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Por vencer (0)" })).toBeVisible();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Mensajes y Avisos" }), { button: 0, ctrlKey: false });
    expect(screen.getByText("Por vencer (desde 5 días antes)")).toBeVisible();
  });
  it("no muestra el módulo de combates cuando está desactivado", () => {
    estado.datos = { ok: true, locales: [local], maxLocales: 20, cupos: 300, cuposActivos: 150 };
    const Pantalla = Admin.options.component as ComponentType;
    const { rerender } = render(<Pantalla />);
    expect(screen.queryByRole("button", { name: "Combates y eventos" })).not.toBeInTheDocument();
    estado.datos = { ok: true, locales: [{ ...local, combates_habilitados: true, modulo_combates: true }], maxLocales: 20, cupos: 300, cuposActivos: 150 };
    rerender(<Pantalla />);
    expect(screen.getByRole("button", { name: "Combates y eventos" })).toBeVisible();
  });
});