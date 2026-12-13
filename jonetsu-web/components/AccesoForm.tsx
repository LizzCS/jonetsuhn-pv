"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Campo from "./Campo";
import { guardarSesion, useMontado, useSesion } from "@/lib/session";
import {
  aSesion,
  ApiError,
  completarDatos,
  entrarConCodigo,
  login,
  pedirCodigo,
  type UsuarioApi,
} from "@/lib/api";
import {
  destinoSeguro,
  ERROR_TELEFONO,
  normalizarTelefono,
} from "@/lib/formularios";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";

const boton = `w-full rounded-full bg-ink px-6 py-3 text-base font-medium text-paper transition-colors hover:bg-ink/85 disabled:cursor-wait disabled:opacity-60 ${focus}`;

const enlace = `underline underline-offset-4 hover:text-sun disabled:cursor-wait disabled:opacity-60 ${focus}`;

function mensajeDe(err: unknown) {
  return err instanceof Error && err.message !== "Failed to fetch"
    ? err.message
    : "No pudimos conectar con el servidor. Intenta de nuevo.";
}

function texto(f: FormData, campo: string) {
  return String(f.get(campo) ?? "").trim();
}

// correo → código → (solo si el correo es nuevo) datos.
// "password" es la otra forma de entrar, para quien creó una contraseña.
type Paso = "correo" | "codigo" | "datos" | "password";

const TITULOS: Record<Paso, string> = {
  correo: "Entra con tu correo",
  codigo: "Revisa tu correo",
  datos: "¡Bienvenido a Jonetsu!",
  password: "Entra con tu contraseña",
};

