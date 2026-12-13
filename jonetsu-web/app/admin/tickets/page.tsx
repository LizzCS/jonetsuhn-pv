import { Suspense } from "react";
import AdminTickets from "@/components/admin/AdminTickets";

export default function TicketsAdminPage() {
  // AdminTickets lee ?q= de la dirección
  return (
    <Suspense>
      <AdminTickets />
    </Suspense>
  );
}
// El panel se muestra tras validar la sesión en el cliente; no se puede
// prerenderizar para validar navegación instantánea (aviso solo de desarrollo).
export const instant = false;
