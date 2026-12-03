"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { obtenerTickets, obtenerUsuarios, type TicketAdmin, type UsuarioAdmin, type EstadoTicketAdmin } from "@/lib/admin-api";
import { Aviso, botonBorde, campo } from "./AdminUI";

const etiquetas: Record<EstadoTicketAdmin, string> = {
  reservado: "Reservado",
  pago_en_revision: "Pago en revisión",
  confirmado: "Confirmado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

function moneda(n: number | string) {
  return `L ${Number(n).toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function AdminTickets() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const [resTickets, resUsuarios] = await Promise.allSettled([obtenerTickets(), obtenerUsuarios()]);
    if (resTickets.status === "rejected") throw resTickets.reason;
    setTickets(resTickets.value);
    setUsuarios(resUsuarios.status === "fulfilled" ? resUsuarios.value : []);
  }, []);

  useEffect(() => {
    let activo = true;
    Promise.allSettled([obtenerTickets(), obtenerUsuarios()])
      .then(([t, u]) => {
        if (!activo) return;
        if (t.status === "rejected") { setError(t.reason instanceof Error ? t.reason.message : "Error al cargar tickets."); return; }
        setTickets(t.value);
        if (u.status === "fulfilled") setUsuarios(u.value);
      })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, []);

  const correos = useMemo(() => new Map(usuarios.map((u) => [u.id_user, u.email])), [usuarios]);
  const filtrados = useMemo(() => tickets.filter((t) => {
    const texto = [
      t.codigo_acceso, t.id_ticket, t.user?.nombre, t.user?.apellido,
      correos.get(t.id_user), t.horario?.evento?.nombre,
    ].join(" ").toLocaleLowerCase();
    return (!estado || t.estado === estado) && texto.includes(busqueda.trim().toLocaleLowerCase());
  }), [tickets, correos, busqueda, estado]);

  async function actualizar() {
    setCargando(true); setError("");
    try { await cargar(); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudieron actualizar los tickets."); }
    finally { setCargando(false); }
  }

  return (
    <section className="grid gap-6">
      <div><h2 className="font-display text-3xl">Tickets de usuarios</h2><p className="mt-2 text-ink/65">Consulta las reservaciones registradas y busca por cliente, correo, código o servicio.</p></div>
      {error && <Aviso>{error}</Aviso>}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-mist/10 p-5">
        <label className="grid min-w-48 flex-1 gap-2 text-sm font-medium">Buscar ticket
          <input className={campo} type="search" placeholder="Nombre, correo o código…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">Estado
          <select className={campo} value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(etiquetas).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
          </select>
        </label>
        <button type="button" className={botonBorde} disabled={cargando} onClick={actualizar}>Actualizar</button>
      </div>
      <p className="text-sm text-ink/60">{filtrados.length} ticket(s) encontrado(s)</p>
      {cargando ? <p>Cargando tickets…</p> : filtrados.length === 0 ? <p className="text-ink/60">No se encontraron reservaciones.</p> : (
        <div className="grid gap-3">
          {filtrados.map((t) => (
            <details key={t.id_ticket} className="group rounded-2xl border border-ink/15 p-5 open:bg-mist/10">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <div>
                  <p className="font-display text-xl">{t.codigo_acceso}</p>
                  <p className="mt-1 text-sm">{t.user?.nombre} {t.user?.apellido}</p>
                  <p className="text-sm text-ink/60">{correos.get(t.id_user) ?? "Correo no disponible"}</p>
                </div>
                <div className="text-sm text-ink/70">
                  <p>{t.horario?.evento?.nombre ?? "Servicio"}</p>
                  <p>{t.horario?.evento?.fecha?.slice(0, 10)} · {t.horario?.hora?.slice(11, 16)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs ${t.estado === "cancelado" ? "bg-sun/15 text-sun" : "bg-mist/20 text-ink"}`}>{etiquetas[t.estado]}</span>
                  <strong className="text-base">{moneda(t.total)}</strong>
                  <span className="text-xl group-open:rotate-180">⌄</span>
                </div>
              </summary>
              <div className="mt-5 grid gap-3 border-t border-ink/15 pt-5 text-sm">
                <p><span className="font-medium">ID:</span> <span className="break-all">{t.id_ticket}</span></p>
                <p><span className="font-medium">Registrado:</span> {new Date(t.created_at).toLocaleString("es-HN")}</p>
                <p><span className="font-medium">Asistencia:</span> {t.asistio ? "Sí" : "No"}</p>
                {t.notas && <p><span className="font-medium">Notas:</span> {t.notas}</p>}
                <h3 className="font-medium">Productos</h3>
                <ul className="grid gap-2">
                  {t.items.map((i) => <li key={i.id_item} className="flex justify-between gap-3"><span>{i.cantidad} × {i.producto.nombre}</span><span>{moneda(Number(i.precio_unitario) * i.cantidad)}</span></li>)}
                </ul>
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}