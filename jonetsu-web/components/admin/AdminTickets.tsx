"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  cancelarTicket, comprobantePago, entregarTicket, guardarNotasTicket, obtenerPagosTicket,
  obtenerTickets, obtenerUsuarios, reenviarCorreoTicket, verificarPago,
  type EstadoTicketAdmin, type PagoAdmin, type TicketAdmin, type UsuarioAdmin,
} from "@/lib/admin-api";
import { Aviso, EVENTO_POR_REVISAR, focus, boton, botonBorde, botonPeligro, campo, Encabezado, Filtros, Insignia, mensajeError, Vacio } from "./AdminUI";
import { hora12 } from "@/lib/api";

type Filtro = EstadoTicketAdmin | "activos" | "todos";

// Orden de urgencia: lo que requiere acción del admin va primero
const prioridad: Record<EstadoTicketAdmin, number> = {
  pago_en_revision: 0, reservado: 1, confirmado: 2, entregado: 3, cancelado: 4,
};
const esActivo = (e: EstadoTicketAdmin) => e !== "entregado" && e !== "cancelado";

const etiquetas: Record<EstadoTicketAdmin, string> = {
  reservado: "Esperando pago",
  pago_en_revision: "Pago por revisar",
  confirmado: "Confirmado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

const tonos: Record<EstadoTicketAdmin, "neutro" | "alerta" | "exito" | "oscuro"> = {
  reservado: "neutro",
  pago_en_revision: "alerta",
  confirmado: "exito",
  entregado: "oscuro",
  cancelado: "neutro",
};

const etiquetasPago: Record<PagoAdmin["estado"], string> = {
  pendiente: "Pendiente",
  verificado: "Aprobado",
  rechazado: "Rechazado",
  reembolsado: "Reembolsado",
};

// Mismas reglas que el API: acepta "k7m2qx9p", "K7M2 QX9P", "k7m2-qx9p"…
const CODIGO_FORMATO = /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/;
function normalizarCodigo(valor: string) {
  const limpio = valor.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return limpio.length === 8 ? `${limpio.slice(0, 4)}-${limpio.slice(4)}` : limpio;
}

function moneda(n: number | string) {
  return `L ${Number(n).toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type Avisar = (tipo: "ok" | "error", texto: string) => void;

export default function AdminTickets() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<Filtro>("activos");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [codigo, setCodigo] = useState("");
  const [entregando, setEntregando] = useState(false);

  const cargar = useCallback(async () => {
    const [t, u] = await Promise.allSettled([obtenerTickets(), obtenerUsuarios()]);
    if (t.status === "rejected") throw t.reason;
    setTickets(t.value);
    if (u.status === "fulfilled") setUsuarios(u.value);
  }, []);

  useEffect(() => {
    let vigente = true;
    Promise.allSettled([obtenerTickets(), obtenerUsuarios()])
      .then(([t, u]) => {
        if (!vigente) return;
        if (t.status === "rejected") { setError(mensajeError(t.reason, "No se pudieron cargar los pedidos.")); return; }
        setTickets(t.value);
        if (u.status === "fulfilled") setUsuarios(u.value);
      })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  const avisar: Avisar = useCallback((tipo, texto) => {
    if (tipo === "ok") { setMensaje(texto); setError(""); }
    else { setError(texto); setMensaje(""); }
  }, []);

  async function actualizar() {
    setCargando(true); setError("");
    try { await cargar(); }
    catch (e) { setError(mensajeError(e, "No se pudieron actualizar los pedidos.")); }
    finally { setCargando(false); }
  }

  async function entregar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalizado = normalizarCodigo(codigo);
    if (!normalizado) return;
    setError(""); setMensaje("");
    if (!CODIGO_FORMATO.test(normalizado)) {
      setError("Ese código no es válido. Tiene 8 letras y números (por ejemplo K7M2-QX9P) y nunca usa 0, 1, I, L ni O.");
      return;
    }
    setEntregando(true);
    try {
      await entregarTicket(normalizado);
      // Dice a quién y qué entregar, con los datos que ya tiene la lista
      const t = tickets.find((x) => x.codigo_acceso === normalizado);
      const platos = t?.items.map((i) => `${i.cantidad} × ${i.producto.nombre}`).join(", ");
      setMensaje(t
        ? `Pedido ${normalizado} entregado a ${t.user?.nombre ?? ""} ${t.user?.apellido ?? ""}: ${platos}.`
        : `Pedido ${normalizado} entregado.`);
      setCodigo("");
      await cargar();
    } catch (err) {
      setError(mensajeError(err, "No se pudo entregar el pedido."));
    } finally {
      setEntregando(false);
    }
  }

  // Mantiene al día el contador rojo de la pestaña Pedidos
  useEffect(() => {
    if (cargando && tickets.length === 0) return;
    const total = tickets.filter((t) => t.estado === "pago_en_revision").length;
    window.dispatchEvent(new CustomEvent(EVENTO_POR_REVISAR, { detail: total }));
  }, [tickets, cargando]);

  const usuariosPorId = useMemo(() => new Map(usuarios.map((u) => [u.id_user, u])), [usuarios]);
  const conteo = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of tickets) c[t.estado] = (c[t.estado] ?? 0) + 1;
    return c;
  }, [tickets]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase();
    return tickets.filter((t) => {
      const u = usuariosPorId.get(t.id_user);
      const texto = [t.codigo_acceso, t.user?.nombre, t.user?.apellido, u?.email, u?.telefono, t.horario?.evento?.nombre]
        .join(" ").toLocaleLowerCase();
      const pasa = estado === "todos" || (estado === "activos" ? esActivo(t.estado) : t.estado === estado);
      return pasa && texto.includes(q);
    }).sort((a, b) =>
      prioridad[a.estado] - prioridad[b.estado]
      || (a.horario?.evento?.fecha ?? "").localeCompare(b.horario?.evento?.fecha ?? "")
      || (a.horario?.hora ?? "").localeCompare(b.horario?.hora ?? ""));
  }, [tickets, usuariosPorId, busqueda, estado]);

  return (
    <section className="grid gap-6">
      <Encabezado titulo="Pedidos" descripcion="Revisa comprobantes de pago, entrega pedidos con su código y da seguimiento a cada reservación.">
        <button type="button" className={botonBorde} disabled={cargando} onClick={actualizar}>{cargando ? "Actualizando…" : "↻ Actualizar"}</button>
      </Encabezado>

      <form onSubmit={entregar} className="grid gap-3 rounded-2xl bg-ink p-5 text-paper sm:grid-cols-[1fr_auto] sm:items-end sm:p-6">
        <label className="grid gap-2 text-sm font-medium">
          Entregar pedido con el código del cliente
          <input
            className={`${campo} font-mono uppercase tracking-widest text-ink`}
            placeholder="K7M2-QX9P"
            autoComplete="off"
            spellCheck={false}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
          />
        </label>
        <button className="rounded-full bg-sun px-6 py-3 text-sm font-medium text-paper transition hover:bg-sun/85 disabled:opacity-60" disabled={entregando || !codigo.trim()}>
          {entregando ? "Validando…" : "Validar y entregar"}
        </button>
      </form>

      {error && <Aviso onCerrar={() => setError("")}>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok" onCerrar={() => setMensaje("")}>{mensaje}</Aviso>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filtros etiqueta="Filtrar por estado" valor={estado} onCambio={setEstado} opciones={[
          { id: "activos", nombre: "Por atender", total: tickets.filter((t) => esActivo(t.estado)).length },
          ...(Object.keys(etiquetas) as EstadoTicketAdmin[]).map((clave) => ({
            id: clave, nombre: etiquetas[clave], total: conteo[clave] ?? 0, resaltar: clave === "pago_en_revision" && !!conteo[clave],
          })),
          { id: "todos", nombre: "Todos", total: tickets.length },
        ]} />
        <input type="search" aria-label="Buscar pedidos" className={`${campo} sm:max-w-xs`} placeholder="Nombre, correo, código…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>

      {cargando && tickets.length === 0 ? <p role="status">Cargando pedidos…</p> : filtrados.length === 0 ? (
        <Vacio>{busqueda ? "Ningún pedido coincide con la búsqueda." : estado === "activos" ? "¡Todo al día! No hay pedidos pendientes de atender." : "No hay pedidos en este estado."}</Vacio>
      ) : (
        <div className="grid gap-3">
          {filtrados.map((t) => (
            <TicketFila key={t.id_ticket} ticket={t} usuario={usuariosPorId.get(t.id_user)} avisar={avisar} recargar={cargar} />
          ))}
        </div>
      )}
    </section>
  );
}

function TicketFila({ ticket: t, usuario, avisar, recargar }: {
  ticket: TicketAdmin;
  usuario?: UsuarioAdmin;
  avisar: Avisar;
  recargar: () => Promise<void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pagos, setPagos] = useState<PagoAdmin[] | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [rechazando, setRechazando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [notas, setNotas] = useState(t.notas ?? "");
  const cerrado = t.estado === "entregado" || t.estado === "cancelado";

  // Los pagos se piden solo al abrir el pedido
  useEffect(() => {
    if (!abierto || pagos !== null) return;
    let vigente = true;
    obtenerPagosTicket(t.id_ticket)
      .then((p) => { if (vigente) setPagos(p); })
      .catch(() => { if (vigente) setPagos([]); });
    return () => { vigente = false; };
  }, [abierto, pagos, t.id_ticket]);

  async function ejecutar(accion: () => Promise<unknown>, exito: string) {
    setTrabajando(true);
    try {
      await accion();
      setPagos(null);
      await recargar();
      avisar("ok", exito);
      return true;
    } catch (e) {
      avisar("error", mensajeError(e, "No se pudo completar la acción."));
      return false;
    } finally {
      setTrabajando(false);
    }
  }

  async function rechazar(e: FormEvent<HTMLFormElement>, id_pago: string) {
    e.preventDefault();
    if (await ejecutar(() => verificarPago(id_pago, "rechazado", motivo.trim()), `Pago de ${t.codigo_acceso} rechazado. Se avisó al cliente.`)) {
      setRechazando(null); setMotivo("");
    }
  }

  const pendiente = pagos?.find((p) => p.estado === "pendiente");
  const [ampliado, setAmpliado] = useState<string | null>(null);

  // Esc cierra la foto ampliada
  useEffect(() => {
    if (!ampliado) return;
    const alTeclear = (e: KeyboardEvent) => { if (e.key === "Escape") setAmpliado(null); };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [ampliado]);

  return (
    <details open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}
      className={`group rounded-2xl border p-5 open:bg-mist/5 ${t.estado === "pago_en_revision" ? "border-sun/40" : "border-ink/15"}`}>
      <summary className="grid cursor-pointer list-none gap-3 sm:grid-cols-[1.2fr_1fr_auto] sm:items-center [&::-webkit-details-marker]:hidden">
        <div>
          <p className="font-mono text-lg tracking-wider">{t.codigo_acceso}</p>
          <p className="mt-1 text-sm font-medium">{t.user?.nombre} {t.user?.apellido}</p>
          <p className="text-sm text-ink/60">{usuario?.email ?? "Correo no disponible"}{usuario?.telefono ? ` · ${usuario.telefono}` : ""}</p>
        </div>
        <div className="text-sm text-ink/70">
          <p className="font-medium text-ink">{t.horario?.evento?.nombre ?? "Servicio"}</p>
          <p>{t.horario?.evento?.fecha?.slice(0, 10)} · {t.horario?.hora ? hora12(t.horario.hora) : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          <Insignia tono={tonos[t.estado]}>{etiquetas[t.estado]}</Insignia>
          <strong>{moneda(t.total)}</strong>
          <span aria-hidden="true" className="text-xl transition group-open:rotate-180">⌄</span>
        </div>
      </summary>

      <div className="mt-5 grid gap-6 border-t border-ink/15 pt-5 text-sm lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <div>
            <h3 className="mb-2 font-medium">Productos</h3>
            <ul className="grid gap-1.5">
              {t.items.map((i) => (
                <li key={i.id_item} className="flex justify-between gap-3">
                  <span>{i.cantidad} × {i.producto.nombre}</span>
                  <span>{moneda(Number(i.precio_unitario) * i.cantidad)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-3 border-t border-ink/10 pt-1.5 font-medium"><span>Total</span><span>{moneda(t.total)}</span></li>
            </ul>
          </div>
          <p className="text-ink/60">Registrado el {new Date(t.created_at).toLocaleString("es-HN", { hour12: true })}{t.estado === "reservado" ? ` · El plazo de pago vence ${new Date(t.expira_en).toLocaleString("es-HN", { hour12: true })}` : ""}</p>

          {!cerrado ? (
            <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void ejecutar(() => guardarNotasTicket(t.id_ticket, notas), "Notas guardadas."); }}>
              <label className="grid gap-2 font-medium">Notas internas
                <textarea className={`${campo} min-h-20 resize-y`} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej.: alergia al maní, llega tarde…" />
              </label>
              {notas !== (t.notas ?? "") && <button className={`${botonBorde} w-fit`} disabled={trabajando}>Guardar notas</button>}
            </form>
          ) : t.notas ? <p><span className="font-medium">Notas:</span> {t.notas}</p> : null}
        </div>

        <div className="grid content-start gap-4">
          <h3 className="font-medium">Pago</h3>
          {pagos === null ? <p className="text-ink/60">Cargando pagos…</p> : pagos.length === 0 ? (
            <p className="text-ink/60">{t.estado === "reservado" ? "El cliente aún no ha subido su comprobante." : "Sin pagos registrados."}</p>
          ) : (
            <ul className="grid gap-3">
              {pagos.map((p) => (
                <li key={p.id_pago} className="grid gap-3 rounded-xl border border-ink/10 bg-paper p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{moneda(p.monto)} · {p.metodo}</span>
                    <Insignia tono={p.estado === "pendiente" ? "alerta" : p.estado === "verificado" ? "exito" : "neutro"}>{etiquetasPago[p.estado]}</Insignia>
                  </div>
                  {p.motivo_rechazo && <p className="text-ink/60">Motivo: {p.motivo_rechazo}</p>}
                  {p.comprobante_url && (
                    <div className="grid gap-2">
                      <button type="button" onClick={() => setAmpliado(comprobantePago(p.id_pago))} title="Ver el comprobante en grande"
                        className={`group/foto relative block overflow-hidden rounded-lg border border-ink/10 bg-mist/10 ${focus}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- imagen protegida por cookie del API */}
                        <img src={comprobantePago(p.id_pago)} alt={`Comprobante del pedido ${t.codigo_acceso}`} className="max-h-[28rem] w-full object-contain" />
                        <span className="absolute bottom-2 right-2 rounded-full bg-ink/80 px-3 py-1 text-xs text-paper">🔍 Ver en grande</span>
                      </button>
                      <a href={comprobantePago(p.id_pago)} target="_blank" rel="noreferrer" className="w-fit text-xs text-ink/60 underline">Abrir en otra pestaña</a>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {pendiente && (
            rechazando === pendiente.id_pago ? (
              <form className="grid gap-2" onSubmit={(e) => rechazar(e, pendiente.id_pago)}>
                <label className="grid gap-2 font-medium">¿Por qué se rechaza? (el cliente lo verá)
                  <textarea autoFocus required maxLength={300} className={`${campo} min-h-20`} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: el monto no coincide con el total" />
                </label>
                <div className="flex gap-2">
                  <button className={botonPeligro} disabled={trabajando || !motivo.trim()}>Confirmar rechazo</button>
                  <button type="button" className={botonBorde} onClick={() => { setRechazando(null); setMotivo(""); }}>Volver</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" className={boton} disabled={trabajando}
                  onClick={() => ejecutar(() => verificarPago(pendiente.id_pago, "verificado"), `Pago de ${t.codigo_acceso} aprobado. El pedido quedó confirmado.`)}>
                  ✓ Aprobar pago
                </button>
                <button type="button" className={botonPeligro} disabled={trabajando} onClick={() => setRechazando(pendiente.id_pago)}>Rechazar</button>
              </div>
            )
          )}

          <div className="flex flex-wrap gap-2 border-t border-ink/10 pt-4">
            {t.estado === "confirmado" && (
              <button type="button" className={botonBorde} disabled={trabajando}
                onClick={() => ejecutar(() => reenviarCorreoTicket(t.id_ticket), `Se reenvió el código a ${usuario?.email ?? "el cliente"}.`)}>
                Reenviar código por correo
              </button>
            )}
            {t.estado === "reservado" && (
              <button type="button" className={botonPeligro} disabled={trabajando}
                onClick={() => { if (window.confirm(`¿Cancelar el pedido ${t.codigo_acceso}? Se liberarán sus cupos.`)) void ejecutar(() => cancelarTicket(t.id_ticket), `Pedido ${t.codigo_acceso} cancelado.`); }}>
                Cancelar pedido
              </button>
            )}
          </div>
        </div>
      </div>

      {ampliado && (
        <div role="dialog" aria-modal="true" aria-label={`Comprobante del pedido ${t.codigo_acceso}`}
          className="fixed inset-0 z-50 grid place-items-center bg-ink/85 p-4" onClick={() => setAmpliado(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen protegida por cookie del API */}
          <img src={ampliado} alt={`Comprobante del pedido ${t.codigo_acceso}`} className="max-h-[85vh] max-w-full rounded-lg bg-paper object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
          <div className="absolute right-4 top-4 flex gap-2">
            <a href={ampliado} target="_blank" rel="noreferrer" className="rounded-full bg-paper px-4 py-2 text-sm font-medium" onClick={(e) => e.stopPropagation()}>Abrir en otra pestaña</a>
            <button type="button" autoFocus className="rounded-full bg-paper px-4 py-2 text-sm font-medium" onClick={() => setAmpliado(null)}>Cerrar ✕</button>
          </div>
          <p className="absolute bottom-4 px-4 text-center text-sm text-paper/80">{t.codigo_acceso} · Total del pedido {moneda(t.total)} · Esc o clic afuera para cerrar</p>
        </div>
      )}
    </details>
  );
}
