import AdminServicios from "@/components/admin/AdminServicios";

export default function ServiciosAdminPage() {
  return <AdminServicios />;
}
// El panel se muestra tras validar la sesión en el cliente; no se puede
// prerenderizar para validar navegación instantánea (aviso solo de desarrollo).
export const instant = false;
