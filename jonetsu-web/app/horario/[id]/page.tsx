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

  try {
    const evento = await getEvento(id);

    if (!evento) {
      notFound();
    }

    return <Horarios evento={evento} />;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    throw error;
  }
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
