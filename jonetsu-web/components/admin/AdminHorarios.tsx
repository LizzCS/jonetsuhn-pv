"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  crearHorario, actualizarHorario, eliminarHorario,
  obtenerHorarios, obtenerProductos, obtenerCupos,
  asignarCupo, cambiarCupo, quitarCupo,
  type EventoAdmin, type HorarioAdmin, type CupoAdmin, type ProductoAdmin,
} from "@/lib/admin-api";
import { Aviso, boton, botonBorde, campo, Campo } from "./AdminUI";

export default function AdminHorarios({ evento }: { evento: EventoAdmin }) {
  const [horarios, setHorarios] = useState<HorarioAdmin[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [seleccion, setSeleccion] = useState("");
  const [cupos, setCupos] = useState<CupoAdmin[]>([]);
  const [hora, setHora] = useState("");
  const [producto, setProducto] = useState("");
  const [cantidad, setCantidad] = useState(10);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [trabajando, setTrabajando] = useState(false);

  // Recarga horarios y productos, y los cupos del horario que quede seleccionado.
  // Si el horario seleccionado se eliminó, se pasa al primero disponible antes de
  // pedir sus cupos (pedir los del eliminado devuelve 404).
  const recargar = useCallback(async (actual: string) => {
    const [h, p] = await Promise.all([obtenerHorarios(evento.id_evento), obtenerProductos()]);
    const nueva = h.some((x) => x.id_horario === actual) ? actual : (h[0]?.id_horario ?? "");
    setHorarios(h);
    setProductos(p);
    setSeleccion(nueva);
    setCupos(nueva ? await obtenerCupos(nueva) : []);
  }, [evento.id_evento]);

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerHorarios(evento.id_evento), obtenerProductos()])
      .then(([h, p]) => { if (vigente) { setHorarios(h); setProductos(p); setSeleccion(h[0]?.id_horario ?? ""); } })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : "Error al cargar horarios."); });
    return () => { vigente = false; };
  }, [evento.id_evento]);

  useEffect(() => {
    let vigente = true;
    if (!seleccion) return;
    obtenerCupos(seleccion)
      .then((d) => { if (vigente) setCupos(d); })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : "No se pudieron cargar los cupos."); });
    return () => { vigente = false; };
  }, [seleccion]);

  // Devuelve true si la acción se completó, para limpiar los formularios solo en ese caso.
  async function ejecutar(accion: () => Promise<unknown>, exito: string): Promise<boolean> {
    setTrabajando(true); setError(""); setMensaje("");
    try { await accion(); await recargar(seleccion); setMensaje(exito); return true; }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo completar la operación."); return false; }
    finally { setTrabajando(false); }
  }

  async function agregarHora(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (await ejecutar(() => crearHorario(evento.id_evento, hora), "Horario agregado.")) setHora("");
  }

  async function agregarProducto(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!seleccion || !producto) return;
    if (await ejecutar(() => asignarCupo(seleccion, producto, cantidad), "Producto asignado al horario.")) setProducto("");
  }

  return (
    <div className="grid gap-6">
      {error && <Aviso>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok">{mensaje}</Aviso>}
      <div className="grid gap-3">
        <h4 className="font-medium"><span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-paper">1</span>Horarios de atención</h4>
        <form onSubmit={agregarHora} className="flex flex-wrap items-end gap-3">
          <Campo label="Hora (24 h)" type="time" required value={hora} onChange={(e) => setHora(e.target.value)} />
          <button type="submit" className={boton} disabled={trabajando}>+ Agregar horario</button>
        </form>
        {horarios.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {horarios.map((h) => {
              const activo = seleccion === h.id_horario;
              return (
                <li key={h.id_horario} className={`flex items-center gap-1 rounded-2xl border p-1.5 ${activo ? "border-ink bg-paper shadow-sm" : "border-ink/15 bg-paper"}`}>
                  <button type="button" aria-pressed={activo} title="Ver los platos de este horario"
                    className={`rounded-xl px-3 py-1.5 text-base font-medium ${activo ? "bg-ink text-paper" : "hover:bg-mist/20"}`}
                    onClick={() => setSeleccion(h.id_horario)}>{h.hora.slice(11, 16)}</button>
                  <button type="button" disabled={trabajando} title={h.abierto ? "Clic para cerrar: los clientes no podrán reservar" : "Clic para abrir a reservas"}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${h.abierto ? "bg-emerald-100 text-emerald-800" : "bg-ink/10 text-ink/60"}`}
                    onClick={() => ejecutar(() => actualizarHorario(h.id_horario, { abierto: !h.abierto }), h.abierto ? `Horario ${h.hora.slice(11, 16)} cerrado a reservas.` : `Horario ${h.hora.slice(11, 16)} abierto a reservas.`)}>
                    {h.abierto ? "● Abierto" : "○ Cerrado"}
                  </button>
                  <button type="button" aria-label={`Eliminar horario ${h.hora.slice(11, 16)}`} title="Eliminar horario" className="rounded-full px-2 text-lg leading-none text-ink/40 hover:text-sun" disabled={trabajando}
                    onClick={() => { if (window.confirm(`¿Eliminar el horario de las ${h.hora.slice(11, 16)}?`)) void ejecutar(() => eliminarHorario(h.id_horario), "Horario eliminado."); }}>×</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {seleccion ? (
        <div className="grid gap-4 border-t border-ink/10 pt-5">
          <h4 className="font-medium"><span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-paper">2</span>Platos y cupos a las {horarios.find((h) => h.id_horario === seleccion)?.hora.slice(11, 16)}</h4>
          <form onSubmit={agregarProducto} className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-48 flex-1 gap-2 text-sm font-medium">Plato
              <select className={campo} required value={producto} onChange={(e) => setProducto(e.target.value)}>
                <option value="">Seleccionar producto</option>
                {productos.filter((p) => !cupos.some((c) => c.id_producto === p.id_producto)).map((p) => <option key={p.id_producto} value={p.id_producto}>{p.nombre}</option>)}
              </select>
            </label>
            <Campo label="¿Cuántos hay?" type="number" min={0} max={10000} required value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} />
            <button className={boton} disabled={trabajando}>Asignar</button>
          </form>
          {cupos.length === 0 ? <p className="text-sm text-ink/60">Este horario aún no tiene platos: los clientes no podrán reservar en él hasta que asignes alguno.</p> : (
            <div className="grid gap-3">
              {cupos.map((c) => (
                <div key={c.id_producto} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-mist/10 p-4">
                  <div><p className="font-medium">{c.nombre}</p><p className="text-sm text-ink/60">{c.ocupados} reservados · <span className={c.disponibles === 0 ? "font-medium text-sun" : ""}>{c.disponibles === 0 ? "agotado" : `${c.disponibles} disponibles`}</span> de {c.cupo_total}</p></div>
                  <div className="flex items-center gap-2">
                    <form className="flex items-center gap-2" onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(new FormData(e.currentTarget).get("cupo"));
                      void ejecutar(() => cambiarCupo(seleccion, c.id_producto, n), "Cupo actualizado.");
                    }}>
                      <input aria-label={`Cupo de ${c.nombre}`} name="cupo" type="number" min={c.ocupados} max={10000} defaultValue={c.cupo_total} key={`${c.id_producto}-${c.cupo_total}`} required className={`${campo} w-24`} />
                      <button className={botonBorde} disabled={trabajando}>Guardar</button>
                    </form>
                    <button type="button" className="text-sm text-sun underline" disabled={trabajando} onClick={() => { if (window.confirm(`¿Quitar «${c.nombre}» del horario?`)) void ejecutar(() => quitarCupo(seleccion, c.id_producto), "Producto retirado del horario."); }}>Quitar</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : <p className="text-sm text-ink/60">Agrega el primer horario (por ejemplo 11:30) para luego asignarle platos.</p>}
    </div>
  );
}