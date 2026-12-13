"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ImageSlot from "@/components/ImageSlot";
import FechaCalendario from "@/components/FechaCalendario";
import {
  ApiError,
  crearTicket,
  esBebida,
  getEvento,
  getPlatos,
  hora12,
  retirarTicket,
  soloFecha,
  type EventoApi,
  type HorarioApi,
} from "@/lib/api";
import { formatFecha, partesFecha, type Plato } from "@/lib/data";
import { conSiguiente } from "@/lib/formularios";
import {
  ajustarACupos,
  guardarPedido,
  guardarPendiente,
  recuperarPedido,
  tomarPendiente,
  type Pendiente,
} from "@/lib/pedidoGuardado";
import { cerrarSesion, useSesion } from "@/lib/session";
import { useSondeo } from "@/lib/useSondeo";
import EnVivo from "@/components/EnVivo";

// app/pedido/page.tsx
// Se llega desde la página de horarios con:
//   /pedido?servicio=<id_evento>&horario=<id_horario>

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";
const h2 = "font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal";
const MAX_NOTAS = 500;

const dinero = (n: number) => `L ${n.toFixed(2)}`;

type Producto = HorarioApi["productos"][number];

// Si regresó con "atrás" después de confirmar, primero se libera esa reserva
// (sin pagar) para que sus platos vuelvan a estar disponibles. Si la carga se
// repite mientras tanto (React en desarrollo la corre dos veces), comparte
// el mismo resultado en vez de perderlo.
const liberando = new Map<string, Promise<Pendiente | null>>();

function liberarAnterior(id_horario: string) {
  const enCurso = liberando.get(id_horario);
  if (enCurso) return enCurso;
  const pendiente = tomarPendiente(id_horario);
  if (!pendiente) return Promise.resolve(null);
  const promesa = retirarTicket(pendiente.id_ticket)
    .then(() => pendiente) // liberada: se recupera lo que había elegido
    .catch((e: unknown) =>
      // 404: ya la había retirado con "Volver" (también se recupera).
      // Otro error (pagada, vencida): se deja como está.
      e instanceof ApiError && e.status === 404 ? pendiente : null,
    )
    .finally(() => setTimeout(() => liberando.delete(id_horario), 1000));
  liberando.set(id_horario, promesa);
  return promesa;
}

