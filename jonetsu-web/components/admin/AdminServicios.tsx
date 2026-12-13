"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  crearEvento, actualizarEvento, eliminarEvento, obtenerEventos,
  subirImagenEvento, imagenEvento, type EventoAdmin,
} from "@/lib/admin-api";
import AdminHorarios from "./AdminHorarios";
import { Area, Aviso, boton, botonBorde, botonPeligro, campo, Campo, Encabezado, Filtros, FotoInput, Insignia, mensajeError, Vacio } from "./AdminUI";

const vacio = { nombre: "", descripcion: "", fecha: "" };
const hoy = () => new Date().toLocaleDateString("en-CA"); // AAAA-MM-DD local

function fechaLarga(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-HN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default function AdminServicios() {
  const [eventos, setEventos] = useState<EventoAdmin[]>([]);
  const [form, setForm] = useState(vacio);
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<EventoAdmin | null>(null);
  const [imagen, setImagen] = useState<File | null>(null);
  const [horariosDe, setHorariosDe] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState<"proximos" | "pasados">("proximos");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [versionImagen, setVersionImagen] = useState(0);
  const [reinicioFoto, setReinicioFoto] = useState(0);
  const primerCampo = useRef<HTMLInputElement>(null);

  async function cargar() {
    setEventos(await obtenerEventos());
  }

  useEffect(() => {
    let vigente = true;
    obtenerEventos()
      .then((datos) => { if (vigente) setEventos(datos); })
      .catch((e: unknown) => { if (vigente) setError(mensajeError(e, "No se pudieron cargar los servicios.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  useEffect(() => { if (abierto) primerCampo.current?.focus(); }, [abierto, editando]);

  const { proximos, pasados } = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase();
    const lista = eventos
      .filter((e) => `${e.nombre} ${e.descripcion ?? ""} ${e.fecha}`.toLocaleLowerCase().includes(q))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
    const corte = hoy();
    return {
      proximos: lista.filter((e) => e.fecha.slice(0, 10) >= corte),
      pasados: lista.filter((e) => e.fecha.slice(0, 10) < corte).reverse(),
    };
  }, [eventos, busqueda]);

  function cerrar() {
    setAbierto(false);
    setEditando(null);
    setForm(vacio);
    setImagen(null);
    setReinicioFoto((n) => n + 1);
  }

  function nuevo() {
    cerrar();
    setError(""); setMensaje("");
    setAbierto(true);
  }

  function editar(e: EventoAdmin) {
    setEditando(e);
    setForm({ nombre: e.nombre, descripcion: e.descripcion ?? "", fecha: e.fecha.slice(0, 10) });
    setImagen(null);
    setReinicioFoto((n) => n + 1);
    setError(""); setMensaje("");
    setAbierto(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGuardando(true); setError(""); setMensaje("");
    try {
      // Si no cambia la fecha, no se envía (permite editar servicios pasados)
      const datos = editando
        ? {
            nombre: form.nombre.trim(),
            descripcion: form.descripcion.trim(),
            ...(form.fecha !== editando.fecha.slice(0, 10) ? { fecha: form.fecha } : {}),
          }
        : { nombre: form.nombre.trim(), descripcion: form.descripcion.trim(), fecha: form.fecha };
      const guardado = editando
        ? await actualizarEvento(editando.id_evento, datos)
        : await crearEvento(datos as { nombre: string; descripcion: string; fecha: string });
      let aviso = editando ? `«${guardado.nombre}» actualizado.` : `«${guardado.nombre}» creado con sus horarios de 6:00 a 8:00 pm, cada 30 minutos. Ahora asígnale los platos.`;
      if (imagen) {
        try {
          await subirImagenEvento(guardado.id_evento, imagen);
          setVersionImagen((n) => n + 1);
        } catch (err) {
          aviso += ` La foto no se pudo subir: ${mensajeError(err, "error desconocido")}`;
        }
      }
      await cargar();
      const eraNuevo = !editando;
      cerrar();
      setMensaje(aviso);
      // Un servicio nuevo sin horarios no se puede reservar: abre sus horarios
      if (eraNuevo) setHorariosDe(guardado.id_evento);
    } catch (err) {
      setError(mensajeError(err, "No se pudo guardar el servicio."));
    } finally {
      setGuardando(false);
    }
  }

  async function retirar(evento: EventoAdmin) {
    if (!window.confirm(`¿Retirar el servicio «${evento.nombre}»? Dejará de mostrarse a los clientes.`)) return;
    setError(""); setMensaje("");
    try {
      await eliminarEvento(evento.id_evento);
      if (horariosDe === evento.id_evento) setHorariosDe(null);
      if (editando?.id_evento === evento.id_evento) cerrar();
      await cargar();
      setMensaje(`«${evento.nombre}» retirado.`);
    } catch (err) {
      setError(mensajeError(err, "No se pudo retirar el servicio."));
    }
  }

  const lista = vista === "proximos" ? proximos : pasados;

  return (
    <div className="grid gap-8">
      <Encabezado titulo="Servicios" descripcion="Cada servicio es una fecha en la que se atiende. Dentro de cada uno defines los horarios y cuántos platos hay disponibles.">
        {!abierto && <button type="button" className={boton} onClick={nuevo}>+ Nuevo servicio</button>}
      </Encabezado>

      {error && <Aviso onCerrar={() => setError("")}>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok" onCerrar={() => setMensaje("")}>{mensaje}</Aviso>}

      {abierto && (
        <form onSubmit={guardar} className="grid gap-5 rounded-2xl border border-ink/15 bg-mist/10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl">{editando ? `Editar «${editando.nombre}»` : "Nuevo servicio"}</h3>
            <button type="button" className={botonBorde} onClick={cerrar}>Cancelar</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo ref={primerCampo} label="Nombre del servicio" placeholder="Ej.: Noche de Ramen" value={form.nombre} required maxLength={150} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            <Campo label="Fecha" type="date" value={form.fecha} required min={editando ? undefined : hoy()} onChange={(e) => setForm({ ...form, fecha: e.target.value })} ayuda={form.fecha ? fechaLarga(form.fecha) : "Día en que se atiende."} />
          </div>
          <Area label="Descripción" placeholder="Ej.: Servicio en el local de Col. Palmira" value={form.descripcion} maxLength={1000} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
          <FotoInput key={reinicioFoto} onChange={setImagen} onOcupado={setProcesandoFoto} actual={editando?.imagen_url ? `${imagenEvento(editando.id_evento)}?v=${versionImagen}` : null} />
          <button className={`${boton} w-fit`} disabled={guardando || procesandoFoto}>{procesandoFoto ? "Preparando foto…" : guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear servicio"}</button>
        </form>
      )}

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Filtros etiqueta="Ver servicios" valor={vista} onCambio={setVista} opciones={[
            { id: "proximos", nombre: "Próximos", total: proximos.length },
            { id: "pasados", nombre: "Pasados", total: pasados.length },
          ]} />
          <input type="search" className={`${campo} sm:max-w-xs`} aria-label="Buscar servicios" placeholder="Buscar servicio…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>

        {cargando ? <p role="status">Cargando servicios…</p> : lista.length === 0 ? (
          <Vacio>
            {busqueda ? "Ningún servicio coincide con la búsqueda." : vista === "proximos" ? "No hay servicios próximos. Crea uno con «+ Nuevo servicio»." : "No hay servicios pasados."}
          </Vacio>
        ) : (
          <div className="grid gap-3">
            {lista.map((s) => {
              const abiertoHorarios = horariosDe === s.id_evento;
              return (
                <article key={s.id_evento} className={`overflow-hidden rounded-2xl border ${abiertoHorarios ? "border-ink/40" : "border-ink/15"} ${vista === "pasados" ? "opacity-75" : ""}`}>
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                    <div className="h-24 w-full shrink-0 rounded-xl bg-mist/20 bg-cover bg-center sm:w-36"
                      style={s.imagen_url ? { backgroundImage: `url('${imagenEvento(s.id_evento)}?v=${versionImagen}')` } : undefined}
                      role="img" aria-label={s.imagen_url ? s.nombre : "Sin foto"} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-sun first-letter:uppercase">{fechaLarga(s.fecha)}</p>
                      <h4 className="mt-0.5 font-display text-xl">{s.nombre}</h4>
                      <p className="mt-1 line-clamp-1 text-sm text-ink/60">{s.descripcion || "Sin descripción"}</p>
                      {!s.imagen_url && <div className="mt-2"><Insignia>Sin foto</Insignia></div>}
                    </div>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      <button className={abiertoHorarios ? boton : botonBorde} type="button" aria-expanded={abiertoHorarios}
                        onClick={() => { setHorariosDe(abiertoHorarios ? null : s.id_evento); setError(""); }}>
                        {abiertoHorarios ? "Ocultar horarios" : "Horarios y cupos"}
                      </button>
                      <button className={`${botonBorde} px-4`} type="button" onClick={() => editar(s)}>Editar</button>
                      <button className={botonPeligro} type="button" onClick={() => retirar(s)}>Retirar</button>
                    </div>
                  </div>
                  {abiertoHorarios && (
                    <div className="border-t border-ink/10 bg-mist/5 p-4 sm:p-6">
                      <AdminHorarios evento={s} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
