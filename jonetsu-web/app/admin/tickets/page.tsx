import AdminTickets from "@/components/admin/AdminTickets";

export default function TicketsAdminPage() {
  return <AdminTickets />;
}
// El panel se muestra tras validar la sesión en el cliente; no se puede
// prerenderizar para validar navegación instantánea (aviso solo de desarrollo).
export const instant = false;
