import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Bell, BellRing, Cake, CalendarClock, Flame, Gift, Megaphone, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Emblema, EstadoBadge, PantallaCentral, Sellos } from "@/components/dojo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { guardarMisDatos } from "@/lib/dojo.functions";
import { paseQuery } from "@/lib/dojo.queries";
import { DISCIPLINAS, resumenDiasSellos, formatoFecha, type AvisoVista, type ClienteVista, type LocalVista } from "@/lib/reglas";

export const Route = createFileRoute("/pase/$id")({
  loader: async ({ context, params }) => {
    const pase = await context.queryClient.ensureQueryData(paseQuery(params.id));
    if (!pase) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Mi Pase — EYEXEL artes marciales" },
      { name: "description", content: "Tu Pase de Alumno: sellos de asistencia, estado del plan, beneficios y avisos." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Mi Pase — EYEXEL artes marciales" },
      { property: "og:description", content: "Tu Pase de Alumno: sellos de asistencia, estado del plan, beneficios y avisos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PasePage,
  notFoundComponent: SinPase,
  errorComponent: ErrorPase,
});

function SinPase() {
  return (
    <PantallaCentral titulo="Pase no encontrado">
      <p className="text-center text-muted-foreground">Este enlace no corresponde a ningún Pase de Alumno. Pide tu enlace en recepción.</p>
    </PantallaCentral>
  );
}

function ErrorPase({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PantallaCentral titulo="No pudimos cargar tu pase">
      <p role="alert" className="break-words rounded-xl border border-destructive bg-card p-4 text-sm text-destructive">
        {error instanceof Error ? error.message : "Error de conexión con Supabase."}
      </p>
      <Button
        size="lg"
        className="w-full"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Reintentar
      </Button>
    </PantallaCentral>
  );
}

function PasePage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery({ ...paseQuery(id), refetchInterval: 8000 });

  if (!data) return <SinPase />;
  const { local, cliente, avisos } = data;

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Emblema src={local.logo_url} className="size-11" />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold uppercase leading-none text-gold">{local.nombre}</p>
            <p className="text-sm text-muted-foreground">Mi Pase</p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-5 px-4 py-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-5">
          <TarjetaPase local={local} cliente={cliente} />
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">{resumenDiasSellos(local)} · 1 sello por semana / 4 al mes</p>
          <Progreso cliente={cliente} meta={local.meta_sellos} />
        </div>
        <div className="space-y-5">
          {local.bienvenida_activa && (local.bienvenida_texto || local.bienvenida_video_url) && <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-2xl font-bold text-gold">Bienvenida</h2>
            {local.bienvenida_texto && <p className="whitespace-pre-wrap">{local.bienvenida_texto}</p>}
            {local.bienvenida_video_url && <Button asChild variant="outline" className="min-h-12"><a href={local.bienvenida_video_url} target="_blank" rel="noopener noreferrer">Ver video de bienvenida</a></Button>}
          </section>}
          <Avisos avisos={avisos} nombreLocal={local.nombre} />
          <MisDatos cliente={cliente} esDojo={local.rubro === "dojo"} />
        </div>
      </main>
    </div>
  );
}

function TarjetaPase({ local, cliente }: { local: LocalVista; cliente: ClienteVista }) {
  const completa = cliente.sellos_actuales >= local.meta_sellos;
  const textoPlan =
    cliente.estado === "vencido"
      ? "Plan vencido — regulariza tu pago en recepción"
      : cliente.estado === "por_vencer" && cliente.dias_restantes !== null
        ? cliente.dias_restantes === 0
          ? "Tu plan vence hoy"
          : `Vence en ${cliente.dias_restantes} ${cliente.dias_restantes === 1 ? "día" : "días"}`
        : null;

  return (
    <section
      aria-label="Pase de Alumno"
      className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border border-gold-deep/70 text-pase-foreground"
      style={{ backgroundImage: "var(--gradient-pase)", boxShadow: "var(--shadow-pase)" }}
    >
      <div aria-hidden className="textura-jaula pointer-events-none absolute inset-0" />
      <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -right-16 top-24 size-72 text-gold/10" fill="none" stroke="currentColor">
        <polygon points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30" strokeWidth="1.5" />
        <polygon points="34,14 66,14 86,34 86,66 66,86 34,86 14,66 14,34" strokeWidth="0.75" />
      </svg>

      <div className="relative">
        <div className="h-1.5" style={{ backgroundImage: "var(--gradient-gold)" }} />

        <header className="px-5 pt-5 text-center">
          <Emblema src={local.logo_url} className="mx-auto size-20" />
          <p className="mt-3 font-display text-2xl font-bold uppercase leading-none tracking-wide text-gold">{local.nombre}</p>
          <p className="mt-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.3em] text-pase-muted">{local.rubro === "dojo" ? "Pase de Alumno · MMA y Boxeo" : "Pase de Alumno"}</p>
        </header>

        <div className="mt-5 px-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <div className="min-w-0">
              <p className="text-[0.7rem] font-semibold uppercase tracking-widest text-gold-deep">Alumno</p>
              <h1 className="truncate text-3xl font-bold leading-tight text-pase-foreground">{cliente.nombre}</h1>
              <p className="truncate text-sm text-pase-muted">{cliente.disciplina_o_nota || "Alumno"}</p>
            </div>
            {local.requiere_mensualidad && <EstadoBadge estado={cliente.estado} />}
          </div>

          {local.requiere_mensualidad && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-pase-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-4 text-gold" />
                Vence: <strong className="text-pase-foreground">{formatoFecha(cliente.fecha_vencimiento_plan)}</strong>
              </span>
              {textoPlan && <span className={cliente.estado === "vencido" ? "font-semibold text-destructive" : "font-semibold text-gold"}>{textoPlan}</span>}
            </div>
          )}
        </div>

        {/* Corte de pase: muescas laterales y línea punteada */}
        <div aria-hidden className="relative my-5 flex items-center">
          <span className="-ml-3 size-6 shrink-0 rounded-full border border-gold-deep/70 bg-background" />
          <span className="grow border-t border-dashed border-gold-deep/50" />
          <span className="-mr-3 size-6 shrink-0 rounded-full border border-gold-deep/70 bg-background" />
        </div>

        <div className="px-5">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="text-sm font-semibold uppercase tracking-widest text-pase-muted">Sellos</p>
            <p className="font-display text-3xl font-bold leading-none text-gold">
              {cliente.sellos_actuales} <span className="text-lg text-pase-muted">/ {local.meta_sellos}</span>
            </p>
          </div>
          <Sellos actuales={cliente.sellos_actuales} meta={local.meta_sellos} logo={local.logo_url} />
        </div>

        <div className="mt-5 flex items-center gap-3 border-t border-gold-deep/30 bg-pase/60 px-5 py-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold-deep/60 text-gold">
            {completa ? <Trophy className="size-5" /> : <Gift className="size-5" />}
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-gold">
              {completa
                ? "¡Tarjeta completa! Pide tu beneficio en recepción."
                : `Te faltan ${local.meta_sellos - cliente.sellos_actuales} para tu próximo beneficio`}
            </p>
            <p className="text-xs text-pase-muted">
              Recompensas canjeadas: <strong className="text-pase-foreground">{cliente.recompensas_canjeadas}</strong>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Progreso({ cliente, meta }: { cliente: ClienteVista; meta: number }) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <Dato icono={<Flame className="size-5" />} valor={cliente.sello_semana ? "Listo" : "Pendiente"} texto="Sello de esta semana (1 por semana)" />
      <Dato
        icono={<Gift className="size-5" />}
        valor={String(cliente.recompensas_canjeadas)}
        texto={cliente.sellos_actuales >= meta ? "Canjeadas · 1 disponible" : "Recompensas canjeadas"}
      />
    </section>
  );
}

