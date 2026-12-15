// Cliente del proyecto Supabase que entregó el dueño. La clave es pública por diseño;
// las reglas RLS del proyecto remoto siguen decidiendo si cada operación está permitida.
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_EXTERNO_URL = "https://nbjlrxpdclscnnphnktk.supabase.co";
const SUPABASE_EXTERNO_PUBLIC_KEY = "sb_publishable_owvTRWr-As5MtgqcPCqgfQ_lSLj299B";

/** Se crea dentro de la ejecución para no inicializar servicios en el ámbito global del worker. */
export function supabaseExterno() {
  return createClient(SUPABASE_EXTERNO_URL, SUPABASE_EXTERNO_PUBLIC_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
        if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
        if (headers.get("Authorization") === `Bearer ${SUPABASE_EXTERNO_PUBLIC_KEY}`) headers.delete("Authorization");
        headers.set("apikey", SUPABASE_EXTERNO_PUBLIC_KEY);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
