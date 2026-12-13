import { redirect } from "next/navigation";

// Los pedidos ahora están en Mi perfil (todos entran con su correo).
// Se conserva la ruta por enlaces viejos.
export default function MisPedidosPage() {
  redirect("/perfil");
}
