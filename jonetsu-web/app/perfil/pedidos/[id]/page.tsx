import { Suspense } from "react";
import PedidoDetalle from "@/components/perfil/PedidoDetalle";

export const metadata = { title: "Detalle del pedido - Jonetsu" };

// useParams necesita un Suspense para que Next pueda pre-renderizar la ruta
export default function PedidoDetallePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-hidden="true" />}>
      <PedidoDetalle />
    </Suspense>
  );
}
