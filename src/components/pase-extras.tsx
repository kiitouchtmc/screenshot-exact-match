import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Cake, Copy, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Emblema } from "@/components/dojo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confirmarBienvenida, prepararWallet } from "@/lib/dojo.functions";
import { bienvenidaDisponible, type ClienteVista, type LocalVista, type MovimientoPase } from "@/lib/reglas";

export function QrPase({ cliente, grande = false }: { cliente: ClienteVista; grande?: boolean }) {
  return <div className="space-y-2 text-center">
    <div className="mx-auto w-fit max-w-full rounded-xl bg-white p-3">
      <QRCodeSVG value={cliente.id} size={grande ? 256 : 160} level="M" marginSize={2} title="QR de mi Pase de Alumno" className="h-auto max-w-full" />
    </div>
    <p className="font-mono text-sm font-bold text-gold">{cliente.codigo_corto ? `#${cliente.codigo_corto.replace(/^#/, "")}` : "Código pendiente"}</p>
  </div>;
}

export function BienvenidaPase({ local, cliente, volver, cerrar }: { local: LocalVista; cliente: ClienteVista; volver: boolean; cerrar: () => void }) {
  const qc = useQueryClient();
  const confirmar = useServerFn(confirmarBienvenida);
  const disponible = bienvenidaDisponible(local);
  const primera = disponible && !cliente.bienvenida_vista;
  const m = useMutation({ mutationFn: () => confirmar({ data: { id: cliente.id } }), onSuccess: async (r) => {
    if (!r.ok) return void toast.error(r.error);
    await qc.invalidateQueries({ queryKey: ["pase"] });
    cerrar();
  }, onError: () => toast.error("No se confirmó tu bienvenida. Inténtalo de nuevo.") });
  return <Dialog open={disponible && (primera || volver)} onOpenChange={(o) => { if (!o && !primera) cerrar(); }}>
    <DialogContent className="max-h-[90vh] overflow-y-auto border-gold-deep sm:max-w-lg" onEscapeKeyDown={(e) => { if (primera) e.preventDefault(); }} onInteractOutside={(e) => { if (primera) e.preventDefault(); }}>
      <DialogHeader>
        <Emblema src={local.logo_url} className="mx-auto size-20" />
        <DialogTitle className="text-center text-3xl text-gold">Bienvenido a {local.nombre}</DialogTitle>
        <DialogDescription className="whitespace-pre-wrap text-center text-base text-foreground">{local.bienvenida_texto || `${cliente.nombre}, este es tu pase personal de asistencia y beneficios.`}</DialogDescription>
      </DialogHeader>
      {local.bienvenida_video_url?.trim() && <video aria-label="Video de bienvenida" src={local.bienvenida_video_url} controls playsInline preload="none" className="aspect-video w-full rounded-xl bg-background" />}
      {m.data?.ok === false && <p role="alert" className="text-sm text-destructive">{m.data.error}</p>}
      <Button size="lg" className="min-h-14 text-lg font-bold" disabled={m.isPending} onClick={() => { if (primera) m.mutate(); else cerrar(); }}>
        {m.isPending ? "Confirmando…" : "Continuar a mi Tarjeta"}
      </Button>
    </DialogContent>
  </Dialog>;
}

export function CumplePase({ cliente }: { cliente: ClienteVista }) {
  if (!cliente.cumple_hoy) return null;
  return <section aria-label="Saludo de cumpleaños" className="space-y-2 rounded-2xl border border-gold-deep bg-card p-5 text-gold">
    <h2 className="flex items-center gap-2 text-2xl font-bold"><Cake /> ¡Feliz cumpleaños, {cliente.nombre.split(" ")[0]}!</h2>
    <p className="text-sm text-foreground">Todo el equipo te desea un gran día. Consulta en recepción tu detalle de cumpleaños.</p>
    <span className="inline-flex rounded-full border border-gold-deep px-3 py-1 text-sm font-semibold">Clase / regalo especial de cumpleaños</span>
  </section>;
}

export function WalletPase({ cliente }: { cliente: ClienteVista }) {
  const [abierto, setAbierto] = useState(false);
  const preparar = useServerFn(prepararWallet);
  const m = useMutation({ mutationFn: () => preparar({ data: { id: cliente.id } }), onSuccess: (r) => {
    if (!r.ok) return void toast.error(r.error);
    setAbierto(true);
  }, onError: () => toast.error("No pudimos preparar tu pase. Inténtalo de nuevo.") });
  return <>
    <Button size="lg" variant="outline" className="h-auto min-h-14 w-full whitespace-normal border-gold-deep bg-card text-gold" onClick={() => m.mutate()} disabled={m.isPending}>
      <Wallet className="shrink-0" /> {m.isPending ? "Preparando…" : "Guardar en Apple Wallet / Google Wallet"}
    </Button>
    <Dialog open={abierto} onOpenChange={setAbierto}><DialogContent className="max-h-[90vh] overflow-y-auto border-gold-deep">
      <DialogHeader><DialogTitle className="text-2xl text-gold">Guarda tu pase digital</DialogTitle><DialogDescription>Apple Wallet y Google Wallet aún no están conectados. Usa tu QR o agrega tu pase a la pantalla de inicio.</DialogDescription></DialogHeader>
      <QrPase cliente={cliente} grande />
      <Button variant="outline" className="min-h-12" onClick={async () => {
        try { await navigator.clipboard.writeText(`${window.location.origin}/pase/${cliente.id}`); toast.success("Enlace personal copiado"); }
        catch { toast.error("No pudimos copiar el enlace. Puedes copiar la dirección de esta página."); }
      }}><Copy /> Copiar mi enlace personal</Button>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
        <li>Abre tu enlace personal en Safari (iPhone) o Chrome (Android).</li>
        <li>En Compartir o en el menú del navegador, elige “Agregar a pantalla de inicio”.</li>
      </ol>
    </DialogContent></Dialog>
  </>;
}

export function MovimientosPase({ movimientos }: { movimientos: MovimientoPase[] }) {
  return <section className="rounded-2xl border border-border bg-card p-5">
    <h2 className="text-2xl font-bold text-gold">Últimos Movimientos</h2>
    {!movimientos.length ? <p className="mt-3 text-sm text-muted-foreground">Aún no tienes movimientos registrados.</p> : <ol className="mt-4 space-y-3">
      {movimientos.slice(0, 10).map((m) => <li key={m.id} className="rounded-xl border border-border p-3">
        <p className="font-semibold capitalize">{m.tipo}</p><p className="text-sm">{m.detalle}</p>
        <time dateTime={m.fecha} className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", dateStyle: "medium", timeStyle: "short" }).format(new Date(m.fecha))}</time>
      </li>)}
    </ol>}
  </section>;
}