function Pedidos() {
  const params = useSearchParams();
  const servicioId = params.get("servicio");
  const horarioId = params.get("horario");
  const aqui = `/pedido?${params.toString()}`;
  const sesion = useSesion();
  const router = useRouter();

  const [evento, setEvento] = useState<EventoApi | null>(null);
  const [horario, setHorario] = useState<HorarioApi | null>(null);
  const [catalogo, setCatalogo] = useState<Map<string, Plato>>(new Map());
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [notas, setNotas] = useState("");
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());

  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [sesionVencida, setSesionVencida] = useState(false);
  const [avisoLiberado, setAvisoLiberado] = useState(false);
  const [version, setVersion] = useState(0); // para volver a pedir los cupos
  const dialogo = useRef<HTMLDialogElement>(null);

  // Lo elegido hasta ahora, para ajustarlo cuando lleguen cupos nuevos
  const cantidadesRef = useRef(cantidades);
  useEffect(() => {
    cantidadesRef.current = cantidades;
  }, [cantidades]);

  const faltanDatos = !servicioId || !horarioId;

  // Trae el servicio y los cupos actuales del horario. Si la persona vuelve
  // de iniciar sesión, recupera su selección y la ajusta a lo que queda.
  useEffect(() => {
    if (!servicioId || !horarioId) return;
    let cancelado = false;

    liberarAnterior(horarioId)
      .then((anterior) =>
        Promise.all([
          anterior,
          getEvento(servicioId),
          getPlatos().catch(() => [] as Plato[]),
        ]),
      )
      .then(([anterior, ev, platos]) => {
        if (cancelado) return;
        const h = ev.horarios.find((x) => x.id_horario === horarioId);
        if (!h) return setError("No encontramos ese horario en el servicio.");
        if (!h.abierto) return setError("Este horario está cerrado.");

        const guardado = anterior ?? recuperarPedido(horarioId);
        const { nuevas, avisos } = ajustarACupos(
          guardado?.cantidades ?? cantidadesRef.current,
          h.productos,
        );
        setEvento(ev);
        setHorario(h);
        setCatalogo(new Map(platos.map((p) => [p.id, p])));
        setCantidades(nuevas);
        if (guardado?.notas) setNotas(guardado.notas);
        setAvisos(avisos);
        if (anterior) {
          setErrorEnvio(null);
          setAvisoLiberado(true);
        }
      })
      .catch((e) => {
        if (cancelado) return;
        setError(
          e instanceof ApiError && e.status === 404
            ? "No encontramos este servicio."
            : (e as Error).message,
        );
      })
      .finally(() => !cancelado && setCargando(false));

    return () => {
      cancelado = true;
    };
  }, [servicioId, horarioId, version]);

  // Cupos en vivo: si otra persona reserva mientras esta elige, se ve aquí y
  // lo elegido se ajusta a lo que queda (el API igual valida al confirmar)
  useSondeo(
    async () => {
      if (!servicioId || !horarioId) return;
      const ev = await getEvento(servicioId);
      const h = ev.horarios.find((x) => x.id_horario === horarioId);
      if (!h || !h.abierto) {
        setError("Este horario se cerró. Elige otro horario.");
        return;
      }
      const { nuevas, avisos } = ajustarACupos(cantidadesRef.current, h.productos);
      setHorario(h);
      if (avisos.length > 0) {
        setCantidades(nuevas);
        setAvisos(avisos);
      }
    },
    8_000,
    { activo: Boolean(horario) && !enviando },
  );

  // La categoría viene en el producto del horario o, si no, en el catálogo
  const { platos, bebidas } = useMemo(() => {
    const productos = horario?.productos ?? [];
    const bebida = (p: Producto) =>
      esBebida(p.categoria ?? catalogo.get(p.id_producto)?.categoria ?? null);
    return {
      platos: productos.filter((p) => !bebida(p)),
      bebidas: productos.filter((p) => bebida(p)),
    };
  }, [horario, catalogo]);

  const lineas = useMemo(
    () =>
      [...platos, ...bebidas]
        .filter((p) => (cantidades[p.id_producto] ?? 0) > 0)
        .map((p) => ({
          id: p.id_producto,
          nombre: p.nombre,
          cant: cantidades[p.id_producto],
          subtotal: cantidades[p.id_producto] * Number(p.precio),
        })),
    [platos, bebidas, cantidades],
  );
  const total = lineas.reduce((acc, l) => acc + l.subtotal, 0);
  const unidades = lineas.reduce((acc, l) => acc + l.cant, 0);

  const cambiar = (p: Producto, delta: number) =>
    setCantidades((prev) => ({
      ...prev,
      [p.id_producto]: Math.min(p.disponibles, Math.max(0, (prev[p.id_producto] ?? 0) + delta)),
    }));

  // Antes de ir a /login se guarda la selección (vuelve aquí al terminar)
  const pedirAcceso = (vencida: boolean) => {
    if (horarioId) guardarPedido(horarioId, { cantidades, notas });
    setSesionVencida(vencida);
    dialogo.current?.showModal();
  };

  // Crea el ticket (POST /tickets). El API vuelve a revisar los cupos dentro
  // de una transacción: si alguien reservó antes, responde 409 y no vende de más.
  const confirmar = async () => {
    if (!horario || lineas.length === 0 || enviando) return;
    if (!sesion) return pedirAcceso(false);

    setEnviando(true);
    setErrorEnvio(null);
    try {
      const ticket = await crearTicket({
        id_horario: horario.id_horario,
        items: lineas.map((l) => ({ id_producto: l.id, cantidad: l.cant })),
        ...(notas.trim() && { notas: notas.trim() }),
        // Invitado: el API crea el pedido con sus datos y le da acceso por cookie
        ...(sesion.tipo === "invitado" && {
          invitado: {
            nombre: sesion.nombre,
            apellido: sesion.apellido,
            email: sesion.email,
            telefono: sesion.telefono,
          },
        }),
      });
      // Si regresa con "atrás", esta reserva se libera al volver a cargar
      guardarPendiente(horario.id_horario, {
        id_ticket: ticket.id_ticket,
        cantidades,
        notas,
      });
      router.push(`/confirmacion-pedido/${ticket.id_ticket}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        // La sesión de la cuenta venció: se olvida y se pide entrar de nuevo
        if (sesion.tipo === "cliente") cerrarSesion();
        pedirAcceso(true);
      } else if (e instanceof ApiError && e.status === 409) {
        // Otra persona reservó primero: se traen los cupos y se ajusta
        setErrorEnvio("Mientras elegías, cambiaron los cupos. Revisa tu pedido y confirma de nuevo.");
        setVersion((v) => v + 1);
      } else {
        setErrorEnvio((e as Error).message);
      }
    } finally {
      setEnviando(false);
    }
  };

  if (faltanDatos || (!cargando && error)) {
    return (
      <section className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="text-lg text-ink/70">
          {faltanDatos ? "Primero elige un servicio y un horario." : error}
        </p>
        <Link
          href={servicioId ? `/horario/${servicioId}` : "/servicios"}
          className={`mt-8 inline-block rounded-full bg-ink px-6 py-3 font-medium text-paper transition-colors hover:bg-sun ${focus}`}
        >
          Elegir horario
        </Link>
      </section>
    );
  }

  if (!evento || !horario) {
    return (
      <section aria-label="Cargando pedido" className="mx-auto max-w-6xl px-6 py-16">
        <div className="h-32 rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
        <div className="mt-8 grid gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  const iso = soloFecha(evento.fecha);
  const fecha = partesFecha(iso);
  const hora = hora12(horario.hora);

  const resumen = (
    <div className="rounded-2xl border border-ink/15 p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm tracking-[0.2em] text-ink/50 uppercase">Tu pedido</p>
        <EnVivo />
      </div>
      {lineas.length === 0 ? (
        <p className="mt-4 text-base text-ink/60">Aún no eliges nada. Usa + para agregar.</p>
      ) : (
        <ul className="mt-4 grid gap-2 text-base">
          {lineas.map((l) => (
            <li key={l.id} className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="text-ink/60">{l.cant} ×</span> {l.nombre}
              </span>
              <span className="whitespace-nowrap">{dinero(l.subtotal)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5 flex items-baseline justify-between border-t border-ink/10 pt-4">
        <span className="text-base text-ink/60">Total</span>
        <span className="font-display text-3xl">{dinero(total)}</span>
      </p>

      <BotonConfirmar
        lineas={lineas.length}
        enviando={enviando}
        onClick={confirmar}
        className="mt-6 h-12 w-full"
      />
      <p className="mt-3 text-center text-sm text-ink/50">
        Tus cupos se apartan al confirmar. Luego subes tu comprobante.
      </p>
      {avisoLiberado && (
        <p role="status" className="mt-4 rounded-xl bg-mist/15 px-4 py-3 text-sm text-ink/75">
          Liberamos tu reserva anterior para que puedas cambiar tu pedido. Confirma de nuevo
          cuando estés listo.
        </p>
      )}
      <Avisos error={errorEnvio} avisos={avisos} />
    </div>
  );

  return (
    <>
      {/* 1. Encabezado corto con los pasos */}
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-10">
          <Link
            href={`/horario/${evento.id_evento}`}
            className={`inline-flex items-center gap-2 text-base text-paper/75 transition-colors hover:text-paper ${focus}`}
          >
            <span aria-hidden="true">←</span> Cambiar horario
          </Link>
          <div className="mt-8 flex items-center gap-5">
            <FechaCalendario mes={fecha.mes} dia={fecha.dia} className="shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(1.75rem,5vw,2.75rem)] leading-tight font-normal">
                Elige tus platos
              </h1>
              <p className="mt-1 text-base text-paper/80 sm:text-lg">
                {evento.nombre} · {fecha.semana.charAt(0).toUpperCase() + fecha.semana.slice(1)}{" "}
                {formatFecha(iso)} · {hora}
              </p>
            </div>
          </div>
          <ol aria-label="Pasos" className="mt-8 flex flex-wrap items-center gap-2 text-sm">
            {[
              { n: "Horario", estado: "hecho" },
              { n: "Platos", estado: "actual" },
              { n: "Pago", estado: "falta" },
            ].map((p, i) => (
              <li key={p.n} className="flex items-center gap-2" aria-current={p.estado === "actual" ? "step" : undefined}>
                {i > 0 && <span aria-hidden="true" className="h-px w-6 bg-paper/30" />}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
                    p.estado === "actual"
                      ? "bg-sun text-paper"
                      : p.estado === "hecho"
                        ? "bg-paper/10 text-paper"
                        : "text-paper/50 ring-1 ring-paper/20"
                  }`}
                >
                  {p.estado === "hecho" && <span aria-hidden="true">✓</span>}
                  {p.n}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-14 px-6 pt-12 pb-32 sm:pt-16 lg:grid-cols-[1fr_22rem] lg:pb-20">
        <div className="grid content-start gap-14">
          {/* 2. Platos */}
          <section aria-labelledby="platos-titulo">
            <h2 id="platos-titulo" className={h2}>Platos</h2>
            {platos.length === 0 ? (
              <p className="mt-5 text-lg text-ink/60">Este horario no tiene platos disponibles.</p>
            ) : (
              <ul className="mt-6 grid gap-4">
                {platos.map((p) => {
                  const info = catalogo.get(p.id_producto);
                  const descripcion = info?.descripcion ?? "";
                  const larga = descripcion.length > 110;
                  const abierto = abiertos.has(p.id_producto);
                  return (
                    <Tarjeta
                      key={p.id_producto}
                      producto={p}
                      cant={cantidades[p.id_producto] ?? 0}
                      onCambiar={(d) => cambiar(p, d)}
                      imagen={info?.imagenUrl ?? null}
                      grande
                    >
                      {descripcion && (
                        <div className="mt-1.5">
                          <p className={`text-sm leading-relaxed text-ink/65 ${abierto ? "" : "line-clamp-2"}`}>
                            {descripcion}
                          </p>
                          {larga && (
                            <button
                              type="button"
                              onClick={() =>
                                setAbiertos((prev) => {
                                  const s = new Set(prev);
                                  if (s.has(p.id_producto)) s.delete(p.id_producto);
                                  else s.add(p.id_producto);
                                  return s;
                                })
                              }
                              aria-expanded={abierto}
                              className={`mt-1 text-sm font-medium underline underline-offset-4 hover:text-sun ${focus}`}
                            >
                              {abierto ? "Ver menos" : "Ver más"}
                            </button>
                          )}
                        </div>
                      )}
                    </Tarjeta>
                  );
                })}
              </ul>
            )}
          </section>

          {/* 3. Bebidas (solo si el horario tiene) */}
          {bebidas.length > 0 && (
            <section aria-labelledby="bebidas-titulo">
              <h2 id="bebidas-titulo" className={h2}>Bebidas</h2>
              <p className="mt-2 text-base text-ink/60">Opcional: pídelas desde ya.</p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {bebidas.map((b) => (
                  <Tarjeta
                    key={b.id_producto}
                    producto={b}
                    cant={cantidades[b.id_producto] ?? 0}
                    onCambiar={(d) => cambiar(b, d)}
                    imagen={catalogo.get(b.id_producto)?.imagenUrl ?? null}
                  />
                ))}
              </ul>
            </section>
          )}

          {/* 4. Notas */}
          <section aria-labelledby="notas-titulo">
            <h2 id="notas-titulo" className={h2}>Notas</h2>
            <label htmlFor="notas" className="mt-2 block text-base text-ink/60">
              ¿Alguna alergia o indicación para la cocina? (opcional)
            </label>
            <textarea
              id="notas"
              value={notas}
              maxLength={MAX_NOTAS}
              rows={4}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej.: sin cebollín, alergia al maní…"
              className="mt-4 block w-full resize-y rounded-2xl border border-ink/20 bg-paper px-5 py-4 text-base transition-colors placeholder:text-ink/35 hover:border-ink/40 focus:border-sun focus:outline-none"
            />
            <p className="mt-2 text-right text-sm text-ink/45">
              {notas.length}/{MAX_NOTAS}
            </p>
          </section>
        </div>

        {/* 5. Resumen en vivo: fijo a la derecha en computadora */}
        <aside aria-label="Resumen del pedido" className="self-start lg:sticky lg:top-24">
          {resumen}
        </aside>
      </div>

      {/* Celular: barra abajo (deja libre la esquina del botón del chat) */}
      {lineas.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 py-3 pr-24 pl-4 backdrop-blur lg:hidden">
          <div className="-mt-1 mb-2 empty:hidden">
            <Avisos error={errorEnvio} avisos={avisos} />
          </div>
          <div className="flex items-center gap-4">
            <p className="shrink-0 leading-tight">
              <span className="block text-xs text-ink/60">
                {unidades} {unidades === 1 ? "producto" : "productos"}
              </span>
              <span className="font-display text-xl">{dinero(total)}</span>
            </p>
            <BotonConfirmar
              lineas={lineas.length}
              enviando={enviando}
              onClick={confirmar}
              className="h-12 flex-1"
              texto="Confirmar"
            />
          </div>
        </div>
      )}

      {/* 6. Iniciar sesión o seguir como invitado, sin perder lo elegido */}
      <dialog
        ref={dialogo}
        aria-labelledby="acceso-titulo"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl bg-paper p-0 text-ink backdrop:bg-ink/70"
      >
        <div className="p-7">
          <span aria-hidden="true" className="block size-3 rounded-full bg-sun" />
          <h2 id="acceso-titulo" className="mt-4 font-display text-2xl">
            {sesionVencida ? "Tu sesión venció" : "Un paso más para confirmar"}
          </h2>
          <p className="mt-2 text-base leading-relaxed text-ink/70">
            Guardamos lo que elegiste. Entra con tu cuenta o sigue como invitado y vuelves aquí
            mismo.
          </p>
          <div className="mt-6 grid gap-3">
            <Link
              href={`${conSiguiente("/login", aqui)}&modo=login`}
              className={`grid h-12 place-items-center rounded-full bg-ink font-medium text-paper transition-colors hover:bg-sun ${focus}`}
            >
              Iniciar sesión
            </Link>
            <Link
              href={conSiguiente("/login", aqui)}
              className={`grid h-12 place-items-center rounded-full font-medium ring-1 ring-ink/30 transition-colors hover:bg-ink hover:text-paper ${focus}`}
            >
              Continuar como invitado
            </Link>
          </div>
          <p className="mt-5 text-center text-sm text-ink/60">
            ¿No tienes cuenta?{" "}
            <Link href={conSiguiente("/registro", aqui)} className={`underline underline-offset-4 hover:text-sun ${focus}`}>
              Crea una
            </Link>
          </p>
          <form method="dialog" className="mt-4 text-center">
            <button className={`text-sm text-ink/50 hover:text-ink ${focus}`}>Seguir eligiendo</button>
          </form>
        </div>
      </dialog>
    </>
  );
}

