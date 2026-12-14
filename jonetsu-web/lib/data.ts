// Tipos que usan los componentes. Los datos vienen del API (ver lib/api.ts):
// evento → Servicio, producto → Plato.

export type Servicio = {
  id: string;
  nombre: string;
  fecha: string; // "YYYY-MM-DD"
  descripcion: string; // lugar donde se hace y qué platos, breve
  imagenUrl?: string | null;
  horarios?: HorarioResumen[]; // vienen con GET /eventos
};

// Resumen de un horario para la tarjeta del servicio
export type HorarioResumen = {
  id: string;
  hora: string; // ya en 12 horas, ej. "12:00 pm"
  abierto: boolean;
  disponibles: number; // platos que aún se pueden pedir (sin contar bebidas)
  total: number;
};

export type Plato = {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  imagenUrl?: string | null;
  categoria?: string | null;
};

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

// "2026-11-20" -> "20 de noviembre" (sin Date, para que servidor y navegador den lo mismo)
export function formatFecha(iso: string) {
  const [, mes, dia] = iso.split("-");
  return `${Number(dia)} de ${MESES[Number(mes) - 1]}`;
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// "2026-12-17" -> { dia: "17", mes: "dic", semana: "jueves" } (sin zona horaria)
export function partesFecha(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return {
    dia: String(d),
    mes: MESES_CORTOS[m - 1],
    semana: DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()],
  };
}

// Pocos platos: 3 o menos, o menos del 20% del total
// Igual que en el API (MAX_PRODUCTOS_POR_PEDIDO): el admin no tiene tope
export const MAX_PRODUCTOS_POR_PEDIDO = 10;

export const quedanPocos = (disponibles: number, total: number) =>
  disponibles <= Math.max(3, total * 0.2);
