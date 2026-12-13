// Cliente del API (jonetsu-api)
// La URL sale de NEXT_PUBLIC_API_URL en .env.local

import type { HorarioResumen, Plato, Servicio } from "./data";
import type { Sesion } from "./session";
import { formatHora, type EstadoTicket, type TicketResumen } from "./tickets";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// Error con el mensaje que manda el backend
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ---- Cliente HTTP genérico ----

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);

  // Agregar Content-Type solamente si hay body
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  // Si el API está apagado o reiniciándose, fetch falla sin respuesta
  // ("Failed to fetch"): se cambia por un mensaje que se entienda.
  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: "include",
      headers,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(
      0,
      "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo en un momento.",
    );
  }

  if (!response.ok) {
    let message = "Error en la solicitud";

    try {
      const error = await response.json();

      message = Array.isArray(error.message)
        ? error.message.join(", ")
        : (error.message ?? message);
    } catch {
      // Si el backend no devuelve JSON, usamos el mensaje genérico
    }

    throw new ApiError(response.status, message);
  }

  // Respuestas sin contenido (por ejemplo, DELETE con 204)
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// Alias para hacer las llamadas más cortas
export const api = apiFetch;

// ---- Respuestas del backend (campos como en Prisma; Decimal llega como string) ----

export type ProductoApi = {
  id_producto: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  precio: string | number;
  categoria?: { id_categoria: string; nombre: string } | null; // 👈 new
};

export type DisponibilidadApi = {
  id_producto: string;
  nombre: string;
  precio: string | number;
  imagen_url?: string | null;
  cupo_total: number;
  disponibles: number;
  categoria?: { nombre?: string } | string | null;
};

export type HorarioApi = {
  id_horario: string;
  hora: string;
  abierto: boolean;
  productos: DisponibilidadApi[];
};

export type EventoApi = {
  id_evento: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  fecha: string;
  horarios: HorarioApi[];
};

// URL pública de la imagen de un plato
export const imagenProducto = (id_producto: string) =>
  `${API_URL}/productos/${id_producto}/imagen`;

// ---- Adaptadores a los tipos que ya usan los componentes ----

export const soloFecha = (iso: string) => iso.slice(0, 10);
export const soloHora = (iso: string) => iso.slice(11, 16);
// Hora para mostrar, en formato de 12 horas: "1970-01-01T19:30:00Z" → "7:30 pm"
export const hora12 = (iso: string) => formatHora(soloHora(iso));

function aServicio(e: EventoApi): Servicio {
  return {
    id: e.id_evento,
    nombre: e.nombre,
    fecha: soloFecha(e.fecha),
    descripcion: e.descripcion ?? "",
    imagenUrl: e.imagen_url ? `${API_URL}/eventos/${e.id_evento}/imagen` : null,
    horarios: (e.horarios ?? []).map(aHorarioResumen),
  };
}

// Las bebidas no cuentan para "quedan X platos"
export const esBebida = (c: DisponibilidadApi["categoria"]) =>
  (typeof c === "string" ? c : (c?.nombre ?? "")).trim().toLowerCase().startsWith("bebida");

export function aHorarioResumen(h: HorarioApi): HorarioResumen {
  const platos = h.productos.filter((p) => !esBebida(p.categoria));
  return {
    id: h.id_horario,
    hora: hora12(h.hora),
    abierto: h.abierto,
    disponibles: platos.reduce((n, p) => n + p.disponibles, 0),
    total: platos.reduce((n, p) => n + p.cupo_total, 0),
  };
}

function aPlato(p: ProductoApi): Plato {
  return {
    id: p.id_producto,
    nombre: p.nombre,
    descripcion: p.descripcion ?? "",
    precio: Number(p.precio),
    imagenUrl: p.imagen_url
      ? `${API_URL}/productos/${p.id_producto}/imagen`
      : null,
    categoria: p.categoria?.nombre ?? null, // 👈 new
  };
}

// ---- Lecturas públicas ----

export async function getServicios(): Promise<Servicio[]> {
  const eventos = await api<EventoApi[]>("/eventos");
  return eventos.map(aServicio);
}

export async function getEvento(id: string): Promise<EventoApi> {
  return api<EventoApi>(`/eventos/${id}`);
}

export async function getPlatos(): Promise<Plato[]> {
  const productos = await api<ProductoApi[]>("/productos");
  return productos.map(aPlato);
}

// ---- Cuenta y sesión (la cookie httpOnly access_token la pone el API) ----

export type UsuarioApi = {
  id_user: string;
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  rol: "cliente" | "admin";
  con_password?: boolean; // solo GET /users/:id
};

type RespuestaCodigo = { message: string; email: string; minutos: number };

export type DatosPersonales = { nombre: string; apellido: string; telefono: string };

const post = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
});

// Datos que guardamos en sessionStorage para la UI
export function aSesion(u: UsuarioApi): Sesion {
  return {
    tipo: "cliente",
    id: u.id_user,
    rol: u.rol,
    nombre: u.nombre,
    apellido: u.apellido,
    email: u.email,
    telefono: u.telefono,
  };
}

// El login solo devuelve nombre y correo; pedimos el perfil completo
export async function login(
  email: string,
  password: string,
): Promise<UsuarioApi> {
  const r = await api<{ user: { id_user: string } }>(
    "/auth/login",
    post({ email, password }),
  );
  return api<UsuarioApi>(`/users/${r.user.id_user}`);
}

