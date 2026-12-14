"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  crearHorario, actualizarHorario, eliminarHorario,
  obtenerHorarios, obtenerProductos, obtenerCupos,
  asignarCupo, cambiarCupo, quitarCupo, imagenProducto,
  type EventoAdmin, type HorarioAdmin, type CupoAdmin, type ProductoAdmin,
} from "@/lib/admin-api";
import { ApiError, hora12 } from "@/lib/api";
import { formatHora } from "@/lib/tickets";
import { Aviso, boton, botonBorde, campo, Campo } from "./AdminUI";

const HORAS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTOS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

// Selectores de la hora: más grandes que un campo normal para que se lean
// bien y se puedan tocar en el celular
const selector = "h-12 rounded-xl border border-ink/20 bg-paper px-3 text-lg font-medium outline-none transition focus:border-ink focus:ring-2 focus:ring-mist/40";

// 12 h → "HH:MM" de 24 h, que es lo que pide el API
function a24(hora: string, minuto: string, periodo: "am" | "pm") {
  const h = (Number(hora) % 12) + (periodo === "pm" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${minuto}`;
}

// Foto chiquita del plato para reconocerlo de un vistazo
function Miniatura({ producto, nombre }: { producto?: ProductoAdmin; nombre: string }) {
  return (
    <span role="img" aria-label={nombre} className="size-12 shrink-0 rounded-lg bg-mist/20 bg-cover bg-center"
      style={producto?.imagen_url ? { backgroundImage: `url('${imagenProducto(producto.id_producto)}')` } : undefined} />
  );
}

export default function AdminHorarios({ evento }: { evento: EventoAdmin }) {
  const [horarios, setHorarios] = useState<HorarioAdmin[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [seleccion, setSeleccion] = useState("");
  const [cupos, setCupos] = useState<CupoAdmin[]>([]);
  const [hora, setHora] = useState("");
  const [minuto, setMinuto] = useState("00");
  const [periodo, setPeriodo] = useState<"am" | "pm">("pm");
  const [producto, setProducto] = useState("");
  const [cantidad, setCantidad] = useState(10);
  // Asignar el plato en todos los horarios del servicio de una vez
  const [enTodos, setEnTodos] = useState(true);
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
    const valor = a24(hora, minuto, periodo);
    if (await ejecutar(() => crearHorario(evento.id_evento, valor), `Horario de las ${formatHora(valor)} agregado.`)) setHora("");
  }

  async function agregarProducto(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!seleccion || !producto) return;
    const nombre = productos.find((p) => p.id_producto === producto)?.nombre ?? "El plato";
    if (!enTodos || horarios.length < 2) {
      if (await ejecutar(() => asignarCupo(seleccion, producto, cantidad), `${nombre} asignado al horario.`)) setProducto("");
      return;
    }
    // Uno por uno; los horarios que ya lo tenían se dejan como están
    let asignados = 0;
    let yaEstaba = 0;
    const ok = await ejecutar(async () => {
      for (const h of horarios) {
        try { await asignarCupo(h.id_horario, producto, cantidad); asignados++; }
        catch (err) { if (err instanceof ApiError && err.status === 409) yaEstaba++; else throw err; }
      }
    }, "");
    if (ok) {
      setMensaje(`${nombre} asignado a ${asignados} ${asignados === 1 ? "horario" : "horarios"} (${cantidad} en cada uno).${yaEstaba ? ` ${yaEstaba} ya lo tenían y no se cambiaron.` : ""}`);
      setProducto("");
    }
  }

  const horaSeleccionada = horarios.find((h) => h.id_horario === seleccion)?.hora;

  return (
    <div className="grid gap-6">
      {error && <Aviso>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok">{mensaje}</Aviso>}
      <div className="grid gap-3">
        <h4 className="font-medium"><span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-paper">1</span>Horarios de atención</h4>
        <form onSubmit={agregarHora} className="flex flex-wrap items-end gap-3">
          <fieldset className="grid gap-2 text-sm font-medium">
            <legend className="mb-2">Hora</legend>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Hora" className={`${selector} w-24`} required value={hora} onChange={(e) => setHora(e.target.value)}>
                <option value="">--</option>
                {HORAS.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
              <span className="self-center text-lg" aria-hidden="true">:</span>
              <select aria-label="Minutos" className={`${selector} w-24`} value={minuto} onChange={(e) => setMinuto(e.target.value)}>
                {MINUTOS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <select aria-label="a. m. o p. m." className={`${selector} w-32`} value={periodo} onChange={(e) => setPeriodo(e.target.value as "am" | "pm")}>
                <option value="am">a. m.</option>
                <option value="pm">p. m.</option>
              </select>
            </div>
          </fieldset>
          <button type="submit" className={boton} disabled={trabajando}>+ Agregar horario</button>
        </form>
        {horarios.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {horarios.map((h) => {
              const activo = seleccion === h.id_horario;
              return (
                <li key={h.id_horario} className={`flex items-center gap-1 rounded-2xl border border-ink/15 bg-paper p-1.5 ${activo ? "shadow-sm" : ""}`}>
                  <button type="button" aria-pressed={activo} title="Ver los platos de este horario"
                    className={`rounded-xl px-3 py-1.5 text-base font-medium ${activo ? "bg-ink text-paper" : "hover:bg-mist/20"}`}
                    onClick={() => setSeleccion(h.id_horario)}>{hora12(h.hora)}</button>
                  <button type="button" disabled={trabajando} title={h.abierto ? "Clic para cerrar: los clientes no podrán reservar" : "Clic para abrir a reservas"}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${h.abierto ? "bg-exito-fondo text-exito" : "bg-ink/10 text-ink/60"}`}
                    onClick={() => ejecutar(() => actualizarHorario(h.id_horario, { abierto: !h.abierto }), h.abierto ? `Horario ${hora12(h.hora)} cerrado a reservas.` : `Horario ${hora12(h.hora)} abierto a reservas.`)}>
                    {h.abierto ? "● Abierto" : "○ Cerrado"}
                  </button>
                  <button type="button" aria-label={`Eliminar horario ${hora12(h.hora)}`} title="Eliminar horario" className="rounded-full px-2 text-lg leading-none text-ink/40 hover:text-sun" disabled={trabajando}
                    onClick={() => { if (window.confirm(`¿Eliminar el horario de las ${hora12(h.hora)}?`)) void ejecutar(() => eliminarHorario(h.id_horario), "Horario eliminado."); }}>×</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {seleccion ? (
        <div className="grid gap-4 border-t border-ink/10 pt-5">
          <h4 className="font-medium"><span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-paper">2</span>Platos y cupos a las {horaSeleccionada ? hora12(horaSeleccionada) : ""}</h4>
          <form onSubmit={agregarProducto} className="flex flex-wrap items-end gap-3">
            {producto && <Miniatura producto={productos.find((p) => p.id_producto === producto)} nombre="Plato elegido" />}
            <label className="grid min-w-48 flex-1 gap-2 text-sm font-medium">Plato
              <select className={campo} required value={producto} onChange={(e) => setProducto(e.target.value)}>
                <option value="">Seleccionar producto</option>
                {productos.filter((p) => !cupos.some((c) => c.id_producto === p.id_producto)).map((p) => <option key={p.id_producto} value={p.id_producto}>{p.nombre}</option>)}
              </select>
            </label>
            <Campo label="¿Cuántos hay?" type="number" min={0} max={10000} required value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} />
            <button className={boton} disabled={trabajando}>Asignar</button>
            {horarios.length > 1 && (
              <label className="flex basis-full items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-ink" checked={enTodos} onChange={(e) => setEnTodos(e.target.checked)} />
                En todos los horarios ({horarios.length}), con esa cantidad en cada uno
              </label>
            )}
          </form>
          {cupos.length === 0 ? <p className="text-sm text-ink/60">Este horario aún no tiene platos: los clientes no podrán reservar en él hasta que asignes alguno.</p> : (
            <div className="grid gap-3">
              {cupos.map((c) => (
                <div key={c.id_producto} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-mist/10 p-3 sm:p-4">
                  <div className="flex min-w-0 items-center gap-3"><Miniatura producto={productos.find((p) => p.id_producto === c.id_producto)} nombre={c.nombre} /><div><p className="font-medium">{c.nombre}</p><p className="text-sm text-ink/60">{c.ocupados} reservados · <span className={c.disponibles === 0 ? "font-medium text-sun" : ""}>{c.disponibles === 0 ? "agotado" : `${c.disponibles} disponibles`}</span> de {c.cupo_total}</p></div></div>
                  <div className="flex flex-wrap items-center gap-2">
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
      ) : <p className="text-sm text-ink/60">Agrega el primer horario (por ejemplo 6:00 pm) para luego asignarle platos. Cada horario es una hora de llegada, cada 30 minutos.</p>}
    </div>
  );
}