type Props = {
  texto: string;
  retraso?: number; // ms antes de la primera letra
  paso?: number; // ms entre letras
  className?: string;
};

// Cada letra sube desde abajo de una "máscara" al cargar la página.
// Los lectores de pantalla leen la palabra completa, no letra por letra.
// Las letras van agrupadas por palabra: en pantallas angostas la línea solo
// se corta entre palabras ("Aurora / Cafe"), nunca a media palabra ("Caf / e").
export default function LetrasMascara({ texto, retraso = 0, paso = 55, className = "" }: Props) {
  let i = 0; // posición de la letra en todo el texto, para el retraso
  const palabras = texto.split(" ");
  return (
    <span className={className}>
      <span className="sr-only">{texto}</span>
      {palabras.map((palabra, p) => {
        const letras = Array.from(palabra).map((letra) => {
          const n = i++;
          return (
            <span key={n} aria-hidden="true" className="letra-mascara">
              <span className="letra" style={{ animationDelay: `${retraso + n * paso}ms` }}>
                {letra}
              </span>
            </span>
          );
        });
        i++; // el espacio también cuenta en el ritmo de la animación
        return (
          <span key={p}>
            {p > 0 && <span aria-hidden="true"> </span>}
            <span aria-hidden="true" className="inline-block whitespace-nowrap">{letras}</span>
          </span>
        );
      })}
    </span>
  );
}
