import { Suspense } from "react";
import { notFound } from "next/navigation";
import Horarios from "@/components/Horarios";
import { getEvento, ApiError } from "@/lib/api";

async function HorariosContenido({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Solo la petición va en el try: el JSX se arma afuera para que los errores
  // de renderizado lleguen al error boundary en vez de quedar atrapados aquí
  let evento: Awaited<ReturnType<typeof getEvento>> | null = null;
  try {
    evento = await getEvento(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  if (!evento) {
    notFound();
  }

  return <Horarios evento={evento} />;
}

export default function HorariosPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main style={{ padding: "40px" }}>
          Cargando horarios y platos disponibles...
        </main>
      }
    >
      <HorariosContenido params={params} />
    </Suspense>
  );
}