function Dato({ icono, valor, texto }: { icono: React.ReactNode; valor: string; texto: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <span className="text-gold">{icono}</span>
      <p className="mt-1 font-display text-3xl font-bold leading-none">{valor}</p>
      <p className="mt-1 text-xs leading-tight text-muted-foreground">{texto}</p>
    </div>
  );
}

const ICONOS: Record<string, React.ReactNode> = {
  cumpleanos: <Cake className="size-5" />,
  vencimiento: <CalendarClock className="size-5" />,
  canje: <Gift className="size-5" />,
  bono: <Trophy className="size-5" />,
};

function Avisos({ avisos, nombreLocal }: { avisos: AvisoVista[]; nombreLocal: string }) {
  const [permiso, setPermiso] = useState<string>("default");
  const vistos = useRef<Set<string> | null>(null);

  useEffect(() => {
    if ("Notification" in window) setPermiso(Notification.permission);
    else setPermiso("unsupported");
  }, []);

  // Muestra una notificación del navegador cuando llega un aviso nuevo con el pase abierto.
  useEffect(() => {
    const ids = new Set(avisos.map((a) => a.id));
    if (vistos.current && permiso === "granted") {
      const nuevo = avisos.find((a) => !vistos.current?.has(a.id));
      if (nuevo) {
        try {
          new Notification(nombreLocal, { body: nuevo.texto, icon: "/icon-192.png" });
        } catch {
          toast(nuevo.texto);
        }
      }
    }
    vistos.current = ids;
  }, [avisos, permiso, nombreLocal]);

  const activar = async () => {
    if (!("Notification" in window)) {
      toast.error("Este navegador no admite notificaciones. Tus avisos seguirán aquí.");
      return;
    }
    const p = await Notification.requestPermission();
    setPermiso(p);
    if (p === "granted") toast.success("Notificaciones activadas");
    else toast.error("No se activaron. Puedes permitirlas en los ajustes del navegador.");
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="text-2xl font-bold uppercase leading-none">Avisos</h2>
        {permiso === "granted" ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
            <BellRing className="size-4" /> Notificaciones activas
          </span>
        ) : (
          <Button variant="outline" onClick={activar}>
            <Bell /> Activar notificaciones
          </Button>
        )}
      </div>
      {avisos.length === 0 ? (
        <p className="mt-4 text-muted-foreground">Aún no tienes avisos.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {avisos.map((a) => (
            <li key={a.id} className="flex gap-3 rounded-xl bg-muted p-3">
              <span className="mt-0.5 shrink-0 text-foreground">{ICONOS[a.tipo] ?? <Megaphone className="size-5" />}</span>
              <div className="min-w-0">
                <p className="leading-snug">{a.texto}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatoFecha(a.fecha)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MisDatos({ cliente, esDojo }: { cliente: ClienteVista; esDojo: boolean }) {
  const qc = useQueryClient();
  const guardar = useServerFn(guardarMisDatos);
  const [f, setF] = useState({
    nombre: cliente.nombre,
    telefono: cliente.telefono,
    fecha_nacimiento: cliente.fecha_nacimiento ?? "",
    disciplina_o_nota: cliente.disciplina_o_nota,
    meta_personal: cliente.meta_personal,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));
  // El botón se habilita cuando la página ya responde, para no perder lo escrito.
  const [listo, setListo] = useState(false);
  useEffect(() => setListo(true), []);

  const m = useMutation({
    mutationFn: () => guardar({ data: { id: cliente.id, ...f, fecha_nacimiento: f.fecha_nacimiento || null } }),
    onSuccess: (r) => {
      if (!r.ok) return void toast.error(r.error);
      toast.success("Tus datos se guardaron");
      void qc.invalidateQueries({ queryKey: ["pase", cliente.id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "No se pudo conectar con Supabase. Revisa los datos e inténtalo de nuevo"),
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-2xl font-bold uppercase leading-none">Mis Datos</h2>
      <form
        className="mt-4 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="nombre">Nombre completo</Label>
          <Input id="nombre" className="h-12 text-base" value={f.nombre} onChange={set("nombre")} required minLength={2} maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nacimiento">Fecha de nacimiento</Label>
          <Input id="nacimiento" type="date" className="h-12 text-base" value={f.fecha_nacimiento} onChange={set("fecha_nacimiento")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="telefono">Teléfono</Label>
          <Input id="telefono" type="tel" className="h-12 text-base" value={f.telefono} onChange={set("telefono")} maxLength={30} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="disciplina">Disciplina / enfoque</Label>
          {esDojo ? (
            <select
              id="disciplina"
              className="h-12 w-full rounded-md border border-input bg-card px-3 text-base"
              value={f.disciplina_o_nota}
              onChange={set("disciplina_o_nota")}
            >
              <option value="">Elegir…</option>
              {DISCIPLINAS.map((d) => (
                <option key={d}>{d}</option>
              ))}
              {f.disciplina_o_nota && !(DISCIPLINAS as readonly string[]).includes(f.disciplina_o_nota) && <option>{f.disciplina_o_nota}</option>}
            </select>
          ) : (
            <Input id="disciplina" className="h-12 text-base" value={f.disciplina_o_nota} onChange={set("disciplina_o_nota")} maxLength={80} />
          )}
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="meta">Meta o nota personal</Label>
          <Textarea id="meta" className="min-h-24 text-base" value={f.meta_personal} onChange={set("meta_personal")} maxLength={300} />
        </div>
        <Button type="submit" size="lg" className="h-14 text-lg font-bold sm:col-span-2" disabled={!listo || m.isPending}>
          {m.isPending ? "Guardando…" : "Guardar mis datos"}
        </Button>
      </form>
    </section>
  );
}
