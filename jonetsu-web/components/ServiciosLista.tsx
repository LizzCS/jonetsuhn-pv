"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ImageSlot from "./ImageSlot";
import Reveal from "./Reveal";
import { formatFecha, type Servicio } from "@/lib/data";
import { verificarSesion } from "@/lib/api";
import { conSiguiente } from "@/lib/formularios";
import { cerrarSesion, useSesion } from "@/lib/session";
import { INSTAGRAM, WHATSAPP } from "@/lib/contenido";

type Estado = "abierto" | "ultimos" | "agotado" | "pronto";

const ETIQUETA: Record<Estado, string> = {
  abierto: "Cupos disponibles",
  ultimos: "Últimos cupos",
  agotado: "Agotado",
  pronto: "Horarios por anunciar",
};

const ESTILO: Record<Estado, string> = {
  abierto: "bg-paper text-ink",
  ultimos: "bg-sun text-paper",
  agotado: "bg-ink text-paper",
  pronto: "bg-paper text-ink",
};

// Estado del servicio según los platos que quedan en sus horarios abiertos
function estadoDe(s: Servicio): Estado {
  const horarios = s.horarios ?? [];
  if (horarios.length === 0) return "pronto";
  const abiertos = horarios.filter((h) => h.abierto && h.disponibles > 0);
  if (abiertos.length === 0) return "agotado";
  const quedan = abiertos.reduce((n, h) => n + h.disponibles, 0);
  const total = abiertos.reduce((n, h) => n + h.total, 0);
  return quedan <= Math.max(3, total * 0.2) ? "ultimos" : "abierto";
}

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";

