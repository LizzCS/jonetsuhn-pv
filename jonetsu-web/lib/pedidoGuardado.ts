// Selección del pedido guardada mientras la persona inicia sesión o entra
// como invitado (sessionStorage: solo vive en esta pestaña). Guarda ids y
// cantidades, nunca datos personales; al volver se valida contra los cupos
// reales del horario, porque mientras tanto otras personas pudieron reservar.

type Guardado = { cantidades: Record<string, number>; notas: string };

const clave = (id_horario: string) => `jonetsu-pedido:${id_horario}`;

export function guardarPedido(id_horario: string, datos: Guardado) {
  try {
    window.sessionStorage.setItem(clave(id_horario), JSON.stringify(datos));
  } catch {
    // sin almacenamiento: al volver se empieza de cero
  }
}

// Lee y borra (se usa una sola vez)
export function recuperarPedido(id_horario: string): Guardado | null {
  try {
    const raw = window.sessionStorage.getItem(clave(id_horario));
    window.sessionStorage.removeItem(clave(id_horario));
    if (!raw) return null;
    const datos = JSON.parse(raw) as Partial<Guardado>;
    const cantidades: Record<string, number> = {};
    for (const [id, n] of Object.entries(datos.cantidades ?? {})) {
      if (Number.isInteger(n) && n > 0) cantidades[id] = n;
    }
    return { cantidades, notas: typeof datos.notas === "string" ? datos.notas.slice(0, 500) : "" };
  } catch {
    return null;
  }
}

// Ajusta lo pedido a lo que de verdad queda. Devuelve los avisos para
// explicarle a la persona qué cambió.
export function ajustarACupos(
  deseadas: Record<string, number>,
  productos: { id_producto: string; nombre: string; disponibles: number }[],
) {
  const nuevas: Record<string, number> = {};
  const avisos: string[] = [];
  for (const [id, cant] of Object.entries(deseadas)) {
    if (cant <= 0) continue;
    const p = productos.find((x) => x.id_producto === id);
    if (!p || p.disponibles <= 0) {
      avisos.push(`${p?.nombre ?? "Un plato"} se agotó`);
      continue;
    }
    if (cant > p.disponibles) {
      avisos.push(`${p.nombre}: solo quedan ${p.disponibles}`);
    }
    nuevas[id] = Math.min(cant, p.disponibles);
  }
  return { nuevas, avisos };
}

// ---- Reserva hecha desde esta pestaña y todavía sin pagar ----
// Si la persona confirma y luego regresa con "atrás", al volver a /pedido se
// retira esa reserva (DELETE /tickets/:id) para no apartar cupos dos veces.
// El API solo deja retirar al dueño, y solo pedidos reservados sin pagos.

export type Pendiente = { id_ticket: string; cantidades: Record<string, number>; notas: string };

const clavePendiente = (id_horario: string) => `jonetsu-reserva:${id_horario}`;

export function guardarPendiente(id_horario: string, datos: Pendiente) {
  try {
    window.sessionStorage.setItem(clavePendiente(id_horario), JSON.stringify(datos));
  } catch {
    // sin almacenamiento: no se puede liberar al volver
  }
}

// Ya se pagó (o se mandó el comprobante): no se debe retirar
export function olvidarPendiente(id_horario: string) {
  try {
    window.sessionStorage.removeItem(clavePendiente(id_horario));
  } catch {
    // nada que borrar
  }
}

// Lee y borra
export function tomarPendiente(id_horario: string): Pendiente | null {
  try {
    const raw = window.sessionStorage.getItem(clavePendiente(id_horario));
    window.sessionStorage.removeItem(clavePendiente(id_horario));
    if (!raw) return null;
    const datos = JSON.parse(raw) as Partial<Pendiente>;
    if (typeof datos.id_ticket !== "string") return null;
    const cantidades: Record<string, number> = {};
    for (const [id, n] of Object.entries(datos.cantidades ?? {})) {
      if (Number.isInteger(n) && n > 0) cantidades[id] = n;
    }
    return {
      id_ticket: datos.id_ticket,
      cantidades,
      notas: typeof datos.notas === "string" ? datos.notas.slice(0, 500) : "",
    };
  } catch {
    return null;
  }
}
