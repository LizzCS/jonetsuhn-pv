// Ayudas compartidas por los formularios de acceso (login, invitado, registro)

// El API pide el teléfono como "+" y de 8 a 15 dígitos (ej. +50494680759).
// La gente lo escribe como "9468-0759" o "+504 9468 0759": se normaliza aquí.
// Devuelve null si no se puede interpretar.
export function normalizarTelefono(texto: string): string | null {
  const conMas = texto.trim().startsWith("+");
  const digitos = texto.replace(/\D/g, "");
  let numero = digitos;
  if (!conMas && digitos.length === 8) numero = `504${digitos}`; // número de Honduras
  return /^\d{8,15}$/.test(numero) ? `+${numero}` : null;
}

export const ERROR_TELEFONO =
  "Escribe un número de teléfono válido, por ejemplo 9468-0759 o +504 9468-0759.";

// Página a la que se vuelve después de entrar (?siguiente=/horario/…).
// Solo se aceptan rutas de este sitio, para no redirigir a otra página.
export function destinoSeguro(valor: string | null | undefined): string | null {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//") || valor.startsWith("/\\")) {
    return null;
  }
  return valor;
}

// Enlace a /login (o /registro) que regresa a "destino" al terminar
export function conSiguiente(ruta: "/login" | "/registro", destino: string | null) {
  return destino ? `${ruta}?siguiente=${encodeURIComponent(destino)}` : ruta;
}
