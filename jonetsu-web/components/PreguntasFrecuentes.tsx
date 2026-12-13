import { PREGUNTAS_FRECUENTES } from "@/lib/contenido";

// Lista desplegable: se toca la pregunta y se abre la respuesta.
// Funciona sin JavaScript (<details>); la animación es solo CSS.
export default function PreguntasFrecuentes() {
  return (
    <div className="faq divide-y divide-ink/10 border-y border-ink/10 text-left">
      {PREGUNTAS_FRECUENTES.map(({ pregunta, respuesta }) => (
        <details key={pregunta} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium transition-colors hover:text-sun focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun [&::-webkit-details-marker]:hidden">
            {pregunta}
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full border border-current text-xl leading-none transition-transform duration-300 group-open:rotate-45 group-open:bg-sun group-open:text-paper group-open:border-sun"
            >
              +
            </span>
          </summary>
          <p className="pr-14 pb-6 leading-relaxed text-ink/70">{respuesta}</p>
        </details>
      ))}
    </div>
  );
}
