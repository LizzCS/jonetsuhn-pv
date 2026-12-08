import AdminUsuarios from "@/components/admin/AdminUsuarios";

export default function UsuariosAdminPage() {
  return <AdminUsuarios />;
}

// El panel se muestra tras validar la sesión en el cliente; no se puede
// prerenderizar para validar navegación instantánea (aviso solo de desarrollo).
export const instant = false;
