// Indicador pequeño: estos cupos se actualizan solos
export default function EnVivo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-xs text-ink/55 ${className}`}>
      <span aria-hidden="true" className="relative flex size-2">
        <span className="absolute inline-flex size-full rounded-full bg-sun opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-sun" />
      </span>
      Cupos en vivo
    </span>
  );
}