function Tarjeta({
  producto: p,
  cant,
  onCambiar,
  imagen,
  grande = false,
  children,
}: {
  producto: Producto;
  cant: number;
  onCambiar: (delta: number) => void;
  imagen: string | null;
  grande?: boolean;
  children?: React.ReactNode;
}) {
  const agotado = p.disponibles <= 0;
  const elegido = cant > 0;
  return (
    <li
      className={`flex gap-4 rounded-2xl border p-3 transition-colors sm:gap-5 sm:p-4 ${
        agotado
          ? "border-dashed border-ink/15 opacity-55"
          : elegido
            ? "border-sun bg-sun/5"
            : "border-ink/15"
      }`}
    >
      <ImageSlot
        src={imagen}
        alt={p.nombre}
        className={`shrink-0 rounded-xl [&_svg]:size-6 ${grande ? "size-24 sm:size-32" : "size-16 sm:size-20"} ${
          agotado ? "grayscale" : ""
        }`}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className={`font-display leading-snug ${grande ? "text-xl" : "text-lg"}`}>{p.nombre}</h3>
        {children}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-2 pt-3">
          <p className="text-sm">
            <span className="font-medium">{dinero(Number(p.precio))}</span>
            <span className={agotado ? "text-sun" : "text-ink/55"}>
              {" · "}
              {agotado ? "Agotado" : `quedan ${p.disponibles}`}
            </span>
          </p>
          {!agotado && (
            <div className="flex items-center gap-1" role="group" aria-label={`Cantidad de ${p.nombre}`}>
              <BotonCantidad etiqueta={`Quitar ${p.nombre}`} disabled={cant === 0} onClick={() => onCambiar(-1)}>
                −
              </BotonCantidad>
              <span
                key={cant}
                aria-live="polite"
                className={`numero-pop w-9 text-center text-xl font-semibold tabular-nums ${elegido ? "text-sun" : "text-ink/35"}`}
              >
                {cant}
              </span>
              <BotonCantidad
                etiqueta={`Agregar ${p.nombre}`}
                disabled={cant >= p.disponibles}
                onClick={() => onCambiar(1)}
                primario
              >
                +
              </BotonCantidad>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function BotonCantidad({
  etiqueta,
  disabled,
  onClick,
  primario = false,
  children,
}: {
  etiqueta: string;
  disabled: boolean;
  onClick: () => void;
  primario?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-10 place-items-center rounded-full text-xl leading-none transition-all active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 ${focus} ${
        primario
          ? "bg-ink text-paper hover:bg-sun disabled:hover:bg-ink"
          : "ring-1 ring-ink/25 hover:ring-ink"
      }`}
    >
      {children}
    </button>
  );
}

function BotonConfirmar({
  lineas,
  enviando,
  onClick,
  className = "",
  texto = "Confirmar pedido",
}: {
  lineas: number;
  enviando: boolean;
  onClick: () => void;
  className?: string;
  texto?: string;
}) {
  const vacio = lineas === 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={vacio || enviando}
      className={`group flex items-center justify-center gap-2 rounded-full text-base font-medium transition-colors ${focus} ${className} ${
        vacio ? "cursor-not-allowed bg-ink/5 text-ink/45" : "bg-ink text-paper hover:bg-sun"
      }`}
    >
      {enviando ? "Reservando…" : vacio ? "Agrega al menos un plato" : texto}
      {!vacio && !enviando && (
        <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
      )}
    </button>
  );
}

function Avisos({ error, avisos }: { error: string | null; avisos: string[] }) {
  if (!error && avisos.length === 0) return null;
  return (
    <div role="alert" className="mt-4 rounded-xl bg-sun/10 px-4 py-3 text-sm text-sun">
      {error && <p>{error}</p>}
      {avisos.length > 0 && (
        <>
          <p className={error ? "mt-2 font-medium" : "font-medium"}>Ajustamos tu pedido:</p>
          <ul className="mt-1 list-disc pl-5">
            {avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// useSearchParams necesita un Suspense para que el build de Next no falle
export default function PedidoPage() {
  return (
    <Suspense fallback={null}>
      <Pedidos />
    </Suspense>
  );
}
