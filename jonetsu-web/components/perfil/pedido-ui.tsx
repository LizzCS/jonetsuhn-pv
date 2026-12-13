// Piezas compartidas entre "Mi perfil" y el detalle de un pedido
import { estadoLabel, type EstadoTicket } from "@/lib/tickets";

export const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";

const ESTILO: Record<EstadoTicket, string> = {
  reservado: "bg-sun/10 text-sun",
  pago_en_revision: "bg-mist/20 text-ink",
  confirmado: "bg-ink text-paper",
  entregado: "bg-ink/10 text-ink/70",
  cancelado: "bg-ink/5 text-ink/50 line-through",
};

export function EstadoPedido({ estado }: { estado: EstadoTicket }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap ${ESTILO[estado]}`}
    >
      {estado === "reservado" && (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      )}
      {estadoLabel[estado]}
    </span>
  );
}

// Fecha local "YYYY-MM-DD" (la de los servicios no lleva hora)
export function hoyISO() {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

// Un pedido es "próximo" si su servicio no ha pasado y sigue vigente
export function esProximo(p: { fecha: string; estado: EstadoTicket }, hoy: string) {
  return p.fecha >= hoy && p.estado !== "cancelado" && p.estado !== "entregado";
}
