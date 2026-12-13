import AdminEnVivo from "@/components/admin/AdminEnVivo";

export default function EnVivoAdminPage() {
  return <AdminEnVivo />;
}
// El panel se muestra tras validar la sesión en el cliente; no se puede
// prerenderizar para validar navegación instantánea (aviso solo de desarrollo).
export const instant = false;
