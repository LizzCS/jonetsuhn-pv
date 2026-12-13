import { Suspense } from "react";
import AccesoForm from "@/components/AccesoForm";

export const metadata = { title: "Ingresar - Jonetsu" };

export default function LoginPage() {
  // Suspense: AccesoForm lee ?siguiente= de la URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <AccesoForm />
    </Suspense>
  );
}
