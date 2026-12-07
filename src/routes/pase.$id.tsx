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
import { DISCIPLINAS, formatoFecha, type AvisoVista, type ClienteVista, type LocalVista } from "@/lib/reglas";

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

function ErrorPase({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PantallaCentral titulo="No pudimos cargar tu pase">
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

  useEffect(() => {
    if (data) window.localStorage.setItem("pase_id", id);
  }, [data, id]);

  if (!data) return <SinPase />;
  const { local, cliente, avisos } = data;

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Emblema src={local.logo_url} className="size-11" />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold uppercase leading-none">{local.nombre}</p>
            <p className="text-sm text-muted-foreground">Mi Pase</p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-5 px-4 py-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-5">
          <TarjetaPase local={local} cliente={cliente} />
          <Progreso cliente={cliente} meta={local.meta_sellos} />
        </div>
        <div className="space-y-5">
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
      className="rounded-3xl p-5 text-pase-foreground"
      style={{ backgroundImage: "var(--gradient-pase)", boxShadow: "var(--shadow-pase)" }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Emblema src={local.logo_url} className="size-14 ring-0" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold uppercase leading-tight">{local.nombre}</p>
            <p className="text-xs uppercase tracking-widest text-pase-muted">Pase de Alumno</p>
          </div>
        </div>
        {local.requiere_mensualidad && <EstadoBadge estado={cliente.estado} />}
      </div>

      <h1 className="mt-5 truncate text-3xl font-bold leading-none">{cliente.nombre}</h1>
      <p className="mt-1 text-sm text-pase-muted">{cliente.disciplina_o_nota || "Alumno"}</p>

      {local.requiere_mensualidad && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="size-4 text-gold" />
            Vence: <strong>{formatoFecha(cliente.fecha_vencimiento_plan)}</strong>
          </span>
          {textoPlan && <span className={cliente.estado === "vencido" ? "font-semibold text-destructive-foreground" : "font-semibold text-gold"}>{textoPlan}</span>}
        </div>
      )}

      <div className="mt-5 rounded-2xl border border-pase-muted/25 p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-sm font-semibold uppercase tracking-wide">Sellos</p>
          <p className="font-display text-2xl font-bold text-gold">
            {cliente.sellos_actuales} / {local.meta_sellos}
          </p>
        </div>
        <Sellos actuales={cliente.sellos_actuales} meta={local.meta_sellos} oscuro />
        <p className="mt-3 text-sm text-pase-muted">
          {completa
            ? "¡Tarjeta completa! Pide tu beneficio en recepción."
            : `Te faltan ${local.meta_sellos - cliente.sellos_actuales} para tu próximo beneficio.`}
        </p>
      </div>
    </section>
  );
}

function Progreso({ cliente, meta }: { cliente: ClienteVista; meta: number }) {
  return (
    <section className="grid grid-cols-3 gap-3">
      <Dato icono={<Flame className="size-5" />} valor={String(cliente.racha_semanal)} texto="Asistencias esta semana" />
      <div className="rounded-2xl border border-border bg-card p-3">
        <Trophy className="size-5 text-muted-foreground" />
        <div className="mt-2 flex gap-1" role="img" aria-label={`Reto de 3 semanas: ${cliente.reto_3_semanas_progreso} de 3`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-2.5 flex-1 rounded-full ${i < cliente.reto_3_semanas_progreso ? "bg-gold" : "bg-muted"}`} />
          ))}
        </div>
        <p className="mt-2 text-xs leading-tight text-muted-foreground">Reto 3 semanas seguidas</p>
      </div>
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
      <span className="text-muted-foreground">{icono}</span>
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
    onError: () => toast.error("Revisa los datos e inténtalo de nuevo"),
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
