"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import ImageSlot from "@/components/ImageSlot";
import {
  crearEvento, actualizarEvento, eliminarEvento, obtenerEventos,
  subirImagenEvento, imagenEvento, type EventoAdmin,
} from "@/lib/admin-api";
import AdminHorarios from "./AdminHorarios";
import { Area, Aviso, boton, botonBorde, campo, Campo, FotoInput } from "./AdminUI";

const vacio = { nombre: "", descripcion: "", fecha: "" };

export default function AdminServicios() {
  const [eventos, setEventos] = useState<EventoAdmin[]>([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState<string | null>(null);
  const [imagen, setImagen] = useState<File | null>(null);
  const [horariosDe, setHorariosDe] = useState<EventoAdmin | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [versionImagen, setVersionImagen] = useState(0);

  const cargar = useCallback(async () => {
    const datos = await obtenerEventos();
    setEventos(datos);
  }, []);

  useEffect(() => {
    let vigente = true;
    obtenerEventos()
      .then((datos) => { if (vigente) setEventos(datos); })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : "No se pudieron cargar los servicios."); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  const filtrados = useMemo(() => eventos.filter((e) =>
    `${e.nombre} ${e.descripcion ?? ""} ${e.fecha}`.toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()),
  ), [eventos, busqueda]);

  function limpiar() {
    setEditando(null);
    setForm(vacio);
    setImagen(null);
  }

  function editar(e: EventoAdmin) {
    setEditando(e.id_evento);
    setForm({ nombre: e.nombre, descripcion: e.descripcion ?? "", fecha: e.fecha.slice(0, 10) });
    setImagen(null);
    setError("");
    setMensaje("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    setMensaje("");
    try {
      const actual = eventos.find((ev) => ev.id_evento === editando);
      // Si no cambia la fecha, no enviarla al editar eventos pasados.
      const datos = actual
        ? {
            nombre: form.nombre.trim(),
            descripcion: form.descripcion.trim(),
            ...(form.fecha !== actual.fecha.slice(0, 10) ? { fecha: form.fecha } : {}),
          }
        : { nombre: form.nombre.trim(), descripcion: form.descripcion.trim(), fecha: form.fecha };
      const guardado = editando
        ? await actualizarEvento(editando, datos)
        : await crearEvento(datos as { nombre: string; descripcion: string; fecha: string });
      let aviso = editando ? "Servicio actualizado." : "Servicio creado.";
      if (imagen) {
        try {
          await subirImagenEvento(guardado.id_evento, imagen);
          setVersionImagen((n) => n + 1);
        } catch (err) {
          aviso += ` La imagen no se pudo subir: ${err instanceof Error ? err.message : "error desconocido"}`;
        }
      }
      await cargar();
      limpiar();
      setMensaje(aviso);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el servicio.");
    } finally {
      setGuardando(false);
    }
  }

  async function retirar(evento: EventoAdmin) {
    if (!window.confirm(`¿Retirar el servicio «${evento.nombre}»?`)) return;
    setError("");
    setMensaje("");
    try {
      await eliminarEvento(evento.id_evento);
      if (horariosDe?.id_evento === evento.id_evento) setHorariosDe(null);
      await cargar();
      setMensaje("Servicio retirado correctamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo retirar el servicio.");
    }
  }

  return (
    <div className="grid gap-10">
      <div>
        <h2 className="font-display text-3xl">Servicios</h2>
        <p className="mt-2 text-ink/65">Publica servicios, agrega fotografías y administra sus horarios y cupos.</p>
      </div>
      {error && <Aviso>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok">{mensaje}</Aviso>}

      <form onSubmit={guardar} className="grid gap-5 rounded-2xl border border-ink/15 bg-mist/10 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">{editando ? "Editar servicio" : "Nuevo servicio"}</h3>
          {editando && <button type="button" className={botonBorde} onClick={limpiar}>Cancelar edición</button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Nombre del servicio" value={form.nombre} required maxLength={150} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          <Campo label="Fecha" type="date" value={form.fecha} required onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
        </div>
        <Area label="Descripción" value={form.descripcion} maxLength={1000} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
        <FotoInput onChange={setImagen} />
        <button className={`${boton} w-fit`} disabled={guardando}>{guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear servicio"}</button>
      </form>

      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-display text-2xl">Servicios registrados</h3>
          <input className={`${campo} max-w-xs`} aria-label="Buscar servicios" placeholder="Buscar servicio…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        {cargando ? <p>Cargando servicios…</p> : filtrados.length === 0 ? <p className="text-ink/60">No hay servicios que mostrar.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtrados.map((servicio) => (
              <article key={servicio.id_evento} className="overflow-hidden rounded-2xl border border-ink/15">
                <ImageSlot src={servicio.imagen_url ? `${imagenEvento(servicio.id_evento)}?v=${versionImagen}` : null} alt={servicio.nombre} className="aspect-[16/7] rounded-none" />
                <div className="p-5">
                  <p className="text-sm text-sun">{servicio.fecha.slice(0, 10)}</p>
                  <h4 className="mt-1 font-display text-xl">{servicio.nombre}</h4>
                  <p className="mt-2 line-clamp-2 text-sm text-ink/65">{servicio.descripcion || "Sin descripción"}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button className={botonBorde} type="button" onClick={() => editar(servicio)}>Editar</button>
                    <button className={botonBorde} type="button" onClick={() => { setHorariosDe(servicio); setError(""); }}>Horarios y cupos</button>
                    <button className="rounded-full border border-sun/50 px-4 py-2 text-sm text-sun hover:bg-sun/10" type="button" onClick={() => retirar(servicio)}>Retirar</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      {horariosDe && (
        <section className="rounded-2xl border border-ink/20 p-5 sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div><p className="text-xs uppercase tracking-widest text-sun">Horarios y cupos</p><h3 className="font-display text-2xl">{horariosDe.nombre}</h3></div>
            <button type="button" className={botonBorde} onClick={() => setHorariosDe(null)}>Cerrar</button>
          </div>
          <AdminHorarios evento={horariosDe} />
        </section>
      )}
    </div>
  );
}