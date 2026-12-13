"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Reveal from "./Reveal";
import ImageSlot from "./ImageSlot";
import { EstadoPedido, esProximo, focus, hoyISO } from "./perfil/pedido-ui";
import { cerrarSesion, useMontado, useSesion } from "@/lib/session";
import { formatFecha } from "@/lib/data";
import { ApiError, getMisTickets, logout } from "@/lib/api";
import { formatHora, totalDe, type TicketResumen } from "@/lib/tickets";

const h2 = "font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal";

// "+50494680759" -> "+504 9468-0759"
const telefonoBonito = (t: string) =>
  t.replace(/^\+504(\d{4})(\d{4})$/, "+504 $1-$2");

type Pestana = "proximos" | "anteriores";

export default function PerfilContenido() {
  const router = useRouter();
  const sesion = useSesion();
  const montado = useMontado();
  const saliendo = useRef(false);
  // null = cargando
  const [tickets, setTickets] = useState<TicketResumen[] | null>(null);
  const [errorTickets, setErrorTickets] = useState("");
  const [pestana, setPestana] = useState<Pestana | null>(null);
  const esCliente = sesion?.tipo === "cliente";

  useEffect(() => {
    if (montado && !sesion && !saliendo.current) router.replace("/login");
  }, [montado, sesion, router]);

  // Historial real del API (la cookie access_token identifica al cliente)
  useEffect(() => {
    if (!esCliente) return;
    let vigente = true;
    getMisTickets()
      .then((t) => vigente && setTickets(t))
      .catch((err) => {
        if (!vigente) return;
        // La cookie venció o no existe: hay que iniciar sesión otra vez
        if (err instanceof ApiError && err.status === 401) {
          cerrarSesion();
          router.replace("/login");
          return;
        }
        setTickets([]);
        setErrorTickets("No pudimos cargar tus pedidos. Intenta de nuevo más tarde.");
      });
    return () => {
      vigente = false;
    };
  }, [esCliente, router]);

  async function salir() {
    saliendo.current = true;
    try {
      await logout();
    } catch {
      // aunque el API no responda, cerramos la sesión local
    }
    router.push("/");
    cerrarSesion();
  }

  if (!sesion) return <div className="min-h-[60vh]" aria-hidden="true" />;

  const hoy = hoyISO();
  const lista = tickets ?? [];
  const proximos = lista
    .filter((t) => esProximo(t, hoy))
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const anteriores = lista.filter((t) => !esProximo(t, hoy));
  const siguiente = proximos[0];
  const vigentes = lista.filter((t) => t.estado !== "cancelado");
  const platos = vigentes.reduce(
    (suma, t) => suma + t.items.reduce((s, i) => s + i.cantidad, 0),
    0,
  );
  // Sin elección del usuario: se abre la pestaña que tenga algo
  const activa: Pestana = pestana ?? (proximos.length > 0 ? "proximos" : "anteriores");
  const visibles = activa === "proximos" ? proximos : anteriores;

  const inicial = (sesion.nombre || sesion.email).trim().charAt(0).toUpperCase();

  return (
    <section className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex min-w-0 items-center gap-5">
            <span
              aria-hidden="true"
              className="grid size-16 shrink-0 place-items-center rounded-full bg-sun font-display text-3xl text-paper sm:size-20 sm:text-4xl"
            >
              {inicial}
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(1.75rem,6vw,2.75rem)] leading-tight font-normal">
                Hola, {sesion.nombre || "bienvenido"}
              </h1>
              <p className="mt-1 text-base text-ink/60 [overflow-wrap:anywhere]">
                <span className="block sm:inline">{sesion.email}</span>
                {sesion.telefono && (
                  <span className="block whitespace-nowrap sm:inline">
                    <span className="hidden sm:inline"> · </span>
                    {telefonoBonito(sesion.telefono)}
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={salir}
            className={`rounded-full border border-ink/30 px-5 py-2.5 text-base font-medium transition-colors hover:border-ink hover:bg-ink hover:text-paper ${focus}`}
          >
            Cerrar sesión
          </button>
        </div>
      </Reveal>

      {sesion.tipo === "invitado" ? (
        <Reveal>
          <div className="mt-12 rounded-2xl bg-mist/10 p-6 sm:p-8">
            <p className="text-lg leading-relaxed text-ink/70">
              Estás como invitado.{" "}
              <Link href="/registro" className={`underline underline-offset-4 hover:text-sun ${focus}`}>
                Crea una cuenta
              </Link>{" "}
              y guarda aquí todos tus pedidos.
            </p>
          </div>
        </Reveal>
      ) : (
        <>
          {/* Resumen en tres números */}
          <Reveal>
            <dl className="mt-12 grid grid-cols-3 divide-x divide-ink/10 rounded-2xl bg-mist/10 py-5 text-center">
              {[
                { dt: "Pedidos", dd: tickets ? String(vigentes.length) : "–" },
                {
                  dt: "Próximo servicio",
                  dd: siguiente ? formatFecha(siguiente.fecha) : "–",
                },
                { dt: "Platos pedidos", dd: tickets ? String(platos) : "–" },
              ].map(({ dt, dd }) => (
                <div key={dt} className="flex flex-col-reverse gap-1 px-2">
                  <dt className="text-xs text-ink/60 sm:text-sm">{dt}</dt>
                  <dd className="font-display text-xl sm:text-3xl">{dd}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          {/* El pedido que viene, bien a la vista */}
          {siguiente && (
            <Reveal>
              <h2 className={`${h2} mt-16`}>Tu próximo pedido</h2>
              <Link
                href={`/perfil/pedidos/${siguiente.id}`}
                className={`group mt-6 grid overflow-hidden rounded-2xl border border-ink/15 transition-colors hover:border-ink/40 sm:grid-cols-[2fr_3fr] ${focus}`}
              >
                <ImageSlot
                  src={siguiente.imagenUrl}
                  alt={siguiente.servicio}
                  className="aspect-[16/9] rounded-none sm:aspect-auto sm:h-full"
                />
                <div className="flex flex-col gap-4 p-6 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-2xl">{siguiente.servicio}</p>
                      <p className="mt-1 text-base text-ink/70">
                        {formatFecha(siguiente.fecha)}, {formatHora(siguiente.hora)}
                      </p>
                    </div>
                    <EstadoPedido estado={siguiente.estado} />
                  </div>
                  <div>
                    <p className="text-sm text-ink/60">Código para recoger</p>
                    <p className="font-display text-3xl tracking-[0.2em] sm:text-4xl">
                      {siguiente.codigoAcceso}
                    </p>
                  </div>
                  {siguiente.estado === "reservado" ? (
                    <p className="rounded-xl bg-sun/10 px-4 py-3 text-base text-sun">
                      Falta tu comprobante de pago. Ábrelo para subirlo.
                    </p>
                  ) : (
                    <p className="text-base text-ink/60 transition-colors group-hover:text-ink">
                      Ver detalle →
                    </p>
                  )}
                </div>
              </Link>
            </Reveal>
          )}

          <div className="mt-16 flex flex-wrap items-end justify-between gap-4">
            <h2 className={h2}>Historial de pedidos</h2>
            {tickets && tickets.length > 0 && (
              <div role="tablist" aria-label="Filtrar pedidos" className="flex rounded-full bg-mist/15 p-1">
                {(
                  [
                    ["proximos", `Próximos (${proximos.length})`],
                    ["anteriores", `Anteriores (${anteriores.length})`],
                  ] as const
                ).map(([valor, texto]) => (
                  <button
                    key={valor}
                    type="button"
                    role="tab"
                    aria-selected={activa === valor}
                    onClick={() => setPestana(valor)}
                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                      activa === valor ? "bg-paper shadow-sm" : "text-ink/60 hover:text-ink"
                    } ${focus}`}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            )}
          </div>

          {tickets === null ? (
            <ul aria-label="Cargando pedidos" className="mt-8 grid gap-3">
              {[0, 1].map((i) => (
                <li key={i} className="h-24 rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
              ))}
            </ul>
          ) : errorTickets ? (
            <p role="alert" className="mt-5 text-lg leading-relaxed text-sun">
              {errorTickets}
            </p>
          ) : tickets.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-ink/20 p-8 text-center">
              <p className="text-lg text-ink/70">Todavía no tienes pedidos.</p>
              <Link
                href="/servicios"
                className={`mt-5 inline-block rounded-full bg-ink px-6 py-2.5 text-base font-medium text-paper transition-colors hover:bg-sun ${focus}`}
              >
                Ver servicios
              </Link>
            </div>
          ) : visibles.length === 0 ? (
            <p className="mt-8 text-lg text-ink/60">
              {activa === "proximos"
                ? "No tienes pedidos próximos."
                : "Aún no tienes pedidos anteriores."}
            </p>
          ) : (
            <ul role="tabpanel" className="mt-8 grid gap-3">
              {visibles.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/perfil/pedidos/${t.id}`}
                    className={`group flex items-center gap-4 rounded-2xl border border-ink/15 p-3 pr-5 transition-colors hover:border-ink/40 hover:bg-mist/5 sm:gap-5 ${focus}`}
                  >
                    <ImageSlot
                      src={t.imagenUrl}
                      alt=""
                      className="size-16 shrink-0 rounded-xl sm:size-20 [&_svg]:size-6"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg sm:text-xl">{t.servicio}</p>
                      <p className="text-sm text-ink/60 sm:text-base">
                        {formatFecha(t.fecha)}, {formatHora(t.hora)} · {t.codigoAcceso}
                      </p>
                      <div className="mt-2 sm:hidden">
                        <EstadoPedido estado={t.estado} />
                      </div>
                    </div>
                    <div className="hidden sm:block">
                      <EstadoPedido estado={t.estado} />
                    </div>
                    <span className="text-base font-medium whitespace-nowrap">L {totalDe(t)}</span>
                    <span
                      aria-hidden="true"
                      className="text-ink/40 transition-transform group-hover:translate-x-1 group-hover:text-ink"
                    >
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
