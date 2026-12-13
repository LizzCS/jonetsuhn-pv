"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import PasosPedido from "@/components/PasosPedido";
import {
  ApiError,
  getTicket,
  hora12,
  imagenProducto,
  retirarTicket,
  soloFecha,
  subirComprobante,
  type TicketDetalleApi,
} from "@/lib/api";
import { formatFecha, partesFecha } from "@/lib/data";
import { optimizarImagen } from "@/lib/imagen";
import { olvidarPendiente } from "@/lib/pedidoGuardado";
import { useSondeo } from "@/lib/useSondeo";

// app/confirmacion-pedido/[id]/page.tsx  (id = id_ticket)

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";
const h2 = "font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal";

// Datos para hacer la transferencia
const CUENTA = {
  banco: "BAC",
  numero: "727199891",
  titular: "Josue Mauricio Hernandez Gonzales",
};

const POLL_MS = 10_000;
const POCO_TIEMPO_SEG = 5 * 60; // últimos 5 minutos: el reloj se pone urgente

const dinero = (n: number) =>
  `L ${n.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Mensaje para el cliente cuando no se puede abrir el pedido
function mensajeCarga(e: unknown) {
  if (e instanceof ApiError && (e.status === 404 || e.status === 403))
    return "No encontramos este pedido.";
  if (e instanceof ApiError && e.status === 401)
    return "Entra con tu correo para ver este pedido.";
  return e instanceof Error ? e.message : "No se pudo cargar el pedido.";
}

// Segundos que le quedan a la reserva según la hora de vencimiento del servidor
const restantes = (expira: string) =>
  Math.max(0, Math.floor((new Date(expira).getTime() - Date.now()) / 1000));

type Vista = "pendiente" | "revision" | "pagado" | "expirado";

function Pago() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [ticket, setTicket] = useState<TicketDetalleApi | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [segundos, setSegundos] = useState<number | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [errorSubida, setErrorSubida] = useState<string | null>(null);
  const dialogoSalir = useRef<HTMLDialogElement>(null);

  const cargar = useCallback(async () => {
    const t = await getTicket(id);
    setTicket(t);
    setSegundos(restantes(t.expira_en));
    setError(null);
  }, [id]);

  // Carga inicial
  useEffect(() => {
    let vigente = true;
    getTicket(id)
      .then((t) => {
        if (!vigente) return;
        setTicket(t);
        setSegundos(restantes(t.expira_en));
      })
      .catch((e: unknown) => vigente && setError(mensajeCarga(e)));
    return () => {
      vigente = false;
    };
  }, [id]);

  const pagos = useMemo(
    () =>
      [...(ticket?.pagos ?? [])].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      ),
    [ticket],
  );
  const ultimoPago = pagos[0];
  // Un comprobante enviado queda "pendiente" hasta que el staff lo verifica
  const pagoEnCurso = pagos.some(
    (p) => p.estado === "pendiente" || p.estado === "verificado",
  );
  const rechazado = ultimoPago?.estado === "rechazado";

  const vista: Vista | null = !ticket
    ? null
    : ticket.estado === "confirmado" || ticket.estado === "entregado"
      ? "pagado"
      : ticket.estado === "cancelado"
        ? "expirado"
        : pagoEnCurso
          ? "revision"
          : segundos === 0
            ? "expirado"
            : "pendiente";

  // Reloj: se recalcula con la hora de vencimiento real (no se reinicia al recargar)
  // Al llegar a cero se le pregunta al servidor (él decide si venció)
  useEffect(() => {
    if (vista !== "pendiente" || !ticket) return;
    const t = setInterval(() => {
      const quedan = restantes(ticket.expira_en);
      setSegundos(quedan);
      if (quedan === 0) void cargar().catch(() => {});
    }, 1000);
    return () => clearInterval(t);
  }, [vista, ticket, cargar]);

  // Revisa sola si el staff ya confirmó o rechazó el pago
  useSondeo(cargar, POLL_MS, {
    activo: vista === "pendiente" || vista === "revision",
    alMostrar: true,
  });

  const volver = async () => {
    if (!ticket) return;
    setSaliendo(true);
    setAviso(null);
    try {
      await retirarTicket(ticket.id_ticket);
      router.push(
        `/pedido?servicio=${ticket.horario.id_evento}&horario=${ticket.horario.id_horario}`,
      );
    } catch (e) {
      dialogoSalir.current?.close();
      setAviso((e as Error).message);
      setSaliendo(false);
    }
  };

  // Vista previa de la foto elegida (se libera al cambiarla)
  const preview = useMemo(
    () => (archivo ? URL.createObjectURL(archivo) : null),
    [archivo],
  );
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  // Las fotos grandes del celular se reducen antes de subir (el API acepta
  // hasta 5 MB). Se deja buena resolución para que el comprobante sea legible.
  const procesar = async (f: File | undefined | null) => {
    setErrorSubida(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setErrorSubida(
        "El comprobante debe ser una imagen (foto o captura de pantalla).",
      );
      return;
    }
    setProcesando(true);
    try {
      const r = await optimizarImagen(f, { ladoMax: 2000, calidad: 0.88 });
      setArchivo(r.archivo);
    } catch (err) {
      setArchivo(null);
      setErrorSubida((err as Error).message);
    } finally {
      setProcesando(false);
    }
  };
  const elegirArchivo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = ""; // permite volver a elegir la misma foto
    void procesar(f);
  };
  const soltar = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setArrastrando(false);
    void procesar(e.dataTransfer.files?.[0]);
  };

  const enviarComprobante = async () => {
    if (!ticket || !archivo) return;
    setSubiendo(true);
    setErrorSubida(null);
    try {
      await subirComprobante(ticket.id_ticket, archivo);
      // Ya tiene comprobante: volver a /pedido no debe retirar esta reserva
      olvidarPendiente(ticket.horario.id_horario);
      setArchivo(null);
      await cargar(); // pasa a "Estamos revisando tu pago"
    } catch (e) {
      setErrorSubida((e as Error).message);
    } finally {
      setSubiendo(false);
    }
  };

  if (error) {
    return (
      <section className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="text-lg text-ink/70">{error}</p>
        <Link
          href="/servicios"
          className={`mt-8 inline-block rounded-full bg-ink px-6 py-3 font-medium text-paper transition-colors hover:bg-sun ${focus}`}
        >
          Ir a servicios
        </Link>
      </section>
    );
  }

  if (!ticket || !vista) {
    return (
      <section aria-label="Cargando pedido">
        <div className="h-56 bg-ink" />
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-12 lg:grid-cols-[1fr_22rem]">
          <div className="h-80 rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
          <div className="h-64 rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
        </div>
      </section>
    );
  }

  const evento = ticket.horario.evento;
  const iso = soloFecha(evento.fecha);
  const fecha = partesFecha(iso);
  const fechaLarga = `${fecha.semana.charAt(0).toUpperCase()}${fecha.semana.slice(1)} ${formatFecha(iso)}`;
  const hora = hora12(ticket.horario.hora);
  const total = Number(ticket.total);
  const otraVez = `/pedido?servicio=${ticket.horario.id_evento}&horario=${ticket.horario.id_horario}`;
  const duracion = Math.max(
    1,
    Math.round(
      (new Date(ticket.expira_en).getTime() -
        new Date(ticket.created_at).getTime()) /
        1000,
    ),
  );

  const titulo = {
    pendiente: "Paga tu pedido",
    revision: "Pago en revisión",
    pagado: "¡Listo! Tu pedido está confirmado",
    expirado: "Tu reserva venció",
  }[vista];

  return (
    <>
      {/* 1. Encabezado con pasos, código y reloj */}
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-10 sm:pt-10">
          <PasosPedido actual="Pago" terminado={vista === "pagado"} />
          <div className="mt-6 flex items-center justify-between gap-5">
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(1.75rem,5vw,2.75rem)] leading-tight font-normal">
                {titulo}
              </h1>
              <p className="mt-2 text-base text-paper/80 sm:text-lg">
                {evento.nombre} · {fechaLarga} · {hora}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                {evento.descripcion && (
                  <p className="flex items-center gap-1.5 text-base text-paper/80">
                    <Pin />
                    {evento.descripcion}
                  </p>
                )}
                <p className="inline-flex items-center gap-2 rounded-full bg-paper/10 px-4 py-1.5 text-sm">
                  <span className="text-paper/60">Código</span>
                  <span className="font-medium tracking-[0.15em]">
                    {ticket.codigo_acceso}
                  </span>
                </p>
              </div>
            </div>
            {vista === "pendiente" && segundos !== null && (
              <Reloj segundos={segundos} total={duracion} />
            )}
          </div>
        </div>
      </section>

      {aviso && (
        <p role="alert" className="mx-auto mt-8 max-w-6xl px-6">
          <span className="block rounded-xl bg-sun/10 px-5 py-4 text-base text-sun">
            {aviso}
          </span>
        </p>
      )}

      <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-10 px-6 py-12 sm:py-16 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {vista === "pendiente" && (
            <>
              {/* 2. Transferencia */}
              <section aria-labelledby="transferencia-titulo">
                <h2 id="transferencia-titulo" className={h2}>
                  1. Haz la transferencia
                </h2>
                <div className="mt-5 overflow-hidden rounded-2xl border border-ink/15">
                  <div className="flex flex-wrap items-end justify-between gap-4 bg-mist/10 px-6 py-5">
                    <div>
                      <p className="text-sm text-ink/60">Monto a transferir</p>
                      <p className="font-display text-4xl sm:text-5xl">
                        {dinero(total)}
                      </p>
                    </div>
                    <Copiar texto={total.toFixed(2)} etiqueta="monto" />
                  </div>
                  <dl className="grid gap-4 px-6 py-5 text-base">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <dt className="text-sm text-ink/60">
                          Cuenta {CUENTA.banco}
                        </dt>
                        <dd className="text-xl font-medium tracking-[0.08em] tabular-nums">
                          {CUENTA.numero}
                        </dd>
                      </div>
                      <Copiar
                        texto={CUENTA.numero}
                        etiqueta="número de cuenta"
                      />
                    </div>
                    <div>
                      <dt className="text-sm text-ink/60">A nombre de</dt>
                      <dd className="font-medium">{CUENTA.titular}</dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* 3. Comprobante */}
              <section aria-labelledby="comprobante-titulo" className="mt-12">
                <h2 id="comprobante-titulo" className={h2}>
                  2. Sube tu comprobante
                </h2>
                <p className="mt-2 text-base text-ink/60">
                  Una foto o captura donde se vea el monto y la cuenta.
                </p>

                {rechazado && (
                  <div
                    role="alert"
                    className="mt-5 rounded-xl bg-sun/10 px-5 py-4 text-base text-sun"
                  >
                    <p className="font-medium">
                      Tu comprobante anterior fue rechazado.
                    </p>
                    {ultimoPago.motivo_rechazo && (
                      <p className="mt-1">
                        Motivo: {ultimoPago.motivo_rechazo}
                      </p>
                    )}
                    <p className="mt-1">
                      Sube uno nuevo para confirmar tu pedido.
                    </p>
                  </div>
                )}

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setArrastrando(true);
                  }}
                  onDragLeave={() => setArrastrando(false)}
                  onDrop={soltar}
                  className={`mt-5 grid min-h-52 cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-5 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-sun ${
                    arrastrando
                      ? "border-sun bg-sun/5"
                      : archivo
                        ? "border-sun/60"
                        : "border-ink/20 hover:border-ink/45 hover:bg-mist/5"
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={elegirArchivo}
                    className="sr-only"
                  />
                  {procesando ? (
                    <span
                      role="status"
                      className="flex items-center gap-3 text-base text-ink/70"
                    >
                      <span
                        aria-hidden="true"
                        className="size-5 rounded-full border-2 border-sun border-t-transparent motion-safe:animate-spin"
                      />
                      Preparando la foto…
                    </span>
                  ) : preview ? (
                    <span className="grid justify-items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob) */}
                      <img
                        src={preview}
                        alt="Vista previa del comprobante"
                        className="max-h-72 rounded-xl shadow-sm"
                      />
                      <span className="text-sm text-ink/60 underline underline-offset-4">
                        Cambiar foto
                      </span>
                    </span>
                  ) : (
                    <span className="grid justify-items-center gap-3 text-ink/70">
                      <span
                        aria-hidden="true"
                        className="grid size-14 place-items-center rounded-full bg-sun/10 text-sun"
                      >
                        <svg
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                          <circle cx="12" cy="13" r="3.5" />
                        </svg>
                      </span>
                      <span className="text-base font-medium text-ink">
                        Toca para tomar o elegir la foto
                      </span>
                      <span className="hidden text-sm sm:block">
                        o arrástrala aquí
                      </span>
                    </span>
                  )}
                </label>

                {errorSubida && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl bg-sun/10 px-5 py-3 text-base text-sun"
                  >
                    {errorSubida}
                  </p>
                )}

                <button
                  type="button"
                  onClick={enviarComprobante}
                  disabled={!archivo || subiendo || procesando}
                  className={`mt-6 h-13 w-full rounded-full text-base font-medium transition-colors ${focus} ${
                    archivo && !procesando
                      ? "bg-sun text-paper hover:bg-ink"
                      : "cursor-not-allowed bg-ink/5 text-ink/45"
                  }`}
                >
                  {subiendo
                    ? "Enviando comprobante…"
                    : archivo
                      ? "Enviar comprobante"
                      : "Primero elige la foto"}
                </button>

                {/* 6. Volver, con confirmación */}
                <p className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => dialogoSalir.current?.showModal()}
                    className={`text-sm text-ink/55 underline underline-offset-4 hover:text-ink ${focus}`}
                  >
                    Volver y cambiar pedido
                  </button>
                </p>
                <p className="mt-4 text-center text-sm text-ink/55">
                  ¿Tienes que salir? Vuelve a esta página desde{" "}
                  <Link
                    href="/perfil"
                    className={`underline underline-offset-4 hover:text-ink ${focus}`}
                  >
                    Mi perfil
                  </Link>{" "}
                  mientras el reloj siga corriendo.
                </p>
              </section>
            </>
          )}

          {/* 5. Estados */}
          {vista === "revision" && (
            <Estado
              icono={
                <span aria-hidden="true" className="relative flex size-16">
                  <span className="absolute inline-flex size-full rounded-full bg-sun/30 motion-safe:animate-ping" />
                  <span className="relative grid size-16 place-items-center rounded-full bg-sun text-paper">
                    <IconoReloj />
                  </span>
                </span>
              }
              titulo="Recibimos tu comprobante"
              texto="El staff lo está revisando. Esta página se actualiza sola en cuanto lo confirmen; no tienes que recargar."
            >
              <p className="mt-6 text-sm text-ink/55">
                Puedes cerrar esta página: tu pedido queda guardado.
              </p>
              <div className="mt-6">
                <BotonSecundario href={`/perfil/pedidos/${ticket.id_ticket}`}>
                  Ver en Mi perfil
                </BotonSecundario>
              </div>
            </Estado>
          )}

          {vista === "pagado" && (
            <Estado
              icono={
                <span
                  aria-hidden="true"
                  className="aparecer grid size-16 place-items-center rounded-full bg-sun text-3xl text-paper"
                >
                  ✓
                </span>
              }
              titulo="Pago confirmado"
              texto="Muestra este código cuando llegues por tu pedido."
            >
              <p className="mt-6 font-display text-5xl tracking-[0.2em] sm:text-6xl">
                {ticket.codigo_acceso}
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <BotonPrimario href={`/perfil/pedidos/${ticket.id_ticket}`}>
                  Ver en Mi perfil
                </BotonPrimario>
                <BotonSecundario href="/servicios">
                  Ver otros servicios
                </BotonSecundario>
              </div>
            </Estado>
          )}

          {vista === "expirado" && (
            <Estado
              icono={
                <span
                  aria-hidden="true"
                  className="grid size-16 place-items-center rounded-full bg-ink/5 text-ink/60"
                >
                  <IconoReloj />
                </span>
              }
              titulo="Se acabó el tiempo"
              texto="El pago no llegó a tiempo y liberamos tus platos para que otras personas puedan reservar. Si aún hay cupo, puedes pedir de nuevo."
            >
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <BotonPrimario href={otraVez}>Reservar de nuevo</BotonPrimario>
                <BotonSecundario href="/servicios">
                  Ver servicios
                </BotonSecundario>
              </div>
            </Estado>
          )}
        </div>

        {/* 4. Resumen del pedido */}
        <aside
          aria-label="Resumen del pedido"
          className="self-start lg:sticky lg:top-24"
        >
          <div className="rounded-2xl border border-ink/15 p-6">
            <p className="text-sm tracking-[0.2em] text-ink/50 uppercase">
              Tu pedido
            </p>
            <ul className="mt-4 grid gap-3 text-base">
              {ticket.items.map((i) => (
                <li key={i.id_item} className="flex items-center gap-3">
                  <FotoPlato producto={i.producto} />
                  <span className="min-w-0 flex-1 leading-snug">
                    {i.producto.nombre}
                  </span>
                  <span className="whitespace-nowrap text-ink/70 tabular-nums">
                    {i.cantidad} × {dinero(Number(i.precio_unitario))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-baseline justify-between border-t border-ink/10 pt-4">
              <span className="text-base text-ink/60">Total</span>
              <span className="font-display text-3xl">{dinero(total)}</span>
            </p>
            {ticket.notas && (
              <p className="mt-4 rounded-xl bg-mist/10 px-4 py-3 text-sm text-ink/70">
                <span className="font-medium text-ink">Notas:</span>{" "}
                {ticket.notas}
              </p>
            )}
            {vista === "pendiente" && (
              <p className="mt-4 text-sm text-ink/55">
                Tu pedido se confirma cuando el staff verifica el pago.
              </p>
            )}
          </div>
        </aside>
      </div>

      <dialog
        ref={dialogoSalir}
        aria-labelledby="salir-titulo"
        onClick={(e) =>
          e.target === e.currentTarget && !saliendo && e.currentTarget.close()
        }
        className="m-auto w-[min(92vw,26rem)] rounded-2xl bg-paper p-0 text-ink backdrop:bg-ink/70"
      >
        <div className="p-7">
          <h2 id="salir-titulo" className="font-display text-2xl">
            ¿Cambiar tu pedido?
          </h2>
          <p className="mt-2 text-base leading-relaxed text-ink/70">
            Liberamos tus platos y regresas a elegir. Si alguien más los reserva
            mientras tanto, podrían ya no estar.
          </p>
          <div className="mt-6 grid gap-3">
            <button
              type="button"
              onClick={volver}
              disabled={saliendo}
              className={`h-12 rounded-full bg-ink font-medium text-paper transition-colors hover:bg-sun disabled:opacity-60 ${focus}`}
            >
              {saliendo ? "Liberando platos…" : "Sí, cambiar pedido"}
            </button>
            <form method="dialog">
              <button
                disabled={saliendo}
                className={`h-12 w-full rounded-full font-medium ring-1 ring-ink/30 transition-colors hover:bg-ink hover:text-paper ${focus}`}
              >
                No, seguir con el pago
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}

// Reloj circular. En los últimos 5 minutos se pone rojo y late.
function Reloj({ segundos, total }: { segundos: number; total: number }) {
  const mm = String(Math.floor(segundos / 60)).padStart(2, "0");
  const ss = String(segundos % 60).padStart(2, "0");
  const r = 52;
  const vuelta = 2 * Math.PI * r;
  const parte = Math.min(1, segundos / total);
  const urgente = segundos <= POCO_TIEMPO_SEG;
  return (
    <div
      role="timer"
      aria-label={`Tiempo para pagar: ${Math.floor(segundos / 60)} minutos y ${segundos % 60} segundos`}
      className="relative grid size-24 shrink-0 place-items-center sm:size-32"
    >
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="6"
          className="stroke-paper/15"
        />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={vuelta}
          strokeDashoffset={vuelta * (1 - parte)}
          className={`transition-[stroke-dashoffset] duration-1000 ease-linear ${urgente ? "stroke-sun" : "stroke-paper"}`}
        />
      </svg>
      <div className="text-center">
        <p
          className={`text-xl font-semibold tabular-nums sm:text-3xl ${urgente ? "text-sun motion-safe:animate-pulse" : ""}`}
        >
          {mm}:{ss}
        </p>
        <p className="text-[0.65rem] text-paper/60 sm:text-xs">para pagar</p>
      </div>
    </div>
  );
}

// Botón "Copiar" con confirmación breve
function Copiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [estado, setEstado] = useState<"" | "ok" | "error">("");
  useEffect(() => {
    if (!estado) return;
    const t = setTimeout(() => setEstado(""), 2000);
    return () => clearTimeout(t);
  }, [estado]);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard
          .writeText(texto)
          .then(() => setEstado("ok"))
          .catch(() => setEstado("error"))
      }
      aria-label={`Copiar ${etiqueta}`}
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${focus} ${
        estado === "ok"
          ? "bg-ink text-paper"
          : "ring-1 ring-ink/25 hover:bg-ink hover:text-paper"
      }`}
    >
      {estado === "ok"
        ? "✓ Copiado"
        : estado === "error"
          ? "No se pudo"
          : "Copiar"}
      <span aria-live="polite" className="sr-only">
        {estado === "ok" ? `${etiqueta} copiado` : ""}
      </span>
    </button>
  );
}

function Pin() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-sun"
    >
      <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

// Foto pequeña del plato (se carga al aparecer); sin foto, su inicial
function FotoPlato({
  producto,
}: {
  producto: { id_producto: string; nombre: string; imagen_url: string | null };
}) {
  const [rota, setRota] = useState(false);
  if (!producto.imagen_url || rota) {
    return (
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-full bg-sun/10 font-display text-lg text-sun"
      >
        {producto.nombre.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- imagen del API
    <img
      src={imagenProducto(producto.id_producto)}
      alt=""
      loading="lazy"
      decoding="async"
      width={48}
      height={48}
      onError={() => setRota(true)}
      className="size-12 shrink-0 rounded-full bg-mist/15 object-cover"
    />
  );
}

function IconoReloj() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function Estado({
  icono,
  titulo,
  texto,
  children,
}: {
  icono: React.ReactNode;
  titulo: string;
  texto: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="grid justify-items-center rounded-2xl border border-ink/15 px-6 py-12 text-center sm:px-10">
      {icono}
      <h2 className="mt-6 font-display text-3xl font-normal">{titulo}</h2>
      <p className="mt-3 max-w-md text-lg leading-relaxed text-ink/70">
        {texto}
      </p>
      {children}
    </section>
  );
}

function BotonPrimario({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex h-12 items-center rounded-full bg-ink px-6 font-medium text-paper transition-colors hover:bg-sun ${focus}`}
    >
      {children}
    </Link>
  );
}

function BotonSecundario({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex h-12 items-center rounded-full px-6 font-medium ring-1 ring-ink/30 transition-colors hover:bg-ink hover:text-paper ${focus}`}
    >
      {children}
    </Link>
  );
}

// useParams necesita un Suspense para que Next pueda pre-renderizar la ruta
export default function ConfirmacionPedidoPage() {
  return (
    <Suspense fallback={null}>
      <Pago />
    </Suspense>
  );
}
