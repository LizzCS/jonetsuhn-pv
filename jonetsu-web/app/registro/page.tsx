import { redirect } from "next/navigation";

// Crear cuenta = entrar con un correo nuevo (te llega un código y luego
// escribes tus datos). Se conserva la ruta por enlaces viejos.
export default function RegistroPage() {
  redirect("/login");
}
