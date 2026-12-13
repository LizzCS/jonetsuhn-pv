import { useEffect, useRef } from "react";

// Vuelve a pedir datos cada `ms` mientras la pestaña está a la vista, y al
// instante cuando la persona regresa a ella (otra pestaña, otra app, el
// celular bloqueado). Con la pestaña oculta no pide nada, para no cargar el
// servidor. Si una revisión tarda más que el intervalo, no se encima otra.
// Con `alMostrar`, también revisa en cuanto la pantalla aparece: al entrar y
// al regresar a ella (atrás, o un enlace a una página que Next ya tenía
// guardada con datos viejos).
export function useSondeo(
  revisar: () => Promise<unknown>,
  ms: number,
  { activo = true, alMostrar = false }: { activo?: boolean; alMostrar?: boolean } = {},
) {
  const fn = useRef(revisar);
  useEffect(() => {
    fn.current = revisar;
  }, [revisar]);

  useEffect(() => {
    if (!activo) return;
    let ocupado = false;
    const tick = async () => {
      if (ocupado || document.visibilityState !== "visible") return;
      ocupado = true;
      try {
        await fn.current();
      } catch {
        // sin conexión o el API reiniciando: se intenta en la siguiente vuelta
      } finally {
        ocupado = false;
      }
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") void tick();
    };

    if (alMostrar) void tick();
    const intervalo = setInterval(tick, ms);
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, [ms, activo, alMostrar]);
}
