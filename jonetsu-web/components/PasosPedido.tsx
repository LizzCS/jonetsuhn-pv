// Pasos de la reserva sobre fondo oscuro: Horario → Platos → Pago
const PASOS = ["Horario", "Platos", "Pago"] as const;

export default function PasosPedido({
  actual,
  terminado = false,
  className = "",
}: {
  actual: (typeof PASOS)[number];
  terminado?: boolean; // el último paso también se marca como hecho
  className?: string;
}) {
  const indice = PASOS.indexOf(actual);
  return (
    <ol aria-label="Pasos" className={`flex flex-wrap items-center gap-2 text-sm ${className}`}>
      {PASOS.map((n, i) => {
        const hecho = i < indice || (terminado && i === indice);
        const esActual = i === indice && !terminado;
        return (
          <li key={n} className="flex items-center gap-2" aria-current={esActual ? "step" : undefined}>
            {i > 0 && <span aria-hidden="true" className="h-px w-6 bg-paper/30" />}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
                esActual
                  ? "bg-sun text-paper"
                  : hecho
                    ? "bg-paper/10 text-paper"
                    : "text-paper/50 ring-1 ring-paper/20"
              }`}
            >
              {hecho && <span aria-hidden="true">✓</span>}
              {n}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
