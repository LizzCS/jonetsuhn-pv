"use client";

import Link from "next/link";
import { useState } from "react";
import ImageSlot from "./ImageSlot";
import Reveal from "./Reveal";
import FechaCalendario from "./FechaCalendario";
import LetrasMascara from "./efectos/LetrasMascara";
import EnVivo from "./EnVivo";
import { useSondeo } from "@/lib/useSondeo";
import {
  aHorarioResumen,
  esBebida,
  getEvento,
  imagenProducto,
  soloFecha,
  type EventoApi,
} from "@/lib/api";
import { formatFecha, partesFecha, quedanPocos } from "@/lib/data";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";

const h2 = "font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal";

const dinero = (n: number) => `L ${n.toFixed(2)}`;

export default function Horarios({ evento: inicial }: { evento: EventoApi }) {
  // Los cupos se revisan solos: si alguien más reserva, se ve aquí al momento
  const [evento, setEvento] = useState(inicial);
  useSondeo(async () => setEvento(await getEvento(inicial.id_evento)), 10_000, {
    alMostrar: true, // al regresar de elegir platos, los cupos ya vienen al día
  });

  const horarios = evento.horarios.map((h) => ({
    ...aHorarioResumen(h),
    productos: h.productos,
  }));
  const reservables = horarios.filter((h) => h.abierto && h.disponibles > 0);

  // Viene elegido el primer horario con cupo (si solo hay uno, ya está listo)
  const [horarioId, setHorarioId] = useState(reservables[0]?.id ?? "");
  // Sin elección todavía (p. ej. no había cupos y se abrieron): el primero libre
  const horario =
    reservables.find((h) => h.id === horarioId) ?? (horarioId ? undefined : reservables[0]);

  const iso = soloFecha(evento.fecha);
  const fecha = partesFecha(iso);
  const fechaLarga = `${fecha.semana} ${formatFecha(iso)}`;
  const destino = horario
    ? `/pedido?servicio=${evento.id_evento}&horario=${horario.id}`
    : null;

  // Platos primero; las bebidas al final
  const productos = horario
    ? [...horario.productos].sort(
        (a, b) => Number(esBebida(a.categoria)) - Number(esBebida(b.categoria)),
      )
    : [];

  return (
    <>
      {/* 1. Portada del servicio (fondo liso: la foto pierde calidad al estirarla) */}
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-12 sm:pt-10 sm:pb-16">
          <Link
            href="/servicios"
            className={`inline-flex items-center gap-2 text-base text-paper/75 transition-colors hover:text-paper ${focus}`}
          >
            <span aria-hidden="true">←</span> Servicios
          </Link>

          <div className="mt-14 flex items-end gap-5 sm:mt-20">
            <FechaCalendario mes={fecha.mes} dia={fecha.dia} className="aparecer shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(2.25rem,7vw,4rem)] leading-none font-normal">
                <LetrasMascara texto={evento.nombre} retraso={100} paso={40} />
              </h1>
              <p className="aparecer mt-3 text-lg font-medium first-letter:uppercase" style={{ animationDelay: "400ms" }}>
                {fechaLarga}
              </p>
            </div>
          </div>
          {evento.descripcion && (
            <p
              className="aparecer mt-5 flex max-w-xl items-start gap-2 text-lg leading-relaxed text-paper/85"
              style={{ animationDelay: "550ms" }}
            >
              <Pin className="mt-1.5 shrink-0 text-sun" />
              <span>{evento.descripcion}</span>
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-12 px-6 py-14 sm:py-20 lg:grid-cols-[1fr_20rem]">
        {/* 2. Horarios como boletos */}
        <section aria-labelledby="horarios-titulo" className="lg:col-start-1">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="horarios-titulo" className={h2}>
              Elige tu horario
            </h2>
            {horarios.length > 0 && <EnVivo />}
          </div>

          {horarios.length === 0 ? (
            <p className="mt-6 text-lg text-ink/70">
              Aún no hay horarios para este servicio. Vuelve pronto.
            </p>
          ) : (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {horarios.map((h) => {
                const lleno = !h.abierto || h.disponibles <= 0;
                const activo = h.id === horarioId;
                const pocos = !lleno && quedanPocos(h.disponibles, h.total);
                const pct = h.total > 0 ? Math.round((h.disponibles / h.total) * 100) : 0;
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      disabled={lleno}
                      aria-pressed={activo}
                      onClick={() => setHorarioId(h.id)}
                      className={`group relative w-full rounded-2xl border p-5 text-left transition-all duration-200 ${focus} ${
                        lleno
                          ? "cursor-not-allowed border-dashed border-ink/15 text-ink/40"
                          : activo
                            ? "border-sun bg-sun/5 shadow-[0_0_0_3px_rgb(240_49_31/0.15)]"
                            : "border-ink/15 hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-md"
                      }`}
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className={`font-display text-3xl ${lleno ? "line-through" : ""}`}>
                          {h.hora}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`grid size-7 shrink-0 place-items-center rounded-full border transition-colors ${
                            activo ? "border-sun bg-sun text-paper" : "border-ink/20 text-transparent"
                          }`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m5 12 5 5 9-10" />
                          </svg>
                        </span>
                      </span>

                      <span className="mt-4 block border-t border-dashed border-ink/15 pt-4">
                        <span className="flex items-center justify-between gap-3 text-sm">
                          <span className={lleno ? "" : "text-ink/70"}>
                            {lleno
                              ? h.abierto ? "Agotado" : "Cerrado"
                              : `Quedan ${h.disponibles} de ${h.total} platos`}
                          </span>
                          {pocos && (
                            <span className="rounded-full bg-sun px-2 py-0.5 text-xs font-medium text-paper">
                              Últimos cupos
                            </span>
                          )}
                        </span>
                        {!lleno && (
                          <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ink/10">
                            <span
                              className={`block h-full rounded-full ${pocos ? "bg-sun" : "bg-ink"}`}
                              style={{ width: `${Math.max(pct, 4)}%` }}
                            />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 3. Resumen: fijo a la derecha en computadora, después de los horarios en el celular */}
        <aside
          aria-label="Tu reserva"
          className="self-start lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <div className="rounded-2xl border border-ink/15 p-6">
            <p className="text-sm tracking-[0.2em] text-ink/50 uppercase">Tu reserva</p>
            <p className="mt-3 font-display text-2xl">{evento.nombre}</p>
            <p className="mt-1 text-base text-ink/70 first-letter:uppercase">{fechaLarga}</p>
            <p className="mt-4 flex items-baseline justify-between gap-3 border-t border-ink/10 pt-4">
              <span className="text-base text-ink/60">Horario</span>
              <span className={horario ? "font-display text-2xl" : "text-base text-ink/50"}>
                {horario ? horario.hora : "Sin elegir"}
              </span>
            </p>

            {destino ? (
              <Link
                href={destino}
                className={`group mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-base font-medium text-paper transition-colors hover:bg-sun ${focus}`}
              >
                Elegir platos
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
            ) : (
              <p className="mt-6 grid h-12 place-items-center rounded-full bg-ink/5 text-base text-ink/50">
                {reservables.length === 0 && horarios.length > 0 ? "Sin cupos disponibles" : "Elige un horario"}
              </p>
            )}
            <p className="mt-3 text-center text-sm text-ink/50">
              Los platos se eligen en el siguiente paso.
            </p>
          </div>
        </aside>

        {/* 4. Vista previa de lo que se sirve */}
        {horario && productos.length > 0 && (
          <section aria-labelledby="platos-titulo" className="lg:col-start-1">
            <h2 id="platos-titulo" className={h2}>
              Lo que se sirve a las {horario.hora}
            </h2>
            <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3">
              {productos.map((p, i) => {
                const agotado = p.disponibles <= 0;
                return (
                  <li key={p.id_producto}>
                    <Reveal delay={(i % 3) * 80}>
                      <div className="overflow-hidden rounded-xl">
                        <ImageSlot
                          src={p.imagen_url ? imagenProducto(p.id_producto) : null}
                          alt={p.nombre}
                          className={`aspect-[4/3] rounded-xl transition-transform duration-500 hover:scale-105 [&_svg]:size-7 ${
                            agotado ? "opacity-50 grayscale" : ""
                          }`}
                        />
                      </div>
                      <h3 className="mt-3 font-display text-lg leading-snug">{p.nombre}</h3>
                      <p className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-sm">
                        <span className="font-medium">{dinero(Number(p.precio))}</span>
                        <span className={agotado ? "text-sun" : "text-ink/55"}>
                          {agotado ? "Agotado" : `quedan ${p.disponibles}`}
                        </span>
                      </p>
                    </Reveal>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function Pin({ className = "" }: { className?: string }) {
  return (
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
      className={className}
    >
      <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}
