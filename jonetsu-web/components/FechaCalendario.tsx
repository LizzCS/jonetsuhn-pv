// Fecha como hoja de calendario: "DIC / 17"
export default function FechaCalendario({
  mes,
  dia,
  className = "",
}: {
  mes: string;
  dia: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid w-16 overflow-hidden rounded-xl bg-paper text-center text-ink shadow-md ${className}`}
    >
      <span className="bg-sun py-0.5 text-xs font-medium tracking-wider text-paper uppercase">
        {mes}
      </span>
      <span className="py-1 font-display text-3xl leading-tight">{dia}</span>
    </span>
  );
}