export default function ServiciosLista({
  servicios,
}: {
  servicios: Servicio[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const sesion = useSesion();
  // Puede reservar quien tiene cuenta con sesión o siguió como invitado.
  // Los demás van a /login y vuelven a este servicio al terminar
  // (si ya tenían sesión, /login los regresa solo).
  const puedeReservar = isLoggedIn || sesion?.tipo === "invitado";

  useEffect(() => {
    verificarSesion()
      .then((ok) => {
        setIsLoggedIn(ok);
        // La pestaña recordaba una cuenta pero su sesión ya venció: se olvida,
        // para que /login no la mande de vuelta aquí sin pedir la contraseña
        if (!ok && sesion?.tipo === "cliente") cerrarSesion();
      })
      .catch(() => setIsLoggedIn(false));
  }, [sesion?.tipo]);

  const filtrando = Boolean(desde || hasta);

  const visibles = useMemo(
    () =>
      [...servicios]
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .filter(
          (s) => (!desde || s.fecha >= desde) && (!hasta || s.fecha <= hasta),
        ),
    [servicios, desde, hasta],
  );

  const rango =
    visibles.length === 0
      ? null
      : visibles.length === 1
        ? formatFecha(visibles[0].fecha)
        : `${formatFecha(visibles[0].fecha)} – ${formatFecha(visibles[visibles.length - 1].fecha)}`;

  return (
    <section
      aria-labelledby="servicios-titulo"
      className="mx-auto max-w-6xl px-6 py-20"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="servicios-titulo"
            className="font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal"
          >
            Servicios
          </h2>
          {rango && <p className="mt-2 text-lg text-ink/70">{rango}</p>}
        </div>

        <button
          type="button"
          aria-expanded={abierto}
          aria-controls="filtro-fechas"
          onClick={() => setAbierto((a) => !a)}
          className={`inline-flex items-center gap-2 rounded-full border border-ink px-5 py-2.5 text-base font-medium transition-colors hover:bg-ink hover:text-paper ${focus}`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Filtro
        </button>
      </div>

      {abierto && (
        <div
          id="filtro-fechas"
          className="mt-6 flex flex-wrap items-end gap-4 rounded-2xl bg-mist/10 p-5"
        >
          <label className="grid gap-1.5 text-sm">
            Desde
            <input
              type="date"
              value={desde}
              max={hasta || undefined}
              onChange={(e) => setDesde(e.target.value)}
              className="rounded-lg border border-ink/20 bg-paper px-3 py-2 text-base"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Hasta
            <input
              type="date"
              value={hasta}
              min={desde || undefined}
              onChange={(e) => setHasta(e.target.value)}
              className="rounded-lg border border-ink/20 bg-paper px-3 py-2 text-base"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setDesde("");
              setHasta("");
            }}
            className={`px-3 py-2 text-base underline underline-offset-4 hover:text-sun ${focus}`}
          >
            Limpiar
          </button>
        </div>
      )}

      {visibles.length === 0 ? (
        filtrando ? (
          <p className="mt-16 text-center text-lg text-ink/70">
            No hay servicios en esas fechas. Cambia el rango o limpia el filtro.
          </p>
        ) : (
          <div className="mx-auto mt-16 max-w-xl rounded-2xl bg-mist/10 px-6 py-12 text-center">
            <span aria-hidden="true" className="mx-auto block size-4 rounded-full bg-sun" />
            <p className="mt-6 font-display text-2xl">Pronto anunciaremos el próximo pop-up</p>
            <p className="mt-3 text-lg leading-relaxed text-ink/70">
              Síguenos para enterarte primero y reservar antes de que se acaben los cupos.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a href={WHATSAPP.url} target="_blank" rel="noopener noreferrer" className={`rounded-full bg-ink px-6 py-3 font-medium text-paper transition-colors hover:bg-sun ${focus}`}>
                WhatsApp <span aria-hidden="true">↗</span>
              </a>
              <a href={INSTAGRAM.url} target="_blank" rel="noopener noreferrer" className={`rounded-full px-6 py-3 font-medium ring-1 ring-ink/30 transition-colors hover:bg-ink hover:text-paper ${focus}`}>
                {INSTAGRAM.usuario} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        )
      ) : (
        <ul className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2">
          {visibles.map((s, i) => {
            const estado = estadoDe(s);
            const horarios = s.horarios ?? [];
            const destino = `/horario/${s.id}`;
            const accion = estado === "agotado" || estado === "pronto" ? "Ver servicio" : "Reservar";
            return (
              <li key={s.id}>
                <Reveal delay={(i % 2) * 120}>
                  <Link
                    href={puedeReservar ? destino : conSiguiente("/login", destino)}
                    className={`group block rounded-2xl ${focus}`}
                  >
                    <div className="relative overflow-hidden rounded-2xl">
                      <ImageSlot
                        src={s.imagenUrl}
                        alt={s.nombre}
                        className="aspect-[4/3] transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
                      />
                      <span className={`absolute top-4 left-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium shadow-sm ${ESTILO[estado]}`}>
                        {estado === "ultimos" && (
                          <span aria-hidden="true" className="relative flex size-2">
                            <span className="absolute inline-flex size-full rounded-full bg-paper opacity-75 motion-safe:animate-ping" />
                            <span className="relative inline-flex size-2 rounded-full bg-paper" />
                          </span>
                        )}
                        {ETIQUETA[estado]}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-xl font-normal underline-offset-4 decoration-sun decoration-2 group-hover:underline">
                      {s.nombre}
                    </h3>
                    <p className="mt-1 text-base text-ink/60">
                      {formatFecha(s.fecha)}
                    </p>

                    {horarios.length > 0 && (
                      <ul aria-label="Horarios" className="mt-4 flex flex-wrap gap-2">
                        {horarios.map((h) => {
                          const lleno = !h.abierto || h.disponibles === 0;
                          return (
                            <li
                              key={h.id}
                              className={`rounded-full px-3 py-1.5 text-sm ${
                                lleno ? "bg-ink/5 text-ink/45" : "bg-mist/15 text-ink"
                              }`}
                            >
                              <span className={lleno ? "line-through" : "font-medium"}>{h.hora}</span>
                              <span className="text-ink/60">
                                {" · "}
                                {lleno
                                  ? h.abierto ? "agotado" : "cerrado"
                                  : `${h.disponibles} ${h.disponibles === 1 ? "plato" : "platos"}`}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {s.descripcion && (
                      <p className="mt-4 max-w-md text-base leading-relaxed text-ink/70">
                        {s.descripcion}
                      </p>
                    )}

                    {/* Botón con texto que "rueda" al pasar el mouse */}
                    <span
                      className={`mt-6 inline-flex h-11 items-center overflow-hidden rounded-full px-6 text-base font-medium transition-colors ${
                        accion === "Reservar"
                          ? "bg-ink text-paper group-hover:bg-sun"
                          : "ring-1 ring-ink/30 group-hover:bg-ink group-hover:text-paper"
                      }`}
                    >
                      <span className="relative block overflow-hidden">
                        <span className="block transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-full">
                          {accion} <span aria-hidden="true">→</span>
                        </span>
                        <span aria-hidden="true" className="absolute inset-0 block translate-y-full transition-transform duration-500 ease-out motion-safe:group-hover:translate-y-0">
                          {accion} →
                        </span>
                      </span>
                    </span>
                    {!puedeReservar && accion === "Reservar" && (
                      <p className="mt-2 text-sm text-ink/55">
                        Te pediremos iniciar sesión o tus datos como invitado.
                      </p>
                    )}
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
