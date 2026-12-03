"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import ImageSlot from "@/components/ImageSlot";
import {
  obtenerCategorias, crearCategoria, obtenerProductos, crearProducto,
  actualizarProducto, eliminarProducto, subirImagenProducto, imagenProducto,
  type CategoriaAdmin, type ProductoAdmin,
} from "@/lib/admin-api";
import { Area, Aviso, boton, botonBorde, campo, Campo, FotoInput } from "./AdminUI";

const vacio = { nombre: "", descripcion: "", precio: "", id_categoria: "" };

export default function AdminMenu() {
  const [categorias, setCategorias] = useState<CategoriaAdmin[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState<string | null>(null);
  const [imagen, setImagen] = useState<File | null>(null);
  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [versionImagen, setVersionImagen] = useState(0);

  const cargar = useCallback(async () => {
    const [c, p] = await Promise.all([obtenerCategorias(), obtenerProductos()]);
    setCategorias(c);
    setProductos(p);
  }, []);

  useEffect(() => {
    let activo = true;
    Promise.all([obtenerCategorias(), obtenerProductos()])
      .then(([c, p]) => { if (activo) { setCategorias(c); setProductos(p); } })
      .catch((e: unknown) => { if (activo) setError(e instanceof Error ? e.message : "No se pudo cargar el menú."); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, []);

  const filtrados = useMemo(() => productos.filter((p) =>
    `${p.nombre} ${p.descripcion ?? ""} ${p.categoria?.nombre ?? ""}`.toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()),
  ), [productos, busqueda]);

  function limpiar() {
    setEditando(null);
    setForm(vacio);
    setImagen(null);
  }

  function editar(p: ProductoAdmin) {
    setEditando(p.id_producto);
    setForm({
      nombre: p.nombre,
      descripcion: p.descripcion ?? "",
      precio: String(p.precio),
      id_categoria: p.id_categoria,
    });
    setImagen(null);
    setError(""); setMensaje("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGuardando(true); setError(""); setMensaje("");
    try {
      const datos = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        id_categoria: form.id_categoria,
        precio: Number(form.precio),
      };
      if (!Number.isFinite(datos.precio) || datos.precio <= 0) {
        throw new Error("El precio debe ser mayor que cero.");
      }
      const guardado = editando
        ? await actualizarProducto(editando, datos)
        : await crearProducto(datos);
      let aviso = editando ? "Producto actualizado." : "Producto creado.";
      if (imagen) {
        try {
          await subirImagenProducto(guardado.id_producto, imagen);
          setVersionImagen((v) => v + 1);
        } catch (err) {
          aviso += ` No se pudo subir la imagen: ${err instanceof Error ? err.message : "error desconocido"}`;
        }
      }
      await cargar();
      limpiar(); setMensaje(aviso);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el producto.");
    } finally { setGuardando(false); }
  }

  async function agregarCategoria(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setMensaje("");
    try {
      const c = await crearCategoria(nuevaCategoria.trim());
      await cargar();
      setForm((f) => ({ ...f, id_categoria: c.id_categoria }));
      setNuevaCategoria("");
      setMensaje("Categoría agregada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la categoría.");
    }
  }

  async function retirar(p: ProductoAdmin) {
    if (!window.confirm(`¿Retirar «${p.nombre}» del menú?`)) return;
    setError(""); setMensaje("");
    try {
      await eliminarProducto(p.id_producto);
      await cargar();
      setMensaje("Producto retirado del menú.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo retirar el producto.");
    }
  }

  return (
    <div className="grid gap-10">
      <div><h2 className="font-display text-3xl">Menú</h2><p className="mt-2 text-ink/65">Administra platos, categorías, precios y fotografías.</p></div>
      {error && <Aviso>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok">{mensaje}</Aviso>}
      <form onSubmit={agregarCategoria} className="flex flex-wrap items-end gap-3 rounded-2xl bg-mist/10 p-5">
        <div className="min-w-48 flex-1"><Campo label="Nueva categoría" value={nuevaCategoria} maxLength={100} required onChange={(e) => setNuevaCategoria(e.target.value)} /></div>
        <button className={boton} type="submit">Agregar categoría</button>
      </form>
      <form onSubmit={guardar} className="grid gap-5 rounded-2xl border border-ink/15 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-2xl">{editando ? "Editar plato" : "Nuevo plato"}</h3>{editando && <button className={botonBorde} type="button" onClick={limpiar}>Cancelar edición</button>}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Nombre" value={form.nombre} maxLength={100} required onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          <Campo label="Precio (L)" type="number" step="0.01" min="0.01" value={form.precio} required onChange={(e) => setForm({ ...form, precio: e.target.value })} />
        </div>
        <label className="grid gap-2 text-sm font-medium">Categoría
          <select required className={campo} value={form.id_categoria} onChange={(e) => setForm({ ...form, id_categoria: e.target.value })}>
            <option value="">Seleccionar categoría</option>
            {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
          </select>
        </label>
        <Area label="Descripción" value={form.descripcion} maxLength={500} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
        <FotoInput onChange={setImagen} />
        <button disabled={guardando} className={`${boton} w-fit`}>{guardando ? "Guardando…" : editando ? "Guardar cambios" : "Agregar al menú"}</button>
      </form>
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Platos registrados</h3>
          <input aria-label="Buscar platos" className={`${campo} max-w-xs`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar plato…" />
        </div>
        {cargando ? <p>Cargando platos…</p> : filtrados.length === 0 ? <p className="text-ink/60">No se encontraron platos.</p> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtrados.map((p) => <article key={p.id_producto} className="overflow-hidden rounded-2xl border border-ink/15">
              <ImageSlot src={p.imagen_url ? `${imagenProducto(p.id_producto)}?v=${versionImagen}` : null} alt={p.nombre} className="aspect-[5/3] rounded-none" />
              <div className="p-5">
                <p className="text-xs uppercase tracking-wide text-sun">{p.categoria?.nombre ?? "Sin categoría"}</p>
                <h4 className="mt-2 font-display text-xl">{p.nombre}</h4>
                <p className="mt-1 text-sm text-ink/65">L {Number(p.precio).toFixed(2)}</p>
                <p className="mt-2 line-clamp-2 text-sm text-ink/60">{p.descripcion || "Sin descripción"}</p>
                <div className="mt-5 flex gap-2"><button className={botonBorde} type="button" onClick={() => editar(p)}>Editar</button><button className="rounded-full border border-sun/40 px-4 py-2 text-sm text-sun" type="button" onClick={() => retirar(p)}>Retirar</button></div>
              </div>
            </article>)}
          </div>
        )}
      </section>
    </div>
  );
}