import { useCallback, useEffect, useState } from "react";

/** Sesión de recepción o administrador: vive solo en la pestaña y el servidor la valida en cada acción. */
export function useSesion(clave: string) {
  const [token, setToken] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    setToken(window.sessionStorage.getItem(clave));
    setListo(true);
  }, [clave]);
  const guardar = useCallback(
    (t: string | null) => {
      if (t) window.sessionStorage.setItem(clave, t);
      else window.sessionStorage.removeItem(clave);
      setToken(t);
    },
    [clave],
  );
  return { token, guardar, listo };
}
