import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Download, LogOut, Pencil, Plus, Swords, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Emblema, EstadoBadge, PantallaCentral } from "@/components/dojo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAcciones } from "@/hooks/use-acciones";
import { useSesion } from "@/hooks/use-sesion";
import {
  adminCorregirCliente,
  adminEliminarCliente,
  adminExportar,
  adminGuardarEvento,
  adminGuardarLocal,
  getAdminClientes,
  getAdminEventos,
  getAdminLocales,
  loginAdmin,
} from "@/lib/dojo.functions";
import type { EventoVista, LocalAdmin } from "@/lib/dojo.server";
import { DIAS_EXPIRACION,
  DIAS_REINICIO_DEFECTO, DIAS_SELLOS, DIAS_SELLOS_LABEL, DIAS_SEMANA, detalleDiasSellos, type DiasSellosTipo, METAS_SELLOS, RUBROS, formatoFecha, type ClienteVista, type Res } from "@/lib/reglas";

export const Route = createFileRoute("/admin-master")({
  head: () => ({
    meta: [
      { title: "Administrador — Sistema de fidelidad" },
      { name: "description", content: "Configuración de locales, cupos y respaldos del sistema de fidelidad." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Administrador — Sistema de fidelidad" },
      { property: "og:description", content: "Configuración de locales, cupos y respaldos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminMaster,
});

type Run = (accion: Promise<Res>, exito: string) => Promise<boolean>;
const SELECT = "h-12 w-full rounded-md border border-input bg-card px-3 text-base";
const RUBRO_TEXTO: Record<string, string> = { dojo: "Dojo", cafeteria: "Cafetería", barberia: "Barbería", peluqueria: "Peluquería", restaurante: "Restaurante" };

function AdminMaster() {
  const sesion = useSesion("admin-master");
  if (!sesion.listo) return null;
  if (!sesion.token) return <AccesoClave onEntrar={sesion.guardar} />;
  return <Panel token={sesion.token} salir={() => sesion.guardar(null)} />;
}

function AccesoClave({ onEntrar }: { onEntrar: (t: string) => void }) {
  const entrar = useServerFn(loginAdmin);
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  return (
    <PantallaCentral titulo="Administrador">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setCargando(true);
          setError("");
          try {
            const r = await entrar({ data: { clave } });
            if (r.ok) onEntrar(r.token);
            else setError(r.error);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "No se pudo conectar con Supabase. Inténtalo de nuevo.");
          } finally {
            setCargando(false);
            setClave("");
          }
        }}
      >
        <Label htmlFor="clave">Clave maestra</Label>
        <Input id="clave" type="password" autoComplete="off" className="h-14 text-lg" value={clave} onChange={(e) => setClave(e.target.value)} required />
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="h-14 w-full text-lg font-bold" disabled={cargando}>
          {cargando ? "Verificando…" : "Entrar"}
        </Button>
      </form>
    </PantallaCentral>
  );
}

function Panel({ token, salir }: { token: string; salir: () => void }) {
  const cargar = useServerFn(getAdminLocales);
  const exportar = useServerFn(adminExportar);
  const { data, isError, error } = useQuery({ queryKey: ["admin", "locales", token], queryFn: () => cargar({ data: { token } }) });
  const { run, ocupado } = useAcciones("admin", salir);
  const [editando, setEditando] = useState<LocalAdmin | "nuevo" | null>(null);
  const [registros, setRegistros] = useState<LocalAdmin | null>(null);
  const [combates, setCombates] = useState<LocalAdmin | null>(null);

  const sesionVencida = data?.ok === false && data.sesion === true;
  useEffect(() => {
    if (sesionVencida) salir();
  }, [sesionVencida, salir]);

  if (isError) return <p role="alert" className="mx-auto max-w-3xl break-words p-8 text-center text-destructive">{error instanceof Error ? error.message : "No se pudieron cargar los datos desde Supabase."}</p>;
  if (!data) return <p className="p-8 text-center text-muted-foreground">Consultando Supabase…</p>;
  if (!data.ok) return <p role="alert" className="mx-auto max-w-3xl break-words p-8 text-center text-destructive">{data.error}</p>;
  const { locales, maxLocales, cupos, cuposActivos } = data;

  const descargar = async (l: LocalAdmin) => {
    const r = await exportar({ data: { token, localId: l.id } });
    if (!r.ok) return void toast.error(r.error);
    const url = URL.createObjectURL(new Blob([r.csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = r.nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Respaldo descargado");
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold uppercase leading-none">Administrador</p>
            <p className="text-sm text-muted-foreground">
              Locales: {locales.length} / {maxLocales}
            </p>
          </div>
          <Button variant="outline" onClick={salir}>
            <LogOut /> Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        <Button size="lg" className="h-14 text-base font-bold" disabled={locales.length >= maxLocales} onClick={() => setEditando("nuevo")}>
          <Plus /> Nuevo local
        </Button>

        <div className="grid gap-4 lg:grid-cols-2">
          {locales.map((l) => (
            <section key={l.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <Emblema src={l.logo_url} className="size-14" />
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-bold uppercase leading-none">{l.nombre}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {RUBRO_TEXTO[l.rubro] ?? l.rubro} · meta {l.meta_sellos} sellos · {l.requiere_mensualidad ? "con mensualidad" : "sin mensualidad"}
                    {l.dias_expiracion_ciclo ? ` · reinicio a ${l.dias_expiracion_ciclo} días` : ""}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <Cupo titulo="Cupos usados" valor={l.total} max={cupos} />
                <Cupo titulo="Activos" valor={l.activos} max={cuposActivos} />
              </div>
              {l.pin_dueno === "1234" && <p className="mt-3 rounded-lg bg-warning p-3 text-sm font-semibold text-warning-foreground">Este local usa el PIN temporal 1234. Cámbialo en “Configurar”.</p>}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-11" onClick={() => setEditando(l)}>
                  <Pencil /> Configurar
                </Button>
                <Button variant="outline" className="h-11" onClick={() => setRegistros(l)}>
                  <Users /> Registros
                </Button>
                <Button variant="outline" className="h-11" onClick={() => descargar(l)}>
                  <Download /> Respaldo CSV
                </Button>
                <Button asChild variant="outline" className="h-11">
                  <Link to="/recepcion" search={{ local: l.slug }} target="_blank">
                    Abrir Recepción
                  </Link>
                </Button>
                {l.combates_habilitados && (
                  <Button variant="outline" className="col-span-2 h-11" onClick={() => setCombates(l)}>
                    <Swords /> Combates y eventos
                  </Button>
                )}
              </div>
            </section>
          ))}
        </div>
      </main>

      {editando && <LocalDialog key={editando === "nuevo" ? "nuevo" : editando.id} local={editando === "nuevo" ? null : editando} token={token} cerrar={() => setEditando(null)} run={run} ocupado={ocupado} />}
      {registros && <RegistrosDialog local={registros} token={token} cerrar={() => setRegistros(null)} run={run} ocupado={ocupado} salir={salir} />}
      {combates && <EventosDialog local={combates} token={token} cerrar={() => setCombates(null)} run={run} ocupado={ocupado} />}
    </div>
  );
}

function Cupo({ titulo, valor, max }: { titulo: string; valor: number; max: number }) {
  return (
    <div className="rounded-xl bg-muted p-3">
      <p className="text-muted-foreground">{titulo}</p>
      <p className="font-display text-2xl font-bold leading-none">
        {valor} <span className="text-base font-semibold text-muted-foreground">/ {max}</span>
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-card">
        <div className={valor > max ? "h-full bg-destructive" : "h-full bg-success"} style={{ width: `${Math.min(100, (valor / max) * 100)}%` }} />
      </div>
    </div>
  );
}

function LocalDialog({ local, token, cerrar, run, ocupado }: { local: LocalAdmin | null; token: string; cerrar: () => void; run: Run; ocupado: boolean }) {
  const guardar = useServerFn(adminGuardarLocal);
  const [f, setF] = useState({
    nombre: local?.nombre ?? "",
    slug: local?.slug ?? "",
    logo_url: local?.logo_url ?? "",
    rubro: local?.rubro ?? "dojo",
    meta_sellos: String(local?.meta_sellos ?? 8),
    dias_expiracion_ciclo: local ? (local.dias_expiracion_ciclo ? String(local.dias_expiracion_ciclo) : "") : String(DIAS_REINICIO_DEFECTO),
    requiere_mensualidad: local?.requiere_mensualidad ?? true,
    combates_habilitados: local?.combates_habilitados ?? false,
    bienvenida_habilitada: local?.bienvenida_activa ?? false,
    bienvenida_texto: local?.bienvenida_texto ?? "",
    bienvenida_video_url: local?.bienvenida_video_url ?? "",
    dias_sellos_tipo: local?.dias_sellos_tipo ?? "lunes_viernes",
    dias_personalizados: detalleDiasSellos(local?.dias_sellos_detalle).dias,
    etiqueta_dias: detalleDiasSellos(local?.dias_sellos_detalle).etiqueta,
    pin_dueno: local?.pin_dueno ?? "",
    color_primario: local?.color_primario ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Dialog open onOpenChange={(o) => !o && cerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl">{local ? "Configurar local" : "Nuevo local"}</DialogTitle>
          <DialogDescription>Identidad, reglas de sellos y acceso de recepción.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const campos = {
              nombre: f.nombre,
              slug: f.slug.trim().toLowerCase(),
              logo_url: f.logo_url.trim() || null,
              rubro: f.rubro as (typeof RUBROS)[number],
              meta_sellos: Number(f.meta_sellos),
              dias_expiracion_ciclo: f.dias_expiracion_ciclo ? Number(f.dias_expiracion_ciclo) : null,
              requiere_mensualidad: f.requiere_mensualidad,
              combates_habilitados: f.combates_habilitados,
              bienvenida_habilitada: f.bienvenida_habilitada,
              bienvenida_activa: f.bienvenida_habilitada,
              bienvenida_texto: f.bienvenida_texto,
              bienvenida_video_url: f.bienvenida_video_url.trim() || null,
              modulo_combates: f.combates_habilitados,
              dias_sellos_tipo: f.dias_sellos_tipo as DiasSellosTipo,
              dias_sellos_detalle: f.dias_sellos_tipo === "personalizado" ? JSON.stringify({ dias: f.dias_personalizados, etiqueta: f.etiqueta_dias.trim() }) : null,
              pin_dueno: f.pin_dueno,
              color_primario: f.color_primario || null,
            };
            if (await run(guardar({ data: { token, id: local?.id ?? null, campos } }), "Local guardado")) cerrar();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="l-nombre">Nombre</Label>
            <Input id="l-nombre" className="h-12 text-base" value={f.nombre} onChange={set("nombre")} required minLength={2} maxLength={80} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="l-slug">Enlace corto</Label>
              <Input id="l-slug" className="h-12 text-base" value={f.slug} onChange={set("slug")} required pattern="[a-zA-Z0-9\-]{2,40}" placeholder="mi-local" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-pin">PIN de recepción (4 a 8 dígitos)</Label>
              <Input id="l-pin" className="h-12 text-base" inputMode="numeric" value={f.pin_dueno} onChange={set("pin_dueno")} required pattern="\d{4,8}" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="l-logo">Dirección web del emblema (sin letras)</Label>
            <Input id="l-logo" className="h-12 text-base" value={f.logo_url} onChange={set("logo_url")} placeholder="Vacío = emblema por defecto" maxLength={500} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="l-rubro">Rubro</Label>
              <select id="l-rubro" className={SELECT} value={f.rubro} onChange={set("rubro")}>
                {RUBROS.map((r) => (
                  <option key={r} value={r}>
                    {RUBRO_TEXTO[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-meta">Meta de sellos</Label>
              <select id="l-meta" className={SELECT} value={f.meta_sellos} onChange={set("meta_sellos")}>
                {METAS_SELLOS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-dias">Reinicio automático de sellos</Label>
              <select id="l-dias" className={SELECT} value={f.dias_expiracion_ciclo} onChange={set("dias_expiracion_ciclo")}>
                <option value="">Sin reinicio</option>
                {DIAS_EXPIRACION.map((d) => (
                  <option key={d} value={d}>
                    {d} días
                  </option>
                ))}
              </select>
            </div>
          </div>
          <fieldset className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4">
            <legend className="px-2 text-lg font-bold text-gold">Días de sellos</legend>
            <p className="text-sm text-muted-foreground">1 sello por semana / 4 sellos al mes. La semana va de lunes a domingo.</p>
            <Label htmlFor="l-dias-sellos">Días habilitados</Label>
            <select id="l-dias-sellos" className={SELECT} value={f.dias_sellos_tipo} onChange={set("dias_sellos_tipo")}>
              {DIAS_SELLOS.map((tipo) => <option key={tipo} value={tipo}>{DIAS_SELLOS_LABEL[tipo]}</option>)}
            </select>
            {f.dias_sellos_tipo === "personalizado" && <>
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4, 5, 6, 0].map((dia) => <label key={dia} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3">
                  <input type="checkbox" checked={f.dias_personalizados.includes(dia)} onChange={(e) => setF((p) => ({ ...p, dias_personalizados: e.target.checked ? [...p.dias_personalizados, dia] : p.dias_personalizados.filter((d) => d !== dia) }))} />
                  {DIAS_SEMANA[dia]}
                </label>)}
              </div>
              <Label htmlFor="l-regla-dias">Regla o etiqueta personalizada</Label>
              <Input id="l-regla-dias" value={f.etiqueta_dias} onChange={set("etiqueta_dias")} maxLength={300} required={f.dias_personalizados.length === 0} />
              <p className="text-xs text-muted-foreground">Los días marcados se aplican automáticamente. Si solo escribes una regla, recepción debe comprobarla al entregar el sello.</p>
            </>}
          </fieldset>
          <div className="space-y-4 rounded-xl border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="l-mens">Requiere mensualidad / vencimiento de plan</Label>
              <Switch id="l-mens" checked={f.requiere_mensualidad} onCheckedChange={(v) => setF((p) => ({ ...p, requiere_mensualidad: v }))} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="l-combates">Módulo de combates/veladas</Label>
              <Switch id="l-combates" checked={f.combates_habilitados} onCheckedChange={(v) => setF((p) => ({ ...p, combates_habilitados: v }))} />
            </div>
            <p className="text-xs text-muted-foreground">Al desactivarlos se ocultan sus opciones en recepción y en el pase, sin borrar el historial.</p>
          </div>
          <fieldset className="grid gap-3 rounded-xl border border-border p-4">
            <legend className="px-2 text-lg font-bold text-gold">Bienvenida</legend>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="l-bienvenida">Activar bienvenida</Label>
              <Switch id="l-bienvenida" checked={f.bienvenida_habilitada} onCheckedChange={(v) => setF((p) => ({ ...p, bienvenida_habilitada: v }))} />
            </div>
            {f.bienvenida_habilitada && <>
              <Label htmlFor="l-bienvenida-texto">Texto de bienvenida</Label>
              <Textarea id="l-bienvenida-texto" value={f.bienvenida_texto} onChange={(e) => setF((p) => ({ ...p, bienvenida_texto: e.target.value }))} maxLength={1000} />
              <Label htmlFor="l-bienvenida-video">Enlace del video de bienvenida</Label>
              <Input id="l-bienvenida-video" type="url" value={f.bienvenida_video_url} onChange={set("bienvenida_video_url")} maxLength={500} placeholder="https://…" />
              <p className="text-xs text-muted-foreground">Usa un enlace HTTPS al video. Se abre solo cuando el alumno lo elige.</p>
            </>}
          </fieldset>
          <Button type="submit" size="lg" className="h-14 text-lg font-bold" disabled={ocupado}>
            Guardar local
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RegistrosDialog({ local, token, cerrar, run, ocupado, salir }: { local: LocalAdmin; token: string; cerrar: () => void; run: Run; ocupado: boolean; salir: () => void }) {
  const cargar = useServerFn(getAdminClientes);
  const { data } = useQuery({ queryKey: ["admin", "clientes", local.id, token], queryFn: () => cargar({ data: { token, localId: local.id } }) });
  const [edit, setEdit] = useState<ClienteVista | null>(null);

  const sesionVencida = data?.ok === false && data.sesion === true;
  useEffect(() => {
    if (sesionVencida) salir();
  }, [sesionVencida, salir]);

  return (
    <Dialog open onOpenChange={(o) => !o && cerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">Registros — {local.nombre}</DialogTitle>
          <DialogDescription>Corrige sellos, vencimientos o elimina registros.</DialogDescription>
        </DialogHeader>
        {!data ? (
          <p className="text-muted-foreground">Cargando…</p>
        ) : !data.ok ? (
          <p className="text-destructive">{data.error}</p>
        ) : edit ? (
          <Correccion c={edit} meta={local.meta_sellos} token={token} volver={() => setEdit(null)} run={run} ocupado={ocupado} />
        ) : (
          <div className="space-y-5">
            {data.clientes.length === 0 ? (
              <p className="text-muted-foreground">Este local aún no tiene alumnos.</p>
            ) : (
              <ul className="space-y-2">
                {data.clientes.map((c) => (
                  <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted p-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c.nombre}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {c.sellos_actuales} sellos{local.requiere_mensualidad ? ` · vence ${formatoFecha(c.fecha_vencimiento_plan)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {local.requiere_mensualidad && <EstadoBadge estado={c.estado} className="hidden sm:inline-flex" />}
                      <Button variant="outline" className="h-11" onClick={() => setEdit(c)}>
                        Corregir
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <section>
              <h3 className="text-lg font-bold uppercase">Historial reciente</h3>
              {data.historial.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">Aún no hay sellos, pagos, canjes ni pausas registrados.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {data.historial.map((r) => (
                    <li key={r.id} className="rounded-xl border border-border p-3 text-sm">
                      <p className="font-semibold">{r.cliente} · {r.tipo}</p>
                      <p>{r.detalle}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatoFecha(r.fecha)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Correccion({ c, meta, token, volver, run, ocupado }: { c: ClienteVista; meta: number; token: string; volver: () => void; run: Run; ocupado: boolean }) {
  const corregir = useServerFn(adminCorregirCliente);
  const eliminar = useServerFn(adminEliminarCliente);
  const [f, setF] = useState({
    nombre: c.nombre,
    sellos: String(c.sellos_actuales),
    vence: c.fecha_vencimiento_plan ?? "",
    estado: c.estado === "vencido" ? "vencido" : "activo",
  });
  const [confirmar, setConfirmar] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run(
          corregir({
            data: {
              token,
              id: c.id,
              nombre: f.nombre,
              sellos_actuales: Math.min(meta, Math.max(0, Number(f.sellos) || 0)),
              fecha_vencimiento_plan: f.vence || null,
              estado_plan: f.estado === "vencido" ? "vencido" : "activo",
            },
          }),
          "Registro corregido",
        );
        if (ok) volver();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="c-nombre">Nombre</Label>
        <Input id="c-nombre" className="h-12 text-base" value={f.nombre} onChange={set("nombre")} required minLength={2} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="c-sellos">Sellos (0 a {meta})</Label>
          <Input id="c-sellos" type="number" min={0} max={meta} className="h-12 text-base" value={f.sellos} onChange={set("sellos")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-vence">Vencimiento</Label>
          <Input id="c-vence" type="date" className="h-12 text-base" value={f.vence} onChange={set("vence")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-estado">Estado</Label>
          <select id="c-estado" className={SELECT} value={f.estado} onChange={set("estado")}>
            <option value="activo">Activo</option>
            <option value="vencido">Vencido / pausado</option>
          </select>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="submit" size="lg" className="h-12 font-bold" disabled={ocupado}>
          Guardar corrección
        </Button>
        <Button type="button" size="lg" variant="outline" className="h-12" onClick={volver}>
          Volver a la lista
        </Button>
      </div>
      {confirmar ? (
        <Button
          type="button"
          variant="destructive"
          className="h-12 font-bold"
          disabled={ocupado}
          onClick={async () => {
            if (await run(eliminar({ data: { token, id: c.id } }), "Registro eliminado")) volver();
          }}
        >
          Confirmar: eliminar definitivamente
        </Button>
      ) : (
        <Button type="button" variant="ghost" className="h-11 text-destructive" onClick={() => setConfirmar(true)}>
          <Trash2 /> Eliminar registro
        </Button>
      )}
    </form>
  );
}

function EventosDialog({ local, token, cerrar, run, ocupado }: { local: LocalAdmin; token: string; cerrar: () => void; run: Run; ocupado: boolean }) {
  const cargar = useServerFn(getAdminEventos);
  const guardar = useServerFn(adminGuardarEvento);
  const { data, isError, error } = useQuery({ queryKey: ["admin", "eventos", local.id, token], queryFn: () => cargar({ data: { token, localId: local.id } }) });
  const vacio = { id: null as string | null, titulo: "", descripcion: "", fecha_evento: "", estado: "programado" as "programado" | "realizado" | "cancelado" };
  const [f, setF] = useState(vacio);
  const [formulario, setFormulario] = useState(false);

  const editar = (e: EventoVista) => {
    setF({ id: e.id, titulo: e.titulo, descripcion: e.descripcion, fecha_evento: e.fecha_evento?.slice(0, 10) ?? "", estado: e.estado === "realizado" || e.estado === "cancelado" ? e.estado : "programado" });
    setFormulario(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && cerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">Combates y eventos — {local.nombre}</DialogTitle>
          <DialogDescription>Se leen y guardan directamente en la tabla eventos de tu proyecto.</DialogDescription>
        </DialogHeader>
        {formulario ? (
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await run(
                guardar({ data: { token, localId: local.id, id: f.id, campos: { titulo: f.titulo, descripcion: f.descripcion, fecha_evento: f.fecha_evento || null, estado: f.estado } } }),
                f.id ? "Evento actualizado" : "Evento creado",
              );
              if (ok) {
                setF(vacio);
                setFormulario(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="e-titulo">Nombre del combate o evento</Label>
              <Input id="e-titulo" className="h-12 text-base" value={f.titulo} onChange={(e) => setF((p) => ({ ...p, titulo: e.target.value }))} required minLength={2} maxLength={120} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="e-fecha">Fecha</Label>
                <Input id="e-fecha" type="date" className="h-12 text-base" value={f.fecha_evento} onChange={(e) => setF((p) => ({ ...p, fecha_evento: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-estado">Estado</Label>
                <select id="e-estado" className={SELECT} value={f.estado} onChange={(e) => setF((p) => ({ ...p, estado: e.target.value as typeof p.estado }))}>
                  <option value="programado">Programado</option>
                  <option value="realizado">Realizado</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="e-descripcion">Descripción</Label>
              <textarea id="e-descripcion" className="min-h-24 w-full rounded-md border border-input bg-card p-3 text-base" value={f.descripcion} onChange={(e) => setF((p) => ({ ...p, descripcion: e.target.value }))} maxLength={500} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="submit" size="lg" className="h-12 font-bold" disabled={ocupado}>Guardar en Supabase</Button>
              <Button type="button" size="lg" variant="outline" className="h-12" onClick={() => setFormulario(false)}>Volver</Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <Button onClick={() => { setF(vacio); setFormulario(true); }}><Plus /> Nuevo combate o evento</Button>
            {isError ? (
              <p role="alert" className="break-words text-destructive">{error instanceof Error ? error.message : "No se pudieron leer los eventos."}</p>
            ) : !data ? (
              <p className="text-muted-foreground">Consultando Supabase…</p>
            ) : !data.ok ? (
              <p role="alert" className="break-words text-destructive">{data.error}</p>
            ) : data.eventos.length === 0 ? (
              <p className="text-muted-foreground">No hay combates ni eventos guardados.</p>
            ) : (
              <ul className="space-y-2">
                {data.eventos.map((e) => (
                  <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted p-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{e.titulo}</p>
                      <p className="text-sm text-muted-foreground">{formatoFecha(e.fecha_evento)} · {e.estado}</p>
                      {e.descripcion && <p className="mt-1 text-sm">{e.descripcion}</p>}
                    </div>
                    <Button variant="outline" onClick={() => editar(e)}>Editar</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
