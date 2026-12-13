"use client";

import { useEffect } from "react";
import { api, ApiError, aSesion, type UsuarioApi } from "@/lib/api";
import {
  alCambiarEnOtraPestana,
  cerrarSesion,
  guardarSesion,
  sesionActual,
} from "@/lib/session";

type Perfil = { sub: string; role: string };

// Al volver a la pestaña no se revisa más de una vez cada tanto
const ESPERA_MS = 15_000;

// Mantiene los datos de la pestaña iguales a la cookie del API, que es la
// misma para todas las pestañas. Sin esto, si en otra pestaña se entra con
// otra cuenta, esta seguiría mostrando la anterior (p. ej. el admin) mientras
// el API ya atiende a la nueva: los pedidos quedarían a nombre de otra
// cuenta y el panel de admin respondería "No tienes permiso".
export function useSincronizarSesion() {
  useEffect(() => {
    let enCurso = false;
    let ultima = 0;
    let activo = true;

    async function revisar() {
      if (enCurso) return;
      enCurso = true;
      ultima = Date.now();
      try {
        const actual = sesionActual();
        let perfil: Perfil;
        try {
          perfil = await api<Perfil>("/auth/profile");
        } catch (e) {
          // Ya no hay cuenta en la cookie: se quita la de esta pestaña.
          // Un invitado no depende de la cookie, se queda como está.
          if (
            activo &&
            e instanceof ApiError &&
            e.status === 401 &&
            actual?.tipo === "cliente"
          ) {
            cerrarSesion({ avisarOtras: false });
          }
          return;
        }
        if (
          actual?.tipo === "cliente" &&
          actual.id === perfil.sub &&
          actual.rol === perfil.role
        ) {
          return; // coincide
        }
        const usuario = await api<UsuarioApi>(`/users/${perfil.sub}`);
        if (activo) guardarSesion(aSesion(usuario), { avisarOtras: false });
      } catch {
        // sin conexión: se vuelve a intentar al regresar a la pestaña
      } finally {
        enCurso = false;
      }
    }

    // Solo si la pestaña muestra una sesión (así un visitante sin cuenta
    // no hace peticiones de más)
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      if (!sesionActual() || Date.now() - ultima < ESPERA_MS) return;
      void revisar();
    };

    if (sesionActual()) void revisar();
    const dejarDeOir = alCambiarEnOtraPestana(() => void revisar());
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      activo = false;
      dejarDeOir();
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, []);
}
