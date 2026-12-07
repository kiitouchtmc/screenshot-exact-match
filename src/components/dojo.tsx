import emblema from "@/assets/emblema-eyexel.png.asset.json";
import { cn } from "@/lib/utils";
import type { EstadoPlan } from "@/lib/reglas";
import { Check } from "lucide-react";

/** Emblema del local (figura sin letras) dentro de un círculo claro. */
export function Emblema({ src, className }: { src?: string | null | undefined; className?: string | undefined }) {
  return (
    <span className={cn("inline-flex shrink-0 overflow-hidden rounded-full bg-card ring-1 ring-border", className)}>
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

export function Sellos({ actuales, meta, oscuro }: { actuales: number; meta: number; oscuro?: boolean }) {
  return (
    <div className={cn("grid gap-2.5", COLUMNAS[meta] ?? "grid-cols-4")} role="img" aria-label={`${actuales} de ${meta} sellos`}>
      {Array.from({ length: meta }, (_, i) => {
        const lleno = i < actuales;
        return (
          <div
            key={i}
            className={cn(
              "flex aspect-square items-center justify-center rounded-full border-2 text-sm font-bold",
              lleno
                ? "border-gold bg-gold text-pase"
                : oscuro
                  ? "border-dashed border-pase-muted/50 text-pase-muted"
                  : "border-dashed border-input text-muted-foreground",
            )}
          >
            {lleno ? <Check className="size-5" strokeWidth={3} /> : i + 1}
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
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <Emblema src={logo} className="mx-auto size-24" />
        <h1 className="mt-4 text-3xl font-bold uppercase leading-none">{titulo}</h1>
        <div className="mt-4 space-y-4 text-left">{children}</div>
      </div>
    </main>
  );
}
