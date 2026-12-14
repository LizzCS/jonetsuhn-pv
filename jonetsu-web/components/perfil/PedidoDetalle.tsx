"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ImageSlot from "../ImageSlot";
import { EstadoPedido, focus } from "./pedido-ui";
import { cerrarSesion } from "@/lib/session";
import { formatFecha } from "@/lib/data";
import { conSiguiente } from "@/lib/formularios";
import {
  ApiError,
  comprobanteUrl,
  getTicket,
  imagenEvento,
  soloFecha,
  soloHora,
  type TicketDetalleApi,
} from "@/lib/api";
import { formatHora, type EstadoTicket } from "@/lib/tickets";

const PASOS = ["Reservado", "Pago en revisión", "Confirmado", "Entregado"];
const PASO: Record<EstadoTicket, number> = {
  reservado: 0,
  pago_en_revision: 1,
  confirmado: 2,
  entregado: 3,
  cancelado: -1,
};

const dinero = (n: number) => `L ${n.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PedidoDetalle() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [ticket, setTicket] = useState<TicketDetalleApi | null>(null);
  const [error, setError] = useState("");
  const [fotoRota, setFotoRota] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  // Se pide solo este pedido, al abrir la página (el API valida que sea tuyo)
  useEffect(() => {
    let vigente = true;
    getTicket(id)
      .then((t) => vigente && setTicket(t))
      .catch((e: unknown) => {
        if (!vigente) return;
        if (e instanceof ApiError && e.status === 401) {
          cerrarSesion();
          router.replace(conSiguiente("/login", `/perfil/pedidos/${id}`));
          return;
        }
        // 403 y 404 se ven igual: no revelamos si el pedido existe
        setError(
          e instanceof ApiError && (e.status === 403 || e.status === 404 || e.status === 400)
            ? "No encontramos este pedido en tu cuenta."
            : "No pudimos cargar el pedido. Intenta de nuevo más tarde.",
        );
      });
    return () => {
      vigente = false;
    };
  }, [id, router]);

  const volver = (
    <Link
      href="/perfil"
      className={`inline-flex items-center gap-2 text-base text-ink/60 transition-colors hover:text-ink ${focus}`}
    >
      <span aria-hidden="true">←</span> Mi perfil
    </Link>
  );

  if (error) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
        {volver}
        <p role="alert" className="mt-10 text-lg text-sun">
          {error}
        </p>
      </section>
    );
  }

  if (!ticket) {
    return (
      <section aria-label="Cargando pedido" className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
        {volver}
        <div className="mt-8 aspect-[16/7] rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
        <div className="mt-8 h-32 rounded-2xl bg-mist/10 motion-safe:animate-pulse" />
      </section>
    );
  }

  const evento = ticket.horario.evento;
  const pagos = [...ticket.pagos].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const ultimo = pagos[0];
  const enRevision = pagos.some((p) => p.estado === "pendiente");
  const rechazado = ultimo?.estado === "rechazado";
  const cancelado = ticket.estado === "cancelado";
  // Con el comprobante enviado, el pedido ya está "en revisión" aunque el
  // ticket siga como reservado
  const paso = Math.max(PASO[ticket.estado], enRevision ? 1 : 0);
  const estadoVisible: EstadoTicket =
    ticket.estado === "reservado" && enRevision ? "pago_en_revision" : ticket.estado;
  const faltaPago = ticket.estado === "reservado" && !enRevision;
  const conFoto = pagos.find((p) => p.comprobante_url);
  const foto = conFoto && !fotoRota ? comprobanteUrl(conFoto.id_pago) : null;

  return (
    <section className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      {volver}

      {/* Servicio */}
      <div className="relative mt-8 overflow-hidden rounded-2xl">
        <ImageSlot
          src={imagenEvento(evento)}
          alt={evento.nombre}
          className="aspect-[16/9] rounded-none sm:aspect-[16/7]"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 to-transparent p-6 pt-20 text-paper sm:p-8 sm:pt-24">
          <h1 className="font-display text-[clamp(1.75rem,5vw,2.75rem)] leading-tight font-normal">
            {evento.nombre}
          </h1>
          <p className="mt-1 text-base text-paper/85 sm:text-lg">
            {formatFecha(soloFecha(evento.fecha))}, {formatHora(soloHora(ticket.horario.hora))}
          </p>
        </div>
      </div>

      {/* Código y estado */}
      <div className="mt-8 flex flex-wrap items-end justify-between gap-6 rounded-2xl bg-mist/10 p-6 sm:p-8">
        <div>
          <p className="text-sm text-ink/60">Código para recoger</p>
          <p className="font-display text-4xl tracking-[0.2em] sm:text-5xl">{ticket.codigo_acceso}</p>
          <p className="mt-2 text-sm text-ink/60">Muéstralo cuando llegues por tu pedido.</p>
        </div>
        <EstadoPedido estado={estadoVisible} />
      </div>

      {cancelado ? (
        <p className="mt-6 rounded-xl border border-ink/15 px-5 py-4 text-base text-ink/70">
          Este pedido fue cancelado. Si crees que es un error, escríbenos por WhatsApp.
        </p>
      ) : (
        <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Avance del pedido">
          {PASOS.map((nombre, i) => {
            const hecho = i <= paso;
            return (
              <li key={nombre} aria-current={i === paso ? "step" : undefined} className="grid gap-2">
                <span className={`h-1.5 rounded-full ${hecho ? "bg-sun" : "bg-ink/10"}`} />
                <span className={`text-xs sm:text-sm ${i === paso ? "font-medium text-ink" : hecho ? "text-ink/70" : "text-ink/40"}`}>
                  {nombre}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* Avisos de pago */}
      {rechazado && !cancelado && (
        <div role="alert" className="mt-8 rounded-xl bg-sun/10 px-5 py-4 text-base text-sun">
          <p className="font-medium">Tu comprobante fue rechazado.</p>
          {ultimo.motivo_rechazo && <p className="mt-1">Motivo: {ultimo.motivo_rechazo}</p>}
        </div>
      )}
      {faltaPago && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sun/30 px-5 py-4">
          <p className="text-base">
            {rechazado ? "Sube un comprobante nuevo para confirmar tu pedido." : "Falta tu comprobante de pago."}
          </p>
          <Link
            href={`/confirmacion-pedido/${ticket.id_ticket}`}
            className={`rounded-full bg-sun px-5 py-2.5 text-base font-medium text-paper transition-colors hover:bg-ink ${focus}`}
          >
            Subir comprobante
          </Link>
        </div>
      )}

      {/* Lo que pediste */}
      <h2 className="mt-14 font-display text-2xl font-normal">Tu pedido</h2>
      <ul className="mt-5 grid gap-3 text-base">
        {ticket.items.map((i) => (
          <li key={i.id_item} className="flex justify-between gap-4">
            <span>
              <span className="text-ink/60">{i.cantidad} ×</span> {i.producto.nombre}
            </span>
            <span className="whitespace-nowrap">{dinero(i.cantidad * Number(i.precio_unitario))}</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 flex justify-between border-t border-ink/15 pt-5 text-lg font-medium">
        <span>Total</span>
        <span>{dinero(Number(ticket.total))}</span>
      </p>
      {ticket.notas && (
        <p className="mt-6 rounded-xl bg-mist/10 px-5 py-4 text-base text-ink/70">
          <span className="font-medium text-ink">Notas:</span> {ticket.notas}
        </p>
      )}

      {/* Comprobante: la imagen solo se descarga si existe y al llegar a ella */}
      {foto && (
        <>
          <h2 className="mt-14 font-display text-2xl font-normal">Tu comprobante</h2>
          <button
            type="button"
            onClick={() => dialogo.current?.showModal()}
            className={`group mt-5 block w-40 overflow-hidden rounded-xl border border-ink/15 bg-mist/10 sm:w-48 ${focus}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen protegida por cookie del API */}
            <img
              src={foto}
              alt="Comprobante de pago"
              loading="lazy"
              decoding="async"
              onError={() => setFotoRota(true)}
              className="aspect-[3/4] w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
            />
            <span className="block py-2 text-sm text-ink/60 group-hover:text-ink">Toca para ampliar</span>
          </button>
          <dialog
            ref={dialogo}
            onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
            className="m-auto max-h-[90vh] max-w-[min(90vw,40rem)] rounded-2xl bg-paper p-0 backdrop:bg-ink/80"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen protegida por cookie del API */}
            <img src={foto} alt="Comprobante de pago en grande" className="max-h-[80vh] w-full object-contain" />
            <form method="dialog" className="flex justify-end p-3">
              <button className={`rounded-full bg-ink px-5 py-2 text-sm font-medium text-paper ${focus}`}>
                Cerrar
              </button>
            </form>
          </dialog>
        </>
      )}
    </section>
  );
}
