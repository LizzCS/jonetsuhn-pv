import { Suspense } from "react";
import RegistroForm from "@/components/RegistroForm";

export const metadata = { title: "Crear cuenta - Jonetsu" };

export default function RegistroPage() {
  // Suspense: RegistroForm lee ?siguiente= de la URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <RegistroForm />
    </Suspense>
  );
}
