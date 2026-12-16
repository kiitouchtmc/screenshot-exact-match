import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Cake, Copy, Gift, HeartHandshake, LogOut, Plus, Radar, Search, Stamp } from "lucide-react";
import { toast } from "sonner";
import { Emblema, EstadoBadge, PantallaCentral, Sellos } from "@/components/dojo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAcciones } from "@/hooks/use-acciones";
import { useSesion } from "@/hooks/use-sesion";
import {
  canjear,
  enviarAviso,
  getRecepcion,
  guardarMensajeLunes,
  loginDueno,
  marcarVencido,
  nuevoAlumno,
  registrarPago,
  sumarSello,
} from "@/lib/dojo.functions";
import { BENEFICIOS, diaSelloPermitido, resumenDiasSellos, DIAS_ABANDONO, hoyChile, DISCIPLINAS, diasEntre, formatoFecha, type ClienteVista, type EstadoPlan, type LocalVista, type Res } from "@/lib/reglas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/recepcion")({
  validateSearch: (s: Record<string, unknown>): { local?: string } => {
    const local = s["local"];
    return typeof local === "string" && local ? { local } : {};
  },
  head: () => ({
    meta: [
      { title: "Recepción — EYEXEL artes marciales" },
      { name: "description", content: "Modo Operación: alumnos, pagos, sellos y avisos del local." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Recepción — EYEXEL artes marciales" },
      { property: "og:description", content: "Modo Operación: alumnos, pagos, sellos y avisos del local." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Recepcion,
});

const VERDE = "bg-success text-success-foreground hover:bg-success/90";
type Run = (accion: Promise<Res>, exito: string) => Promise<boolean>;

function Recepcion() {
  const { local: slug = "eyexel" } = Route.useSearch();
  const sesion = useSesion(`recepcion:${slug}`);
  if (!sesion.listo) return null;
  if (!sesion.token) return <AccesoPin slug={slug} onEntrar={sesion.guardar} />;
  return <Panel token={sesion.token} salir={() => sesion.guardar(null)} />;
}

function AccesoPin({ slug, onEntrar }: { slug: string; onEntrar: (t: string) => void }) {
  const entrar = useServerFn(loginDueno);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");
    try {
      const r = await entrar({ data: { slug, pin } });
      if (r.ok) onEntrar(r.token);
      else setError(r.error);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo conectar con Supabase. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
      setPin("");
    }
  };

  return (
    <PantallaCentral titulo="Recepción">
      <p className="text-center text-muted-foreground">Ingresa el PIN del local para abrir el Modo Operación.</p>
      <form onSubmit={enviar} className="space-y-3">
        <Label htmlFor="pin">PIN del local</Label>
        <Input
          id="pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          className="h-14 text-center text-2xl tracking-[0.4em]"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          maxLength={8}
          required
        />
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
  const cargar = useServerFn(getRecepcion);
  const { data, isError, error } = useQuery({
    queryKey: ["recepcion", token],
    queryFn: () => cargar({ data: { token } }),
    refetchInterval: 10_000,
  });
  const { run, ocupado } = useAcciones("recepcion", salir);

  const sesionVencida = data?.ok === false && data.sesion === true;
  useEffect(() => {
    if (sesionVencida) salir();
  }, [sesionVencida, salir]);

  if (isError) return <p role="alert" className="mx-auto max-w-3xl break-words p-8 text-center text-destructive">{error instanceof Error ? error.message : "No se pudieron cargar los datos desde Supabase."}</p>;
  if (!data) return <p className="p-8 text-center text-muted-foreground">Consultando Supabase…</p>;
  if (!data.ok) return <p role="alert" className="mx-auto max-w-3xl break-words p-8 text-center text-destructive">{data.error}</p>;
  const { local, clientes, hoy, cupos } = data;

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Emblema src={local.logo_url} className="size-11" />
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-bold uppercase leading-none text-gold">{local.nombre}</p>
              <p className="text-sm text-muted-foreground">Modo Operación · Recepción</p>
            </div>
          </div>
          <Button variant="outline" onClick={salir}>
            <LogOut /> Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        <Tabs defaultValue="alumnos">
          <TabsList className="grid h-auto w-full grid-cols-3 gap-1 p-1">
            {[
              ["alumnos", local.requiere_mensualidad ? "Alumnos y Pagos" : "Alumnos"],
              ["sellos", "Sellos y Credencial"],
              ["avisos", "Mensajes y Avisos"],
            ].map(([v, t]) => (
              <TabsTrigger key={v} value={v ?? ""} className="h-auto min-h-14 whitespace-normal px-2 py-2 text-sm font-bold leading-tight sm:text-base">
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="alumnos" className="mt-5">
            <AlumnosPagos token={token} local={local} clientes={clientes} hoy={hoy} cupos={cupos} run={run} ocupado={ocupado} />
          </TabsContent>
          <TabsContent value="sellos" className="mt-5">
            <SellosCredencial token={token} local={local} clientes={clientes} run={run} ocupado={ocupado} />
          </TabsContent>
          <TabsContent value="avisos" className="mt-5">
            <MensajesAvisos token={token} local={local} clientes={clientes} hoy={hoy} run={run} ocupado={ocupado} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function coincide(c: ClienteVista, q: string) {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const digitos = t.replace(/\D/g, "");
  return c.nombre.toLowerCase().includes(t) || (digitos.length > 0 && c.telefono.replace(/\D/g, "").includes(digitos));
}

function Buscador({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        aria-label="Buscar por nombre o teléfono"
        placeholder="Buscar por nombre o teléfono"
        className="h-14 bg-card pl-12 text-base"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function FilaAlumno({ c, mensualidad, activo, onClick }: { c: ClienteVista; mensualidad: boolean; activo?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:border-ring",
        activo ? "border-primary ring-2 ring-primary/20" : "border-border",
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold leading-tight">{c.nombre}</p>
        <p className="truncate text-sm text-muted-foreground">
          {c.disciplina_o_nota || "Sin disciplina"}
          {c.telefono ? ` · ${c.telefono}` : ""}
        </p>
      </div>
      {mensualidad && <EstadoBadge estado={c.estado} />}
    </button>
  );
}

interface PropsTab {
  token: string;
  local: LocalVista;
  clientes: ClienteVista[];
  run: Run;
  ocupado: boolean;
}

// ---------- Pestaña 1 ----------
const FILTROS: { v: EstadoPlan | "todos"; t: string; activo: string }[] = [
  { v: "todos", t: "Todos", activo: "bg-primary text-primary-foreground" },
  { v: "activo", t: "Activos", activo: "bg-success text-success-foreground" },
  { v: "por_vencer", t: "Por vencer", activo: "bg-warning text-warning-foreground" },
  { v: "vencido", t: "Vencidos", activo: "bg-destructive text-destructive-foreground" },
];

function AlumnosPagos({ token, local, clientes, hoy, cupos, run, ocupado }: PropsTab & { hoy: string; cupos: number }) {
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<EstadoPlan | "todos">("todos");
  const [fichaId, setFichaId] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const pagar = useServerFn(registrarPago);
  const pausar = useServerFn(marcarVencido);

  const lista = clientes.filter((c) => coincide(c, q) && (!local.requiere_mensualidad || filtro === "todos" || c.estado === filtro));
  const ficha = clientes.find((c) => c.id === fichaId) ?? null;
  const lleno = clientes.length >= cupos;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Buscador valor={q} onChange={setQ} />
        <Button size="lg" className="h-14 text-base font-bold" onClick={() => setNuevo(true)} disabled={lleno}>
          <Plus /> Nuevo Alumno
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(local.requiere_mensualidad ? FILTROS : FILTROS.slice(0, 1)).map((f) => (
          <button
            key={f.v}
            type="button"
            aria-pressed={filtro === f.v}
            onClick={() => setFiltro(f.v)}
            className={cn("min-h-11 rounded-full px-4 text-sm font-bold", filtro === f.v ? f.activo : "border border-border bg-card text-foreground")}
          >
            {f.t} ({f.v === "todos" ? clientes.length : clientes.filter((c) => c.estado === f.v).length})
          </button>
        ))}
        <span className="ml-auto text-sm text-muted-foreground">
          Cupos: {clientes.length} / {cupos}
        </span>
      </div>

      {lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">No hay alumnos que coincidan.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {lista.map((c) => (
            <FilaAlumno key={c.id} c={c} mensualidad={local.requiere_mensualidad} onClick={() => setFichaId(c.id)} />
          ))}
        </div>
      )}

      <Dialog open={!!ficha} onOpenChange={(o) => !o && setFichaId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {ficha && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl">{ficha.nombre}</DialogTitle>
                <DialogDescription>{ficha.disciplina_o_nota || "Sin disciplina"}</DialogDescription>
              </DialogHeader>
              {local.requiere_mensualidad && (
                <div className="flex flex-wrap items-center gap-3">
                  <EstadoBadge estado={ficha.estado} />
                  <span className="text-sm">
                    Vence: <strong>{formatoFecha(ficha.fecha_vencimiento_plan)}</strong>
                  </span>
                </div>
              )}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Campo t="Sellos actuales" v={`${ficha.sellos_actuales} / ${local.meta_sellos}`} />
                <Campo t="Sello de esta semana" v={ficha.sello_semana ? "Entregado" : "Pendiente"} />
                <Campo t="Última asistencia" v={formatoFecha(ficha.ultima_asistencia)} />
                <Campo t="Teléfono" v={ficha.telefono || "—"} />
                <Campo t="Cumpleaños" v={formatoFecha(ficha.fecha_nacimiento)} />
                <Campo t="Inicio" v={formatoFecha(ficha.fecha_inicio)} />
                <Campo t="Beneficios canjeados" v={String(ficha.recompensas_canjeadas)} />
                <Campo t="Código del pase" v={ficha.codigo_corto ?? "Pendiente"} />
                {local.bienvenida_activa && <Campo t="Bienvenida" v={ficha.bienvenida_vista ? "Vista" : "Pendiente"} />}
                <div className="col-span-2">
                  <Campo t="Meta o nota personal" v={ficha.meta_personal || "—"} />
                </div>
              </dl>
              <div className="grid gap-3">
                {local.requiere_mensualidad && (
                  <>
                    <Button size="lg" className={cn("h-14 text-lg font-bold", VERDE)} disabled={ocupado} onClick={() => run(pagar({ data: { token, clienteId: ficha.id } }), "Pago registrado: +30 días")}>
                      Registrar Pago (+30 días)
                    </Button>
                    <Button size="lg" variant="destructive" className="h-12 text-base font-bold" disabled={ocupado || ficha.estado === "vencido"} onClick={() => run(pausar({ data: { token, clienteId: ficha.id } }), "Alumno marcado como vencido")}>
                      Marcar Vencido / Pausar
                    </Button>
                  </>
                )}
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 text-base"
                  onClick={async () => {
                    await navigator.clipboard.writeText(`${window.location.origin}/pase/${encodeURIComponent(ficha.codigo_corto ?? ficha.id)}`);
                    toast.success("Enlace del Pase de Alumno copiado");
                  }}
                >
                  <Copy /> Copiar enlace del Pase de Alumno
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <NuevoAlumnoDialog abierto={nuevo} cerrar={() => setNuevo(false)} token={token} hoy={hoy} esDojo={local.rubro === "dojo"} run={run} ocupado={ocupado} />
    </div>
  );
}

function Campo({ t, v }: { t: string; v: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{t}</dt>
      <dd className="break-words font-semibold">{v}</dd>
    </div>
  );
}

function NuevoAlumnoDialog({ abierto, cerrar, token, hoy, esDojo, run, ocupado }: { abierto: boolean; cerrar: () => void; token: string; hoy: string; esDojo: boolean; run: Run; ocupado: boolean }) {
  const crear = useServerFn(nuevoAlumno);
  const vacio = { nombre: "", telefono: "", fecha_nacimiento: "", disciplina_o_nota: esDojo ? DISCIPLINAS[0] : "", fecha_inicio: hoy };
  const [f, setF] = useState(vacio);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && cerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl">Nuevo Alumno</DialogTitle>
          <DialogDescription>Queda activo desde su fecha de inicio.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(crear({ data: { token, ...f, fecha_nacimiento: f.fecha_nacimiento || null } }), "Alumno creado");
            if (ok) {
              setF(vacio);
              cerrar();
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="n-nombre">Nombre</Label>
            <Input id="n-nombre" className="h-12 text-base" value={f.nombre} onChange={set("nombre")} required minLength={2} maxLength={80} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="n-telefono">Teléfono</Label>
            <Input id="n-telefono" type="tel" className="h-12 text-base" value={f.telefono} onChange={set("telefono")} maxLength={30} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="n-nac">Fecha de nacimiento</Label>
              <Input id="n-nac" type="date" className="h-12 text-base" value={f.fecha_nacimiento} onChange={set("fecha_nacimiento")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="n-inicio">Fecha de inicio</Label>
              <Input id="n-inicio" type="date" className="h-12 text-base" value={f.fecha_inicio} onChange={set("fecha_inicio")} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="n-disc">{esDojo ? "Disciplina" : "Nota"}</Label>
            {esDojo ? (
              <select id="n-disc" className="h-12 w-full rounded-md border border-input bg-card px-3 text-base" value={f.disciplina_o_nota} onChange={set("disciplina_o_nota")}>
                {DISCIPLINAS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            ) : (
              <Input id="n-disc" className="h-12 text-base" value={f.disciplina_o_nota} onChange={set("disciplina_o_nota")} maxLength={80} />
            )}
          </div>
          <Button type="submit" size="lg" className="h-14 text-lg font-bold" disabled={ocupado}>
            Crear alumno
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Pestaña 2 ----------
function SellosCredencial({ token, local, clientes, run, ocupado }: PropsTab) {
  const [q, setQ] = useState("");
  const [id, setId] = useState<string | null>(null);
  const [beneficio, setBeneficio] = useState<string>(BENEFICIOS[0]);
  const sellar = useServerFn(sumarSello);
  const canje = useServerFn(canjear);

  const c = clientes.find((x) => x.id === id) ?? null;
  const lista = clientes.filter((x) => coincide(x, q));
  const completa = !!c && c.sellos_actuales >= local.meta_sellos;
  const diaPermitido = diaSelloPermitido(local, hoyChile());

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div className="space-y-3">
        <p className="text-muted-foreground">Acerca la Credencial Digital del alumno o búscalo para registrar su asistencia.</p>
        <Buscador valor={q} onChange={setQ} />
        <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
          {lista.map((x) => (
            <FilaAlumno key={x.id} c={x} mensualidad={local.requiere_mensualidad} activo={x.id === id} onClick={() => setId(x.id)} />
          ))}
          {lista.length === 0 && <p className="p-6 text-center text-muted-foreground">No hay alumnos que coincidan.</p>}
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5" aria-label="Registro de Asistencia">
        {!c ? (
          <p className="py-10 text-center text-muted-foreground">Selecciona un alumno para sumar sellos o canjear beneficios.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-3xl font-bold leading-none">{c.nombre}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{c.disciplina_o_nota || "Sin disciplina"}</p>
              </div>
              {local.requiere_mensualidad && <EstadoBadge estado={c.estado} />}
            </div>

            {local.requiere_mensualidad && c.estado === "vencido" ? (
              <div role="alert" className="flex gap-3 rounded-xl bg-destructive p-4 text-destructive-foreground">
                <AlertTriangle className="mt-0.5 size-6 shrink-0" />
                <p className="text-lg font-bold leading-snug">Plan vencido — Regularizar pago para continuar entrenando</p>
              </div>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-sm font-semibold">
                    Sellos: {c.sellos_actuales} / {local.meta_sellos}
                  </p>
                  <Sellos actuales={c.sellos_actuales} meta={local.meta_sellos} logo={local.logo_url} />
                </div>
                <Button size="lg" className={cn("h-16 w-full text-xl font-bold", VERDE)} disabled={ocupado || completa || c.sello_semana || !diaPermitido} onClick={() => run(sellar({ data: { token, clienteId: c.id } }), "Sello sumado")}>
                  <Stamp className="size-6" /> +1 Sello / Asistencia
                </Button>
                <p className="text-sm text-muted-foreground">{resumenDiasSellos(local)} · 1 sello por semana / 4 al mes</p>
                {!diaPermitido && <p role="status" className="text-sm text-warning">Hoy no se entregan sellos según la configuración del local.</p>}
                {completa && <p className="text-sm font-medium">Tarjeta completa: canjea el beneficio para volver a empezar.</p>}

                {c.sello_semana && !completa && <p className="text-sm font-medium">Ya tiene su sello de esta semana. Podrá sumar otro desde el lunes (máximo 1 por semana).</p>}

                <div className="space-y-2 rounded-xl border border-border p-4">
                  <Label htmlFor="beneficio">Beneficio a canjear</Label>
                  <select id="beneficio" className="h-12 w-full rounded-md border border-input bg-card px-3 text-base" value={beneficio} onChange={(e) => setBeneficio(e.target.value)}>
                    {BENEFICIOS.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                  <Button size="lg" className="h-14 w-full text-lg font-bold" disabled={ocupado || !completa} onClick={() => run(canje({ data: { token, clienteId: c.id, beneficio } }), "Beneficio canjeado")}>
                    <Gift /> Canjear Beneficio
                  </Button>
                  {!completa && <p className="text-sm text-muted-foreground">Disponible al completar los {local.meta_sellos} sellos.</p>}
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------- Pestaña 3 ----------
const SUGERENCIAS = [
  "Nueva semana, nuevo round. La constancia le gana al talento: nos vemos en el tatami.",
  "No cuentes los días, haz que los días cuenten. ¡A entrenar!",
  "La disciplina es hacer lo que toca aunque no tengas ganas. Esta semana, un entrenamiento más.",
  "Cada sello es un paso. Suma el tuyo hoy.",
];

function MensajesAvisos({ token, local, clientes, hoy, run, ocupado }: PropsTab & { hoy: string }) {
  const publicar = useServerFn(guardarMensajeLunes);
  const avisar = useServerFn(enviarAviso);
  const [mensaje, setMensaje] = useState(local.mensaje_lunes);
  const [enviados, setEnviados] = useState<Set<string>>(new Set());

  const grupos = useMemo(() => {
    const primer = (c: ClienteVista) => c.nombre.split(" ")[0] ?? c.nombre;
    return [
      {
        clave: "vencimiento",
        titulo: "Por vencer (desde 5 días antes)",
        icono: <AlertTriangle className="size-5" />,
        boton: "Activar aviso",
        lista: clientes.filter((c) => c.estado === "por_vencer"),
        detalle: (c: ClienteVista) => `Vence ${formatoFecha(c.fecha_vencimiento_plan)}`,
        texto: (c: ClienteVista) => `${primer(c)}, tu plan vence el ${formatoFecha(c.fecha_vencimiento_plan)}. Renueva en recepción para seguir sumando sellos.`,
      },
      {
        clave: "cumpleanos",
        titulo: "Cumpleaños de hoy",
        icono: <Cake className="size-5" />,
        boton: "Enviar saludo",
        lista: clientes.filter((c) => c.cumple_hoy),
        detalle: () => "Está de cumpleaños hoy",
        texto: (c: ClienteVista) => `¡Feliz cumpleaños, ${primer(c)}! Pasa por recepción, te espera un saludo especial de ${local.nombre}.`,
      },
      {
        clave: "abandono",
        titulo: `Radar anti-abandono (${DIAS_ABANDONO}+ días sin venir)`,
        icono: <Radar className="size-5" />,
        boton: "Enviar ánimo",
        lista: clientes.filter((c) => c.estado !== "vencido" && diasEntre(c.ultima_asistencia ?? c.fecha_inicio, hoy) >= DIAS_ABANDONO),
        detalle: (c: ClienteVista) => (c.ultima_asistencia ? `Última asistencia: ${formatoFecha(c.ultima_asistencia)}` : "Aún sin asistencias"),
        texto: (c: ClienteVista) => `${primer(c)}, te echamos de menos en el tatami. Vuelve esta semana y retoma tu ritmo.`,
      },
      {
        clave: "bienvenida",
        titulo: "Bienvenida del primer mes",
        icono: <HeartHandshake className="size-5" />,
        boton: "Enviar bienvenida",
        lista: clientes.filter((c) => {
          const d = diasEntre(c.fecha_inicio, hoy);
          return d >= 0 && d <= 30;
        }),
        detalle: (c: ClienteVista) => `Comenzó el ${formatoFecha(c.fecha_inicio)}`,
        texto: (c: ClienteVista) => `¡Bienvenido a ${local.nombre}, ${primer(c)}! Tu primer mes es el más importante: ven seguido y completa tu tarjeta.`,
      },
    ].filter((g) => (g.clave !== "vencimiento" || local.requiere_mensualidad) && (g.clave !== "bienvenida" || local.bienvenida_activa));
  }, [clientes, hoy, local.nombre, local.requiere_mensualidad, local.bienvenida_activa]);

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl font-bold uppercase leading-none">Mensaje motivador del lunes</h2>
        <p className="mt-2 text-sm text-muted-foreground">Todos los alumnos lo ven en su pase durante la semana.</p>
        <Label htmlFor="mensaje" className="sr-only">
          Mensaje de la semana
        </Label>
        <Textarea id="mensaje" className="mt-3 min-h-28 text-base" value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={400} />
        <div className="mt-3 space-y-2">
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" onClick={() => setMensaje(s)} className="block w-full rounded-lg bg-muted p-3 text-left text-sm hover:bg-accent">
              {s}
            </button>
          ))}
        </div>
        <Button size="lg" className="mt-4 h-14 w-full text-lg font-bold" disabled={ocupado} onClick={() => run(publicar({ data: { token, mensaje } }), "Mensaje publicado para la semana")}>
          Guardar y publicar
        </Button>
      </section>

      <div className="space-y-5">
        {grupos.map((g) => (
          <section key={g.clave} className="rounded-2xl border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 text-xl font-bold uppercase leading-none">
              {g.icono} {g.titulo}
            </h2>
            {g.lista.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Nadie por ahora.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {g.lista.map((c) => {
                  const k = `${g.clave}:${c.id}`;
                  const listo = enviados.has(k);
                  return (
                    <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted p-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{c.nombre}</p>
                        <p className="truncate text-sm text-muted-foreground">{g.detalle(c)}</p>
                      </div>
                      <Button
                        variant={listo ? "outline" : "default"}
                        className="h-11 font-bold"
                        disabled={ocupado || listo}
                        onClick={async () => {
                          const ok = await run(avisar({ data: { token, clienteId: c.id, tipo: g.clave, texto: g.texto(c) } }), `Aviso enviado a ${c.nombre}`);
                          if (ok) setEnviados((p) => new Set(p).add(k));
                        }}
                      >
                        {listo ? "Enviado" : g.boton}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
