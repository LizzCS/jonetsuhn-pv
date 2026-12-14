import AdminMenu from "@/components/admin/AdminMenu";

export default function MenuAdminPage() {
  return <AdminMenu />;
}
// El panel se muestra tras validar la sesión en el cliente; no se puede
// prerenderizar para validar navegación instantánea (aviso solo de desarrollo).
export const instant = false;