// ---- Entrar con el correo (sin contraseña) ----

// Paso 1: el API manda un código de 6 dígitos al correo
export function pedirCodigo(email: string) {
  return api<RespuestaCodigo>("/auth/codigo", post({ email }));
}

// Paso 2: con el código correcto se entra. Si el correo es nuevo, falta
// el paso 3 (sus datos) antes de tener sesión.
export function entrarConCodigo(email: string, codigo: string) {
  return api<{ nuevo: true; email: string } | { nuevo: false; user: UsuarioApi }>(
    "/auth/entrar",
    post({ email, codigo }),
  );
}

// Paso 3 (correo nuevo): nombre, apellido y teléfono; crea la cuenta
export async function completarDatos(datos: DatosPersonales) {
  return (await api<{ user: UsuarioApi }>("/auth/completar", post(datos))).user;
}

// Datos del perfil, con con_password
export function getUsuario(id: string) {
  return api<UsuarioApi>(`/users/${id}`);
}

// Cambia nombre/apellido/teléfono, o crea/cambia la contraseña
// (password_actual solo hace falta si ya tenía una)
export function actualizarMisDatos(
  id: string,
  cambios: Partial<DatosPersonales> & { password?: string; password_actual?: string },
) {
  return api<UsuarioApi>(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(cambios),
  });
}

export function logout() {
  return api<{ message: string }>("/auth/logout", { method: "POST" });
}

// ---- Historial de pedidos ----

type TicketApi = {
  id_ticket: string;
  codigo_acceso: string;
  estado: EstadoTicket;
  horario: {
    hora: string;
    evento: { id_evento: string; nombre: string; fecha: string; imagen_url: string | null };
  };
  items: {
    id_item: string;
    cantidad: number;
    precio_unitario: string | number;
    producto: { nombre: string };
  }[];
};

export async function getMisTickets(): Promise<TicketResumen[]> {
  // Solo los de la cuenta con sesión (también si es admin)
  const tickets = await api<TicketApi[]>("/tickets/mios");
  return tickets.map(aResumen);
}

function aResumen(t: TicketApi): TicketResumen {
  return {
    id: t.id_ticket,
    codigoAcceso: t.codigo_acceso,
    servicio: t.horario.evento.nombre,
    imagenUrl: imagenEvento(t.horario.evento),
    fecha: soloFecha(t.horario.evento.fecha),
    hora: soloHora(t.horario.hora),
    estado: t.estado,
    items: t.items.map((i) => ({
      id: i.id_item,
      nombre: i.producto.nombre,
      cantidad: i.cantidad,
      precioUnitario: Number(i.precio_unitario),
    })),
  };
}

export async function verificarSesion(): Promise<boolean> {
  try {
    await api("/auth/profile");
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return false;
    }

    throw error;
  }
}
// ===== Pegar al final de lib/api.ts =====
// Usa `api`, `post` y `EstadoTicket`, que ya existen en ese archivo.

// ---- Crear y consultar el ticket ----

export type CrearTicketPayload = {
  id_horario: string;
  items: { id_producto: string; cantidad: number }[];
  notas?: string;
};

// Lo que devuelve POST /tickets (ticket + items)
export type TicketCreado = {
  id_ticket: string;
  codigo_acceso: string;
  estado: EstadoTicket;
  expira_en: string;
  total: string | number;
};

export type TicketDetalleApi = {
  id_ticket: string;
  codigo_acceso: string;
  estado: EstadoTicket;
  expira_en: string;
  created_at: string;
  total: string | number;
  notas: string | null;
  horario: {
    id_horario: string;
    id_evento: string;
    hora: string;
    evento: {
      id_evento: string;
      nombre: string;
      fecha: string;
      imagen_url: string | null;
      descripcion: string | null;
    };
  };
  items: {
    id_item: string;
    cantidad: number;
    precio_unitario: string | number;
    producto: { id_producto: string; nombre: string; imagen_url: string | null };
  }[];
  pagos: {
    id_pago: string;
    estado: "pendiente" | "verificado" | "rechazado" | "reembolsado";
    comprobante_url: string | null;
    motivo_rechazo: string | null;
    created_at: string;
  }[];
};

// Foto del servicio (pública); null si el evento no tiene imagen
export const imagenEvento = (e: { id_evento: string; imagen_url: string | null }) =>
  e.imagen_url ? `${API_URL}/eventos/${e.id_evento}/imagen` : null;

// Imagen del comprobante: solo la ve el dueño del pedido o un admin (cookie)
export const comprobanteUrl = (id_pago: string) => `${API_URL}/pagos/${id_pago}/comprobante`;

// POST /tickets: reserva los cupos y arranca el plazo de pago
export function crearTicket(payload: CrearTicketPayload) {
  return api<TicketCreado>("/tickets", post(payload));
}

// GET /tickets/:id (solo el dueño o un admin)
export function getTicket(id: string) {
  return api<TicketDetalleApi>(`/tickets/${id}`);
}

// DELETE /tickets/:id: "Volver" desde el pago; libera los cupos al instante
export function retirarTicket(id: string) {
  return api<{ mensaje: string }>(`/tickets/${id}`, { method: "DELETE" });
}

export function subirComprobante(id_ticket: string, archivo: File) {
  const form = new FormData();
  form.append("id_ticket", id_ticket);
  form.append("comprobante", archivo);
  return api<unknown>("/pagos", { method: "POST", body: form });
}
