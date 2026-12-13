import { useSyncExternalStore } from "react";

// Sesión del navegador guardada en sessionStorage (dura lo que dura la
// pestaña). La autenticación real la lleva la cookie httpOnly access_token
// que pone el API; aquí solo guardamos los datos para mostrar en la UI.

export type Sesion = {
  tipo: "cliente"; // (antes existía "invitado"; ya no: todos entran con su correo)
  id: string; // id_user
  rol?: "cliente" | "admin";
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
};

const KEY = "jonetsu-sesion";
const oyentes = new Set<() => void>();
let cache: { raw: string | null; valor: Sesion | null } = {
  raw: null,
  valor: null,
};

function leer(): Sesion | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw !== cache.raw) {
      const valor = raw ? (JSON.parse(raw) as { tipo?: string } & Sesion) : null;
      // Una sesión de "invitado" guardada antes del cambio ya no sirve
      cache = { raw, valor: valor?.tipo === "cliente" ? valor : null };
    }
  } catch {
    cache = { raw: null, valor: null };
  }
  return cache.valor;
}

function suscribir(cb: () => void) {
  oyentes.add(cb);
  return () => {
    oyentes.delete(cb);
  };
}

function avisar() {
  oyentes.forEach((cb) => cb());
}

// La cookie de sesión del API es una sola para todas las pestañas, pero estos
// datos son de cada pestaña. Si alguien entra o sale de una cuenta en una
// pestaña, se avisa a las demás para que revisen con el API quién es ahora
// (ver useSincronizarSesion), y no sigan mostrando la cuenta anterior.
const CANAL = "jonetsu-sesion";

function avisarOtrasPestanas() {
  try {
    const canal = new BroadcastChannel(CANAL);
    canal.postMessage("cambio");
    canal.close();
  } catch {
    // navegador sin BroadcastChannel: cada pestaña revisa al volver a ella
  }
}

export function alCambiarEnOtraPestana(cb: () => void) {
  let canal: BroadcastChannel;
  try {
    canal = new BroadcastChannel(CANAL);
  } catch {
    return () => {};
  }
  canal.onmessage = cb;
  return () => canal.close();
}

type Opciones = { avisarOtras?: boolean };

export function guardarSesion(
  s: Sesion,
  { avisarOtras = true }: Opciones = {},
) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // sin almacenamiento disponible: la sesión no persiste
  }
  avisar();
  if (avisarOtras) avisarOtrasPestanas();
}

export function cerrarSesion({ avisarOtras = true }: Opciones = {}) {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // nada que borrar
  }
  avisar();
  if (avisarOtras) avisarOtrasPestanas();
}

// Lectura directa (fuera de React)
export function sesionActual() {
  return leer();
}

export function useSesion() {
  return useSyncExternalStore(suscribir, leer, () => null);
}

// false en el servidor y durante la hidratación; true ya en el navegador.
export function useMontado() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