// Una sola forma de entrar para todos: el correo y un código. No hace falta
// crear cuenta aparte: si el correo es nuevo, se piden sus datos una vez.
export default function AccesoForm() {
  const router = useRouter();
  const sesion = useSesion();
  const montado = useMontado();
  const params = useSearchParams();
  // ?modo=login abre directo la entrada con contraseña (p. ej. el admin)
  const [paso, setPaso] = useState<Paso>(
    params.get("modo") === "login" ? "password" : "correo",
  );
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  // Página de la que viene (ej. el pedido que estaba armando)
  const siguiente = destinoSeguro(params.get("siguiente"));

  // Quien ya entró no necesita pasar por aquí
  useEffect(() => {
    if (montado && sesion)
      router.replace(
        siguiente ?? (sesion.rol === "admin" ? "/admin/servicios" : "/perfil"),
      );
  }, [montado, sesion, router, siguiente]);

  function ir(p: Paso) {
    setPaso(p);
    setError("");
    setAviso("");
  }

  function listo(usuario: UsuarioApi) {
    guardarSesion(aSesion(usuario));
    router.push(
      siguiente ?? (usuario.rol === "admin" ? "/admin/servicios" : "/perfil"),
    );
  }

  async function enviarCodigo(correo: string) {
    setEnviando(true);
    setError("");
    try {
      const r = await pedirCodigo(correo);
      setAviso(`El código vence en ${r.minutos} minutos.`);
      setEmail(correo);
      setPaso("codigo");
    } catch (err) {
      // Ya se mandó uno hace menos de un minuto: ese mismo sirve
      if (
        err instanceof ApiError &&
        err.status === 429 &&
        /segundos/.test(err.message)
      ) {
        setEmail(correo);
        setPaso("codigo");
        setAviso("Usa el código que te mandamos hace un momento.");
      } else {
        setError(mensajeDe(err));
      }
    } finally {
      setEnviando(false);
    }
  }

  async function verificar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const codigo = texto(new FormData(e.currentTarget), "codigo");
    setEnviando(true);
    setError("");
    try {
      const r = await entrarConCodigo(email, codigo);
      if (r.nuevo) {
        ir("datos");
        setEnviando(false);
      } else {
        listo(r.user);
      }
    } catch (err) {
      setError(mensajeDe(err));
      setEnviando(false);
    }
  }

  async function guardarDatos(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const telefono = normalizarTelefono(texto(f, "telefono"));
    if (!telefono) {
      setError(ERROR_TELEFONO);
      return;
    }
    setEnviando(true);
    setError("");
    try {
      listo(
        await completarDatos({
          nombre: texto(f, "nombre"),
          apellido: texto(f, "apellido"),
          telefono,
        }),
      );
    } catch (err) {
      setError(mensajeDe(err));
      setEnviando(false);
    }
  }

  async function entrarConPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setError("");
    try {
      listo(await login(texto(f, "email"), String(f.get("password") ?? "")));
    } catch (err) {
      setError(mensajeDe(err));
      setEnviando(false);
    }
  }

  const alerta = error && (
    <p role="alert" className="text-base text-sun">
      {error}
    </p>
  );

  return (
    <section className="mx-auto max-w-md px-6 py-16 sm:py-24">
      <h1 className="font-display text-[clamp(2rem,6vw,3rem)] font-normal">
        {TITULOS[paso]}
      </h1>

      {paso === "correo" && (
        <>
          <p className="mt-4 text-lg leading-relaxed text-ink/70">
            {siguiente
              ? "Para confirmar tu pedido, escribe tu correo. Te mandamos un código y regresas a donde ibas."
              : "Te mandamos un código para entrar. Si es tu primera vez, así creas tu cuenta: sin contraseñas."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void enviarCodigo(
                texto(new FormData(e.currentTarget), "email").toLowerCase(),
              );
            }}
            className="mt-10 grid gap-5"
          >
            <Campo
              label="Correo"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              required
              defaultValue={email}
            />
            {alerta}
            <button
              type="submit"
              disabled={enviando}
              className={`${boton} mt-2`}
            >
              {enviando ? "Enviando código…" : "Enviarme un código"}
            </button>
            <p className="text-center text-base text-ink/70">
              ¿Tienes contraseña?{" "}
              <button
                type="button"
                onClick={() => ir("password")}
                className={enlace}
              >
                Entra con ella
              </button>
            </p>
          </form>
        </>
      )}

      {paso === "codigo" && (
        <form onSubmit={verificar} className="mt-6 grid gap-5">
          <p className="text-lg leading-relaxed text-ink/70">
            Te mandamos un código de 6 dígitos a{" "}
            <strong className="font-medium text-ink [overflow-wrap:anywhere]">
              {email}
            </strong>
            . {aviso}
          </p>
          <Campo
            label="Código"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{3}[\s-]?\d{3}"
            maxLength={7}
            placeholder="123456"
            autoFocus
            required
          />
          {alerta}
          <button type="submit" disabled={enviando} className={`${boton} mt-2`}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
          <p className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-base text-ink/70">
            <button
              type="button"
              onClick={() => void enviarCodigo(email)}
              disabled={enviando}
              className={enlace}
            >
              Reenviar código
            </button>
            <button
              type="button"
              onClick={() => ir("correo")}
              disabled={enviando}
              className={enlace}
            >
              Cambiar correo
            </button>
          </p>
          <p className="text-center text-sm text-ink/50">
            ¿No llega? Revisa la carpeta de spam o promociones.
          </p>
        </form>
      )}

      {paso === "datos" && (
        <form onSubmit={guardarDatos} className="mt-6 grid gap-5">
          <p className="text-lg leading-relaxed text-ink/70">
            Es tu primera vez con{" "}
            <strong className="font-medium text-ink [overflow-wrap:anywhere]">
              {email}
            </strong>
            . Dinos tu nombre y un teléfono para avisarte de tu pedido. Solo se
            pide esta vez.
          </p>
          <Campo
            label="Nombre"
            name="nombre"
            autoComplete="given-name"
            maxLength={100}
            autoFocus
            required
          />
          <Campo
            label="Apellido"
            name="apellido"
            autoComplete="family-name"
            maxLength={100}
            required
          />
          <Campo
            label="Número telefónico"
            name="telefono"
            type="tel"
            autoComplete="tel"
            maxLength={20}
            required
            placeholder="9468-0759"
          />
          {alerta}
          <button type="submit" disabled={enviando} className={`${boton} mt-2`}>
            {enviando ? "Guardando…" : "Listo, continuar"}
          </button>
        </form>
      )}

      {paso === "password" && (
        <form onSubmit={entrarConPassword} className="mt-10 grid gap-5">
          <Campo
            label="Correo"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            defaultValue={email}
          />
          <Campo
            label="Contraseña"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {alerta}
          <button type="submit" disabled={enviando} className={`${boton} mt-2`}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
          <p className="text-center text-base text-ink/70">
            ¿No tienes o no recuerdas tu contraseña?{" "}
            <button
              type="button"
              onClick={() => ir("correo")}
              className={enlace}
            >
              Entra con un código
            </button>
          </p>
        </form>
      )}
    </section>
  );
}
