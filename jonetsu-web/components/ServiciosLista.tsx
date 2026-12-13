"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import ImageSlot from "./ImageSlot";
import Reveal from "./Reveal";
import { formatFecha, type Servicio } from "@/lib/data";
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

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// "2026-12-17" -> { dia: "17", mes: "dic", semana: "jueves" } (sin zona horaria)
function partesFecha(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return {
    dia: String(d),
    mes: MESES_CORTOS[m - 1],
    semana: DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()],
  };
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
            Próximos servicios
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
            const fecha = partesFecha(s.fecha);
            return (
              <li key={s.id}>
                <Reveal delay={(i % 2) * 120}>
                  <article>
                    <Link
                      href={destino}
                      aria-label={`${s.nombre}, ${formatFecha(s.fecha)}`}
                      className={`group/foto relative block overflow-hidden rounded-2xl ${focus}`}
                    >
                      <ImageSlot
                        src={s.imagenUrl}
                        alt={s.nombre}
                        className="aspect-[4/3] transition-[transform,filter] duration-700 ease-out motion-safe:group-hover/foto:scale-105 group-hover/foto:brightness-90"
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
                      {/* Fecha como hoja de calendario */}
                      <span
                        aria-hidden="true"
                        className="absolute top-4 right-4 grid w-16 overflow-hidden rounded-xl bg-paper text-center shadow-md"
                      >
                        <span className="bg-sun py-0.5 text-xs font-medium tracking-wider text-paper uppercase">
                          {fecha.mes}
                        </span>
                        <span className="py-1 font-display text-3xl leading-tight">{fecha.dia}</span>
                      </span>
                    </Link>

                    <h3 className="mt-5 font-display text-2xl font-normal">
                      <Link
                        href={destino}
                        tabIndex={-1}
                        className="decoration-sun decoration-2 underline-offset-4 hover:underline"
                      >
                        {s.nombre}
                      </Link>
                    </h3>
                    <p className="mt-1 text-lg font-medium text-ink first-letter:uppercase">
                      {fecha.semana} {formatFecha(s.fecha)}
                    </p>
                    {s.descripcion && (
                      <p className="mt-2 flex max-w-md items-start gap-2 text-base leading-relaxed text-ink/70">
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="mt-1 shrink-0 text-sun"
                        >
                          <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" />
                          <circle cx="12" cy="10" r="2.5" />
                        </svg>
                        <span>{s.descripcion}</span>
                      </p>
                    )}

                    {horarios.length > 0 && (
                      <ul aria-label="Horarios" className="mt-4 flex flex-wrap gap-2">
                        {horarios.map((h) => {
                          const lleno = !h.abierto || h.disponibles === 0;
                          const detalle = lleno
                            ? h.abierto ? "agotado" : "cerrado"
                            : `${h.disponibles} ${h.disponibles === 1 ? "plato" : "platos"}`;
                          return (
                            <li key={h.id}>
                              {lleno ? (
                                <span className="inline-block rounded-full bg-ink/5 px-3 py-1.5 text-sm text-ink/45">
                                  <span className="line-through">{h.hora}</span> · {detalle}
                                </span>
                              ) : (
                                // Cada hora lleva directo a elegir los platos
                                <Link
                                  href={`/pedido?servicio=${s.id}&horario=${h.id}`}
                                  title={`Reservar a las ${h.hora}`}
                                  className={`inline-block rounded-full bg-mist/15 px-3 py-1.5 text-sm text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-ink hover:text-paper hover:shadow-md ${focus}`}
                                >
                                  <span className="font-medium">{h.hora}</span>
                                  <span className="opacity-70"> · {detalle}</span>
                                </Link>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                </Reveal>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
