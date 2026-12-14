import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import type { Res } from "@/lib/reglas";

/** Ejecuta una acción del servidor, avisa el resultado y refresca los datos de la vista. */
export function useAcciones(claveDatos: string, salir: () => void) {
  const qc = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const run = async (accion: Promise<Res>, exito: string): Promise<boolean> => {
    setOcupado(true);
    try {
      const r = await accion;
      if (!r.ok) {
        toast.error(r.error);
        if (r.sesion) salir();
        return false;
      }
      toast.success(exito);
      await qc.invalidateQueries({ queryKey: [claveDatos] });
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo conectar con Supabase. Revisa los datos e inténtalo de nuevo.");
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return { run, ocupado };
}
