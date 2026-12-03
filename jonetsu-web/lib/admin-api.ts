import { api } from "@/lib/api";

export type CategoriaAdmin = {
  id_categoria: string;
  nombre: string;
};

export type ProductoAdmin = {
  id_producto: string;
  id_categoria: string;
  nombre: string;
  descripcion: string | null;
  precio: number | string;
  imagen_url: string | null;
  categoria: CategoriaAdmin;
};

export type EventoAdmin = {
  id_evento: string;
  nombre: string;
  descripcion: string | null;
  fecha: string;
  imagen_url: string | null;
};

export type HorarioAdmin = {
  id_horario: string;
  id_evento: string;
  hora: string;
  abierto: boolean;
};

export type CupoAdmin = {
  id_producto: string;
  nombre: string;
  cupo_total: number;
  ocupados: number;
  disponibles: number;
};

export type EstadoTicketAdmin =
  | "reservado"
  | "pago_en_revision"
  | "confirmado"
  | "entregado"
  | "cancelado";

export type TicketAdmin = {
  id_ticket: string;
  id_user: string;
  codigo_acceso: string;
  estado: EstadoTicketAdmin;
  total: number | string;
  created_at: string;
  expira_en: string;
  asistio: boolean;
  notas: string | null;
  user: { id_user: string; nombre: string; apellido: string };
  horario: {
    hora: string;
    evento: { id_evento: string; nombre: string; fecha: string };
  };
  items: {
    id_item: string;
    cantidad: number;
    precio_unitario: number | string;
    producto: { nombre: string };
  }[];
};

export type UsuarioAdmin = {
  id_user: string;
  nombre: string;
  apellido: string;
  email: string;
};

const URL_API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

const json = (method: "POST" | "PATCH", body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const imagenEvento = (id: string) => `${URL_API}/eventos/${id}/imagen`;
export const imagenProducto = (id: string) => `${URL_API}/productos/${id}/imagen`;

async function subirImagen(endpoint: string, archivo: File) {
  if (!/^(image\/jpeg|image\/png|image\/webp)$/.test(archivo.type)) {
    throw new Error("Selecciona una imagen JPG, PNG o WEBP.");
  }
  if (archivo.size > 5 * 1024 * 1024) {
    throw new Error("La imagen no puede superar los 5 MB.");
  }
  const body = new FormData();
  body.append("imagen", archivo);
  // api() detecta FormData y no añade Content-Type. El navegador genera el boundary.
  return api(endpoint, { method: "PATCH", body });
}

export const obtenerEventos = () =>
  api<EventoAdmin[]>("/eventos?incluir_pasados=true");
export const crearEvento = (datos: { nombre: string; descripcion: string; fecha: string }) =>
  api<EventoAdmin>("/eventos", json("POST", datos));
export const actualizarEvento = (
  id: string,
  datos: { nombre: string; descripcion: string; fecha?: string },
) => api<EventoAdmin>(`/eventos/${id}`, json("PATCH", datos));
export const eliminarEvento = (id: string) =>
  api(`/eventos/${id}`, { method: "DELETE" });
export const subirImagenEvento = (id: string, imagen: File) =>
  subirImagen(`/eventos/${id}/imagen`, imagen);

export const obtenerCategorias = () => api<CategoriaAdmin[]>("/categorias");
export const crearCategoria = (nombre: string) =>
  api<CategoriaAdmin>("/categorias", json("POST", { nombre }));
export const obtenerProductos = () => api<ProductoAdmin[]>("/productos");
export type DatosProducto = {
  id_categoria: string;
  nombre: string;
  descripcion: string;
  precio: number;
};
export const crearProducto = (datos: DatosProducto) =>
  api<ProductoAdmin>("/productos", json("POST", datos));
export const actualizarProducto = (id: string, datos: DatosProducto) =>
  api<ProductoAdmin>(`/productos/${id}`, json("PATCH", datos));
export const eliminarProducto = (id: string) =>
  api(`/productos/${id}`, { method: "DELETE" });
export const subirImagenProducto = (id: string, imagen: File) =>
  subirImagen(`/productos/${id}/imagen`, imagen);

export const obtenerHorarios = (eventoId: string) =>
  api<HorarioAdmin[]>(`/horarios?id_evento=${encodeURIComponent(eventoId)}`);
export const crearHorario = (id_evento: string, hora: string) =>
  api<HorarioAdmin>("/horarios", json("POST", { id_evento, hora, abierto: true }));
export const actualizarHorario = (id: string, datos: { abierto: boolean }) =>
  api<HorarioAdmin>(`/horarios/${id}`, json("PATCH", datos));
export const eliminarHorario = (id: string) =>
  api(`/horarios/${id}`, { method: "DELETE" });
export const obtenerCupos = (id: string) =>
  api<CupoAdmin[]>(`/horarios/${id}/productos`);
export const asignarCupo = (id: string, id_producto: string, cupo_total: number) =>
  api(`/horarios/${id}/productos`, json("POST", { id_producto, cupo_total }));
export const cambiarCupo = (id: string, id_producto: string, cupo_total: number) =>
  api(`/horarios/${id}/productos/${id_producto}`, json("PATCH", { cupo_total }));
export const quitarCupo = (id: string, id_producto: string) =>
  api(`/horarios/${id}/productos/${id_producto}`, { method: "DELETE" });

export const obtenerTickets = () => api<TicketAdmin[]>("/tickets");
export const obtenerUsuarios = () => api<UsuarioAdmin[]>("/users");