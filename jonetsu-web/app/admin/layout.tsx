import type { ReactNode } from "react";
import AdminShell from "@/components/admin/AdminShell";

export const metadata = { title: "Administración - Jonetsu" };

// El panel solo se muestra tras verificar en el cliente que la sesión es de admin,
// así que Next no puede prerenderizar sus páginas para validar navegación instantánea.
// Desactiva esa validación (solo afecta los avisos de desarrollo, no el funcionamiento).
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}