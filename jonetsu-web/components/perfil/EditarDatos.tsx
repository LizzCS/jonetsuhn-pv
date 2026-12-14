"use client";

import { useRef, useState } from "react";
import Campo from "../Campo";
import { focus } from "./pedido-ui";
import { actualizarMisDatos, aSesion, getUsuario } from "@/lib/api";
import { guardarSesion, type Sesion } from "@/lib/session";
import { ERROR_TELEFONO, normalizarTelefono } from "@/lib/formularios";

const boton = `rounded-full bg-ink px-6 py-3 text-base font-medium text-paper transition-colors hover:bg-ink/85 disabled:cursor-wait disabled:opacity-60 ${focus}`;

function texto(f: FormData, campo: string) {
  return String(f.get(campo) ?? "").trim();
}

// Nombre, apellido y teléfono de la cuenta, y una contraseña opcional
// (se puede entrar siempre con el correo y un código).
export default function EditarDatos({ sesion }: { sesion: Sesion }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // null = aún no se sabe (se pregunta al abrir)
  const [conPassword, setConPassword] = useState<boolean | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  function abrir() {
    setError("");
    setListo(false);
    dialogo.current?.showModal();
    getUsuario(sesion.id)
      .then((u) => setConPassword(Boolean(u.con_password)))
      .catch(() => setConPassword(null));
  }

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const telefono = normalizarTelefono(texto(f, "telefono"));
    if (!telefono) {
      setError(ERROR_TELEFONO);
      return;
    }
    const password = String(f.get("password") ?? "");
    const actual = String(f.get("password_actual") ?? "");
    if (password && password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    // Se escribe dos veces para no quedarse con una contraseña mal escrita
    if (password !== String(f.get("password_repetir") ?? "")) {
      setError(
        "Las contraseñas no coinciden. Escríbela igual en los dos campos.",
      );
      return;
    }
    if (password && conPassword && !actual) {
      setError("Escribe tu contraseña actual para cambiarla.");
      return;
    }

    setEnviando(true);
    setError("");
    try {
      const usuario = await actualizarMisDatos(sesion.id, {
        nombre: texto(f, "nombre"),
        apellido: texto(f, "apellido"),
        telefono,
        ...(password && { password }),
        ...(password && actual && { password_actual: actual }),
      });
      guardarSesion(aSesion(usuario), { avisarOtras: false });
      if (password) setConPassword(true);
      setListo(true);
      form
        .querySelectorAll<HTMLInputElement>('input[type="password"]')
        .forEach((i) => (i.value = ""));
    } catch (err) {
      setError(
        err instanceof Error && err.message !== "Failed to fetch"
          ? err.message
          : "No pudimos guardar. Intenta de nuevo.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className={`rounded-full border border-ink/30 px-5 py-2.5 text-base font-medium transition-colors hover:border-ink ${focus}`}
      >
        Editar mis datos
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby="datos-titulo"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[min(92vw,30rem)] rounded-2xl bg-paper p-0 text-ink backdrop:bg-ink/70"
      >
        {/* key: al guardar, el formulario se vuelve a llenar con los datos nuevos */}
        <form
          key={`${sesion.nombre}|${sesion.apellido}|${sesion.telefono}`}
          onSubmit={guardar}
          className="grid gap-5 p-7"
        >
          <h2 id="datos-titulo" className="font-display text-2xl">
            Mis datos
          </h2>
          <p className="-mt-3 text-base text-ink/60 [overflow-wrap:anywhere]">
            {sesion.email}
          </p>
          <Campo
            label="Nombre"
            name="nombre"
            autoComplete="given-name"
            maxLength={100}
            required
            defaultValue={sesion.nombre}
          />
          <Campo
            label="Apellido"
            name="apellido"
            autoComplete="family-name"
            maxLength={100}
            required
            defaultValue={sesion.apellido}
          />
          <Campo
            label="Número telefónico"
            name="telefono"
            type="tel"
            autoComplete="tel"
            maxLength={20}
            required
            defaultValue={sesion.telefono.replace(
              /^\+504(\d{4})(\d{4})$/,
              "$1-$2",
            )}
          />

          <fieldset className="grid gap-4 rounded-xl bg-mist/10 p-4">
            <legend className="sr-only">Contraseña</legend>
            <p className="text-sm text-ink/70">
              {conPassword
                ? "Para cambiar tu contraseña escribe la actual y la nueva. Déjalas vacías si no quieres cambiarla."
                : "Opcional: crea una contraseña si prefieres entrar con ella. Siempre puedes entrar con un código a tu correo."}
            </p>
            {conPassword && (
              <Campo
                label="Contraseña actual"
                name="password_actual"
                type="password"
                autoComplete="current-password"
              />
            )}
            <Campo
              label={conPassword ? "Contraseña nueva" : "Crear contraseña"}
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
            />
            <Campo
              label={
                conPassword
                  ? "Repite la contraseña nueva"
                  : "Repite la contraseña"
              }
              name="password_repetir"
              type="password"
              autoComplete="new-password"
              maxLength={128}
            />
          </fieldset>

          {error && (
            <p role="alert" className="text-base text-sun">
              {error}
            </p>
          )}
          {listo && !error && (
            <p role="status" className="text-base text-ink/70">
              ✓ Guardado.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogo.current?.close()}
              className={`px-3 py-2 text-base text-ink/60 hover:text-ink ${focus}`}
            >
              Cerrar
            </button>
            <button type="submit" disabled={enviando} className={boton}>
              {enviando ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
