type Props = {
  texto: string;
  retraso?: number; // ms antes de la primera letra
  paso?: number; // ms entre letras
  className?: string;
};

// Cada letra sube desde abajo de una "máscara" al cargar la página.
// Los lectores de pantalla leen la palabra completa, no letra por letra.
export default function LetrasMascara({ texto, retraso = 0, paso = 55, className = "" }: Props) {
  return (
    <span className={className}>
      <span className="sr-only">{texto}</span>
      {Array.from(texto).map((letra, i) => (
        <span key={i} aria-hidden="true" className="letra-mascara">
          <span
            className="letra"
            style={{ animationDelay: `${retraso + i * paso}ms` }}
          >
            {letra === " " ? " " : letra}
          </span>
        </span>
      ))}
    </span>
  );
}
