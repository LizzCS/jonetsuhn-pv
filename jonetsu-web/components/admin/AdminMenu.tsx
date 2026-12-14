"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  obtenerCategorias, crearCategoria, obtenerProductos, crearProducto,
  actualizarProducto, eliminarProducto, subirImagenProducto, imagenProducto,
  type CategoriaAdmin, type ProductoAdmin,
} from "@/lib/admin-api";
import { Area, Aviso, boton, botonBorde, botonPeligro, campo, Campo, Encabezado, Filtros, FotoInput, Insignia, mensajeError, Vacio } from "./AdminUI";

const vacio = { nombre: "", descripcion: "", precio: "", id_categoria: "" };
const precio = (n: number | string) => `L ${Number(n).toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AdminMenu() {
  const [categorias, setCategorias] = useState<CategoriaAdmin[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [form, setForm] = useState(vacio);
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<ProductoAdmin | null>(null);
  const [imagen, setImagen] = useState<File | null>(null);
  const [creandoCategoria, setCreandoCategoria] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [versionImagen, setVersionImagen] = useState(0);
  const [reinicioFoto, setReinicioFoto] = useState(0);
  const primerCampo = useRef<HTMLInputElement>(null);

  async function cargar() {
    const [c, p] = await Promise.all([obtenerCategorias(), obtenerProductos()]);
    setCategorias(c);
    setProductos(p);
  }

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerCategorias(), obtenerProductos()])
      .then(([c, p]) => { if (vigente) { setCategorias(c); setProductos(p); } })
      .catch((e: unknown) => { if (vigente) setError(mensajeError(e, "No se pudo cargar el menú.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  useEffect(() => { if (abierto) primerCampo.current?.focus(); }, [abierto, editando]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase();
    return productos
      .filter((p) => categoria === "todas" || p.id_categoria === categoria)
      .filter((p) => `${p.nombre} ${p.descripcion ?? ""} ${p.categoria?.nombre ?? ""}`.toLocaleLowerCase().includes(q))
      .sort((a, b) => (a.categoria?.nombre ?? "").localeCompare(b.categoria?.nombre ?? "") || a.nombre.localeCompare(b.nombre));
  }, [productos, busqueda, categoria]);

  function cerrar() {
    setAbierto(false);
    setEditando(null);
    setForm(vacio);
    setImagen(null);
    setCreandoCategoria(false);
    setNuevaCategoria("");
    setReinicioFoto((n) => n + 1);
  }

  function nuevo() {
    cerrar();
    setError(""); setMensaje("");
    // Si se está viendo una categoría, el plato nuevo va en esa
    setForm({ ...vacio, id_categoria: categoria !== "todas" ? categoria : "" });
    setAbierto(true);
  }

  function editar(p: ProductoAdmin) {
    setEditando(p);
    setForm({ nombre: p.nombre, descripcion: p.descripcion ?? "", precio: String(Number(p.precio)), id_categoria: p.id_categoria });
    setImagen(null);
    setCreandoCategoria(false);
    setReinicioFoto((n) => n + 1);
    setError(""); setMensaje("");
    setAbierto(true);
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
      if (!datos.id_categoria) throw new Error("Elige una categoría o crea una nueva.");
      if (!Number.isFinite(datos.precio) || datos.precio <= 0) throw new Error("El precio debe ser mayor que cero.");
      const guardado = editando ? await actualizarProducto(editando.id_producto, datos) : await crearProducto(datos);
      let aviso = editando ? `«${guardado.nombre}» actualizado.` : `«${guardado.nombre}» agregado al menú.`;
      if (imagen) {
        try {
          await subirImagenProducto(guardado.id_producto, imagen);
          setVersionImagen((v) => v + 1);
        } catch (err) {
          aviso += ` La foto no se pudo subir: ${mensajeError(err, "error desconocido")}`;
        }
      }
      await cargar();
      cerrar();
      setMensaje(aviso);
    } catch (err) {
      setError(mensajeError(err, "No se pudo guardar el plato."));
    } finally {
      setGuardando(false);
    }
  }

  async function agregarCategoria() {
    const nombre = nuevaCategoria.trim();
    if (!nombre) return;
    setError("");
    try {
      const c = await crearCategoria(nombre);
      setCategorias((lista) => [...lista, c].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setForm((f) => ({ ...f, id_categoria: c.id_categoria }));
      setNuevaCategoria("");
      setCreandoCategoria(false);
    } catch (err) {
      setError(mensajeError(err, "No se pudo crear la categoría."));
    }
  }

  async function retirar(p: ProductoAdmin) {
    if (!window.confirm(`¿Retirar «${p.nombre}» del menú? Dejará de mostrarse a los clientes.`)) return;
    setError(""); setMensaje("");
    try {
      await eliminarProducto(p.id_producto);
      if (editando?.id_producto === p.id_producto) cerrar();
      await cargar();
      setMensaje(`«${p.nombre}» retirado del menú.`);
    } catch (err) {
      setError(mensajeError(err, "No se pudo retirar el plato."));
    }
  }

  return (
    <div className="grid gap-8">
      <Encabezado titulo="Menú" descripcion="Los platos que los clientes pueden elegir al reservar. Para que aparezcan en un servicio, asígnalos en sus horarios.">
        {!abierto && <button type="button" className={boton} onClick={nuevo}>+ Nuevo plato</button>}
      </Encabezado>

      {error && <Aviso onCerrar={() => setError("")}>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok" onCerrar={() => setMensaje("")}>{mensaje}</Aviso>}

      {abierto && (
        <form onSubmit={guardar} className="grid gap-5 rounded-2xl border border-ink/15 bg-mist/10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl">{editando ? `Editar «${editando.nombre}»` : "Nuevo plato"}</h3>
            <button type="button" className={botonBorde} onClick={cerrar}>Cancelar</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Campo ref={primerCampo} label="Nombre" placeholder="Ej.: Ramen Shoyu" value={form.nombre} maxLength={100} required onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            <Campo label="Precio (Lempiras)" type="number" inputMode="decimal" step="0.01" min="0.01" placeholder="0.00" value={form.precio} required onChange={(e) => setForm({ ...form, precio: e.target.value })} />
          </div>

          <div className="grid gap-2 text-sm font-medium">
            <label htmlFor="categoria-plato">Categoría <span className="text-sun" aria-hidden="true">*</span></label>
            {creandoCategoria ? (
              <div className="flex flex-wrap gap-2">
                <input autoFocus className={`${campo} min-w-48 flex-1`} placeholder="Nombre de la nueva categoría (ej.: Postres)" maxLength={100} value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void agregarCategoria(); } }} />
                <button type="button" className={boton} disabled={!nuevaCategoria.trim()} onClick={agregarCategoria}>Crear</button>
                <button type="button" className={botonBorde} onClick={() => { setCreandoCategoria(false); setNuevaCategoria(""); }}>Cancelar</button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <select id="categoria-plato" required className={`${campo} min-w-48 flex-1`} value={form.id_categoria} onChange={(e) => setForm({ ...form, id_categoria: e.target.value })}>
                  <option value="">Elige una categoría…</option>
                  {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
                </select>
                <button type="button" className={botonBorde} onClick={() => setCreandoCategoria(true)}>+ Nueva categoría</button>
              </div>
            )}
          </div>

          <Area label="Descripción" placeholder="Ingredientes o detalles que ayuden al cliente a elegir" value={form.descripcion} maxLength={1000} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
          <FotoInput key={reinicioFoto} onChange={setImagen} onOcupado={setProcesandoFoto} actual={editando?.imagen_url ? `${imagenProducto(editando.id_producto)}?v=${versionImagen}` : null} />
          <button disabled={guardando || procesandoFoto} className={`${boton} w-fit`}>{procesandoFoto ? "Preparando foto…" : guardando ? "Guardando…" : editando ? "Guardar cambios" : "Agregar al menú"}</button>
        </form>
      )}

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Filtros etiqueta="Filtrar por categoría" valor={categoria} onCambio={setCategoria} opciones={[
            { id: "todas", nombre: "Todas", total: productos.length },
            ...categorias.map((c) => ({ id: c.id_categoria, nombre: c.nombre, total: productos.filter((p) => p.id_categoria === c.id_categoria).length })),
          ]} />
          <input type="search" aria-label="Buscar platos" className={`${campo} sm:max-w-xs`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar plato…" />
        </div>

        {cargando ? <p role="status">Cargando platos…</p> : filtrados.length === 0 ? (
          <Vacio>{productos.length === 0 ? "El menú está vacío. Agrega el primer plato con «+ Nuevo plato»." : "Ningún plato coincide."}</Vacio>
        ) : (
          <ul className="divide-y divide-ink/10 overflow-hidden rounded-2xl border border-ink/15">
            {filtrados.map((p) => (
              <li key={p.id_producto} className={`flex flex-wrap items-center gap-4 p-3 sm:flex-nowrap sm:p-4 ${editando?.id_producto === p.id_producto ? "bg-sun/5" : ""}`}>
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-mist/20 bg-cover bg-center text-[10px] text-ink/40"
                  style={p.imagen_url ? { backgroundImage: `url('${imagenProducto(p.id_producto)}?v=${versionImagen}')` } : undefined}
                  role="img" aria-label={p.imagen_url ? p.nombre : "Sin foto"}>
                  {!p.imagen_url && "Sin foto"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-medium">{p.nombre}</h4>
                    <Insignia>{p.categoria?.nombre ?? "Sin categoría"}</Insignia>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-sm text-ink/60">{p.descripcion || "Sin descripción"}</p>
                </div>
                <strong className="whitespace-nowrap">{precio(p.precio)}</strong>
                <div className="flex gap-2">
                  <button className={`${botonBorde} px-4 py-2`} type="button" onClick={() => editar(p)}>Editar</button>
                  <button className={botonPeligro} type="button" onClick={() => retirar(p)}>Retirar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
