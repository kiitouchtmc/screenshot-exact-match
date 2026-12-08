import emblema from "@/assets/emblema-eyexel.png.asset.json";
import { cn } from "@/lib/utils";
import type { EstadoPlan } from "@/lib/reglas";

/** Emblema del local (figura sin letras) dentro de un círculo claro. */
export function Emblema({ src, className }: { src?: string | null | undefined; className?: string | undefined }) {
  return (
    <span className={cn("inline-flex shrink-0 overflow-hidden rounded-full bg-foreground ring-2 ring-gold-deep/70", className)}>
      <img src={src || emblema.url} alt="" width={96} height={96} className="size-full object-cover" />
    </span>
  );
}

const ESTADOS: Record<EstadoPlan, { texto: string; clase: string }> = {
  activo: { texto: "Activo", clase: "bg-success text-success-foreground" },
  por_vencer: { texto: "Por vencer", clase: "bg-warning text-warning-foreground" },
  vencido: { texto: "Vencido", clase: "bg-destructive text-destructive-foreground" },
};

export function EstadoBadge({ estado, className }: { estado: EstadoPlan; className?: string }) {
  const e = ESTADOS[estado];
  return (
    <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", e.clase, className)}>
      {e.texto}
    </span>
  );
}

const COLUMNAS: Record<number, string> = { 4: "grid-cols-4", 6: "grid-cols-3", 8: "grid-cols-4", 12: "grid-cols-4 sm:grid-cols-6" };

/** Sellos con el emblema: dorados e iluminados los obtenidos, plateados y apagados los pendientes. */
export function Sellos({ actuales, meta, logo }: { actuales: number; meta: number; logo?: string | null | undefined }) {
  return (
    <div className={cn("grid gap-2.5", COLUMNAS[meta] ?? "grid-cols-4")} role="img" aria-label={`${actuales} de ${meta} sellos`}>
      {Array.from({ length: meta }, (_, i) => {
        const lleno = i < actuales;
        return (
          <div
            key={i}
            data-sello={lleno ? "obtenido" : "pendiente"}
            className={cn(
              "isolate aspect-square overflow-hidden rounded-full border-2",
              lleno ? "border-gold" : "border-silver/25 bg-silver/40 opacity-40",
            )}
            style={lleno ? { backgroundImage: "var(--gradient-gold)", boxShadow: "var(--shadow-sello)" } : undefined}
          >
            <img
              src={logo || emblema.url}
              alt=""
              width={96}
              height={96}
              loading="lazy"
              className={cn("size-full object-cover mix-blend-multiply", !lleno && "grayscale")}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Pantalla centrada con el emblema arriba: accesos y avisos simples. */
export function PantallaCentral({ titulo, children, logo }: { titulo: string; children: React.ReactNode; logo?: string | null | undefined }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-gold-deep/40 bg-card p-6 text-center shadow-sm">
        <Emblema src={logo} className="mx-auto size-24" />
        <h1 className="mt-4 text-3xl font-bold uppercase leading-none">{titulo}</h1>
        <div className="mt-4 space-y-4 text-left">{children}</div>
      </div>
    </main>
  );
}
