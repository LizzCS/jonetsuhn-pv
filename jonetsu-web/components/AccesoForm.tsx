"use client";

import { useEffect, useRef, useState } from "react";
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

// Una sola pantalla para entrar: el correo y, si tiene, la contraseña.
// Sin contraseña: correo → código → (solo si el correo es nuevo) datos.
type Paso = "inicio" | "codigo" | "datos";

const TITULOS: Record<Paso, string> = {
  inicio: "Inicia sesión",
  codigo: "Revisa tu correo",
  datos: "¡Bienvenido a Jonetsu!",
};

// No hace falta crear cuenta aparte: si el correo es nuevo, se piden sus
// datos una vez. La contraseña es opcional.
export default function AccesoForm() {
  const router = useRouter();
  const sesion = useSesion();
  const montado = useMontado();
  const params = useSearchParams();
  const [paso, setPaso] = useState<Paso>("inicio");
  const [email, setEmail] = useState("");
  // Solo cambia el texto del botón; al enviar se lee lo que hay en el campo
  const [conPassword, setConPassword] = useState(false);
  const [passwordFallo, setPasswordFallo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const formInicio = useRef<HTMLFormElement>(null);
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
    setPasswordFallo(false);
    setConPassword(false);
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
      setEmail(correo);
      ir("codigo");
      setAviso(`El código vence en ${r.minutos} minutos.`);
    } catch (err) {
      // Ya se mandó uno hace menos de un minuto: ese mismo sirve
      if (
        err instanceof ApiError &&
        err.status === 429 &&
        /segundos/.test(err.message)
      ) {
        setEmail(correo);
        ir("codigo");
        setAviso("Usa el código que te mandamos hace un momento.");
      } else {
        setError(mensajeDe(err));
      }
    } finally {
      setEnviando(false);
    }
  }

  async function entrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const correo = texto(f, "email").toLowerCase();
    const password = String(f.get("password") ?? "");
    if (!password) {
      void enviarCodigo(correo);
      return;
    }
    setEmail(correo);
    setEnviando(true);
    setError("");
    try {
      listo(await login(correo, password));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError(
          "No pudimos entrar con esa contraseña. Si es tu primera vez o nunca creaste una, déjala vacía y te mandamos un código.",
        );
        setPasswordFallo(true);
      } else {
        setError(mensajeDe(err));
      }
      setEnviando(false);
    }
  }

  // Desde el aviso de contraseña incorrecta: entrar con un código mejor
  function codigoEnVez() {
    const campo = formInicio.current?.elements.namedItem("email");
    if (!(campo instanceof HTMLInputElement) || !campo.reportValidity()) return;
    void enviarCodigo(campo.value.trim().toLowerCase());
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

      {paso === "inicio" && (
        <>
          <p className="mt-4 text-lg leading-relaxed text-ink/70">
            {siguiente
              ? "Para confirmar tu pedido, entra con tu correo. Si no tienes contraseña, te mandamos un código y regresas a donde ibas."
              : "Con tu correo. Si no tienes contraseña, te mandamos un código."}
          </p>
          <form ref={formInicio} onSubmit={entrar} className="mt-10 grid gap-5">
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
            <div className="grid gap-1.5">
              <Campo
                label="Contraseña (si tienes una)"
                name="password"
                type="password"
                autoComplete="current-password"
                aria-describedby="ayuda-password"
                onChange={(e) => setConPassword(e.currentTarget.value !== "")}
              />
              <p id="ayuda-password" className="text-sm text-ink/60">
                Si no tienes, déjala vacía y te mandamos un código.
              </p>
            </div>
            {alerta}
            {passwordFallo && (
              <button
                type="button"
                onClick={codigoEnVez}
                disabled={enviando}
                className={`${enlace} justify-self-start text-base`}
              >
                Mándame un código
              </button>
            )}
            <button
              type="submit"
              disabled={enviando}
              className={`${boton} mt-2`}
            >
              {enviando
                ? conPassword
                  ? "Entrando…"
                  : "Enviando código…"
                : conPassword
                  ? "Entrar"
                  : "Enviarme un código"}
            </button>
            <p className="rounded-xl border border-sun/30 bg-sun/10 px-4 py-3 text-center text-base text-ink/80">
              <strong className="font-medium text-sun">¿Primera vez?</strong>{" "}
              Escribe tu correo y listo, creamos tu cuenta.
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
          <p className="rounded-xl border border-sun/30 bg-sun/10 px-4 py-3 text-base text-ink/80">
            <strong className="font-medium text-sun">¿No te llega?</strong> A
            veces cae en <strong className="font-medium">spam</strong> o en{" "}
            <strong className="font-medium">promociones</strong>. Revisa ahí
            antes de pedir otro.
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
              onClick={() => ir("inicio")}
              disabled={enviando}
              className={enlace}
            >
              Cambiar correo
            </button>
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
    </section>
  );
}
