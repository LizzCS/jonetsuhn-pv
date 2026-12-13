"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  actualizarUsuario, crearUsuario, desactivarUsuario, obtenerUsuarios,
  type DatosUsuario, type UsuarioAdmin,
} from "@/lib/admin-api";
import { useSesion } from "@/lib/session";
import { Aviso, boton, botonBorde, botonPeligro, Campo, campo, Encabezado, Insignia, mensajeError } from "./AdminUI";

// "invitado" = sin contraseña (entra con un código al correo)
type Tipo = "cuenta" | "invitado";
type Form = { nombre: string; apellido: string; email: string; telefono: string; password: string };
type Errores = Partial<Record<keyof Form, string>>;
type Creado = { nombre: string; email: string; password: string | null };

const vacio: Form = { nombre: "", apellido: "", email: "", telefono: "", password: "" };

// Misma regla que el API: 8 dígitos (Honduras) o +código de país
function telefonoValido(t: string) {
  const limpio = t.replace(/[\s\-().]/g, "");
  return /^\d{8}$/.test(limpio) || /^\+\d{8,15}$/.test(limpio);
}

// Contraseña legible para dictarla o copiarla (sin 0/O ni 1/l)
function generarPassword() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const valores = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(valores, (v) => letras[v % letras.length]).join("");
}

function validar(f: Form, tipo: Tipo, editando: boolean): Errores {
  const e: Errores = {};
  if (!f.nombre.trim()) e.nombre = "Escribe el nombre.";
  if (!f.apellido.trim()) e.apellido = "Escribe el apellido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Escribe un correo válido, por ejemplo ana@correo.com.";
  if (!telefonoValido(f.telefono)) e.telefono = "Usa 8 dígitos (9999-8888) o el código de país (+504 9999-8888).";
  const pideClave = editando ? f.password !== "" : tipo === "cuenta";
  if (pideClave && (f.password.length < 8 || f.password.length > 128)) e.password = "La contraseña debe tener al menos 8 caracteres.";
  return e;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-HN", { day: "numeric", month: "short", year: "numeric" });

export default function AdminUsuarios() {
  const sesion = useSesion();
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [tipo, setTipo] = useState<Tipo>("cuenta");
  const [form, setForm] = useState<Form>(vacio);
  const [errores, setErrores] = useState<Errores>({});
  const [verClave, setVerClave] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [creado, setCreado] = useState<Creado | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "cuenta" | "invitado" | "admin">("todos");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const primerCampo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vigente = true;
    obtenerUsuarios()
      .then((u) => { if (vigente) setUsuarios(u); })
      .catch((e: unknown) => { if (vigente) setError(mensajeError(e, "No se pudieron cargar los usuarios.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  useEffect(() => { if (abierto) primerCampo.current?.focus(); }, [abierto, editando]);

  const conteo = useMemo(() => ({
    todos: usuarios.length,
    cuenta: usuarios.filter((u) => u.cuenta && u.rol === "cliente").length,
    invitado: usuarios.filter((u) => !u.cuenta).length,
    admin: usuarios.filter((u) => u.rol === "admin").length,
  }), [usuarios]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase();
    return usuarios.filter((u) => {
      const pasa = filtro === "todos"
        || (filtro === "admin" && u.rol === "admin")
        || (filtro === "cuenta" && u.cuenta && u.rol === "cliente")
        || (filtro === "invitado" && !u.cuenta);
      return pasa && `${u.nombre} ${u.apellido} ${u.email} ${u.telefono}`.toLocaleLowerCase().includes(q);
    });
  }, [usuarios, busqueda, filtro]);

  function cambiar(campoForm: keyof Form, valor: string) {
    setForm((f) => ({ ...f, [campoForm]: valor }));
    if (errores[campoForm]) setErrores((e) => ({ ...e, [campoForm]: undefined }));
  }

  function nuevo() {
    setEditando(null); setForm(vacio); setErrores({}); setTipo("cuenta");
    setCreado(null); setVerClave(false); setError(""); setMensaje("");
    setAbierto(true);
  }

  function editar(u: UsuarioAdmin) {
    setEditando(u);
    setForm({ nombre: u.nombre, apellido: u.apellido, email: u.email, telefono: u.telefono, password: "" });
    setTipo(u.cuenta ? "cuenta" : "invitado");
    setErrores({}); setCreado(null); setVerClave(false); setError(""); setMensaje("");
    setAbierto(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cerrar() {
    setAbierto(false); setEditando(null); setForm(vacio); setErrores({});
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // "Crear y agregar otro" deja el formulario abierto y listo
    const otro = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "otro";
    const errs = validar(form, tipo, editando !== null);
    setErrores(errs);
    if (Object.keys(errs).length > 0) return;

    setGuardando(true); setError(""); setMensaje(""); setCreado(null);
    const datos: DatosUsuario = {
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      email: form.email.trim().toLowerCase(),
      telefono: form.telefono.trim(),
      ...((tipo === "cuenta" || editando) && form.password ? { password: form.password } : {}),
    };
    try {
      if (editando) {
        const guardado = await actualizarUsuario(editando.id_user, datos);
        setUsuarios((lista) => lista.map((u) => u.id_user === editando.id_user ? { ...u, ...guardado, cuenta: u.cuenta || !!datos.password } : u));
        setMensaje(`Datos de ${guardado.nombre} actualizados${datos.password ? " (contraseña cambiada)" : ""}.`);
        cerrar();
      } else {
        const guardado = await crearUsuario(datos);
        setUsuarios((lista) => [{ ...guardado, cuenta: tipo === "cuenta" }, ...lista.filter((u) => u.id_user !== guardado.id_user)]);
        setCreado({ nombre: `${guardado.nombre} ${guardado.apellido}`, email: guardado.email, password: datos.password ?? null });
        setCopiado(false);
        setForm(vacio);
        if (otro) primerCampo.current?.focus();
        else setAbierto(false);
      }
    } catch (err) {
      setError(mensajeError(err, "No se pudo guardar el usuario."));
    } finally {
      setGuardando(false);
    }
  }

  async function desactivar(u: UsuarioAdmin) {
    if (!window.confirm(`¿Desactivar a ${u.nombre} ${u.apellido}? Ya no podrá iniciar sesión, pero se conserva su historial de pedidos.`)) return;
    setError(""); setMensaje("");
    try {
      await desactivarUsuario(u.id_user);
      setUsuarios((lista) => lista.filter((x) => x.id_user !== u.id_user));
      if (editando?.id_user === u.id_user) cerrar();
      setMensaje(`${u.nombre} ${u.apellido} fue desactivado.`);
    } catch (err) {
      setError(mensajeError(err, "No se pudo desactivar el usuario."));
    }
  }

  async function copiarAcceso() {
    if (!creado) return;
    const texto = `Tu cuenta de Jonetsu\nCorreo: ${creado.email}${creado.password ? `\nContraseña: ${creado.password}` : ""}`;
    try { await navigator.clipboard.writeText(texto); setCopiado(true); }
    catch { setCopiado(false); }
  }

  const filtros = [
    { id: "todos", nombre: "Todos" },
    { id: "cuenta", nombre: "Con contraseña" },
    { id: "invitado", nombre: "Sin contraseña" },
    { id: "admin", nombre: "Administradores" },
  ] as const;

  return (
    <div className="grid gap-8">
      <Encabezado titulo="Usuarios" descripcion="Registra clientes en segundos, consulta sus datos de contacto y actualízalos cuando cambien.">
        {!abierto && <button type="button" className={boton} onClick={nuevo}>+ Nuevo usuario</button>}
      </Encabezado>

      {error && <Aviso onCerrar={() => setError("")}>{error}</Aviso>}
      {mensaje && <Aviso tipo="ok" onCerrar={() => setMensaje("")}>{mensaje}</Aviso>}

      {creado && (
        <div role="status" className="grid gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5">
          <p className="font-medium text-emerald-900">✓ {creado.nombre} quedó registrado.</p>
          <dl className="grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="text-ink/60">Correo</dt><dd className="font-mono">{creado.email}</dd>
            {creado.password ? (
              <><dt className="text-ink/60">Contraseña</dt><dd className="font-mono">{creado.password}</dd></>
            ) : (
              <><dt className="text-ink/60">Tipo</dt><dd>Sin contraseña: entra con un código que le llega al correo.</dd></>
            )}
          </dl>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={botonBorde} onClick={copiarAcceso}>{copiado ? "Copiado ✓" : "Copiar datos de acceso"}</button>
            <button type="button" className={botonBorde} onClick={() => setCreado(null)}>Listo</button>
          </div>
          {creado.password && <p className="text-xs text-ink/60">Comparte la contraseña con el cliente ahora: por seguridad no se vuelve a mostrar.</p>}
        </div>
      )}

      {abierto && (
        <form noValidate onSubmit={guardar} className="grid gap-6 rounded-2xl border border-ink/15 bg-mist/10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl">{editando ? `Editar a ${editando.nombre}` : "Nuevo usuario"}</h3>
            <button type="button" className={botonBorde} onClick={cerrar}>Cancelar</button>
          </div>

          {!editando && (
            <fieldset className="grid gap-3">
              <legend className="mb-2 text-sm font-medium">¿Qué tipo de usuario es?</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {([
                  { id: "cuenta", titulo: "Con contraseña", texto: "Entra con su correo y la contraseña que le des (o con un código)." },
                  { id: "invitado", titulo: "Sin contraseña", texto: "Entra con un código que le llega al correo. Puede crear una contraseña desde su perfil." },
                ] as const).map((op) => (
                  <label key={op.id} className={`cursor-pointer rounded-xl border p-4 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sun ${tipo === op.id ? "border-ink bg-paper shadow-sm" : "border-ink/15 hover:border-ink/40"}`}>
                    <input type="radio" name="tipo" value={op.id} checked={tipo === op.id} onChange={() => { setTipo(op.id); setErrores((e) => ({ ...e, password: undefined })); }} className="sr-only" />
                    <span className="flex items-center gap-2 font-medium">
                      <span aria-hidden="true" className={`grid h-4 w-4 place-items-center rounded-full border ${tipo === op.id ? "border-ink" : "border-ink/40"}`}>
                        {tipo === op.id && <span className="h-2 w-2 rounded-full bg-ink" />}
                      </span>
                      {op.titulo}
                    </span>
                    <span className="mt-1 block text-sm text-ink/60">{op.texto}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo ref={primerCampo} label="Nombre" autoComplete="off" required maxLength={100} value={form.nombre} error={errores.nombre} onChange={(e) => cambiar("nombre", e.target.value)} />
            <Campo label="Apellido" autoComplete="off" required maxLength={100} value={form.apellido} error={errores.apellido} onChange={(e) => cambiar("apellido", e.target.value)} />
            <Campo label="Correo electrónico" type="email" inputMode="email" autoComplete="off" required maxLength={254} placeholder="ana@correo.com" value={form.email} error={errores.email} onChange={(e) => cambiar("email", e.target.value)} />
            <Campo label="Teléfono" type="tel" inputMode="tel" autoComplete="off" required placeholder="9999-8888" ayuda="8 dígitos para Honduras; agrega +código si es de otro país." value={form.telefono} error={errores.telefono} onChange={(e) => cambiar("telefono", e.target.value)} />
          </div>

          {(tipo === "cuenta" || editando) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                label={editando ? "Nueva contraseña (opcional)" : "Contraseña"}
                type={verClave ? "text" : "password"}
                autoComplete="new-password"
                required={!editando}
                maxLength={128}
                value={form.password}
                error={errores.password}
                ayuda={editando ? (editando.cuenta ? "Déjala vacía para no cambiarla." : "Escribe una si también quiere entrar con contraseña.") : "Mínimo 8 caracteres. Usa «Generar» para crear una segura."}
                onChange={(e) => cambiar("password", e.target.value)}
                extra={
                  <>
                    <button type="button" className={`${botonBorde} px-4`} onClick={() => setVerClave((v) => !v)} aria-pressed={verClave}>{verClave ? "Ocultar" : "Ver"}</button>
                    <button type="button" className={`${botonBorde} px-4`} onClick={() => { cambiar("password", generarPassword()); setVerClave(true); }}>Generar</button>
                  </>
                }
              />
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="submit" className={boton} disabled={guardando}>{guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear usuario"}</button>
            {!editando && (
              <button type="submit" name="otro" className={botonBorde} disabled={guardando}>Crear y agregar otro</button>
            )}
          </div>
        </form>
      )}

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
            {filtros.map((f) => (
              <button key={f.id} type="button" aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}
                className={`rounded-full px-4 py-2 text-sm transition ${filtro === f.id ? "bg-ink text-paper" : "bg-mist/15 hover:bg-mist/30"}`}>
                {f.nombre} <span className="opacity-60">{conteo[f.id]}</span>
              </button>
            ))}
          </div>
          <input type="search" aria-label="Buscar usuarios" className={`${campo} sm:max-w-xs`} placeholder="Nombre, correo o teléfono…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>

        {cargando ? <p role="status">Cargando usuarios…</p> : filtrados.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/20 p-10 text-center text-ink/60">
            {usuarios.length === 0 ? "Todavía no hay usuarios registrados." : "Ningún usuario coincide con la búsqueda."}
          </div>
        ) : (
          <>
          {/* Móvil: tarjetas para que las acciones siempre queden visibles */}
          <ul className="grid gap-3 md:hidden">
            {filtrados.map((u) => {
              const soyYo = u.id_user === sesion?.id;
              return (
                <li key={u.id_user} className="grid gap-3 rounded-2xl border border-ink/15 p-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{u.nombre} {u.apellido}{soyYo && <span className="ml-1 text-xs text-ink/50">(tú)</span>}</p>
                    {u.rol === "admin" ? <Insignia tono="oscuro">Admin</Insignia> : u.cuenta ? <Insignia>Cliente</Insignia> : <Insignia>Cliente · sin contraseña</Insignia>}
                  </div>
                  <div className="text-ink/70">
                    <a className="block break-all underline-offset-2 hover:underline" href={`mailto:${u.email}`}>{u.email}</a>
                    <a className="underline-offset-2 hover:underline" href={`tel:${u.telefono}`}>{u.telefono}</a>
                    <span className="text-ink/45"> · desde {fecha(u.created_at)}</span>
                  </div>
                  {!soyYo && (
                    <div className="flex gap-2">
                      <button type="button" className={`${botonBorde} flex-1 py-2`} onClick={() => editar(u)}>Editar</button>
                      {u.rol !== "admin" && <button type="button" className={`${botonPeligro} flex-1`} onClick={() => desactivar(u)}>Desactivar</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto rounded-2xl border border-ink/15 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist/10 text-xs uppercase tracking-wide text-ink/60">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Nombre</th>
                  <th scope="col" className="px-4 py-3 font-medium">Contacto</th>
                  <th scope="col" className="px-4 py-3 font-medium">Tipo</th>
                  <th scope="col" className="px-4 py-3 font-medium">Registro</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {filtrados.map((u) => {
                  const soyYo = u.id_user === sesion?.id;
                  return (
                    <tr key={u.id_user} className={editando?.id_user === u.id_user ? "bg-sun/5" : "hover:bg-mist/5"}>
                      <td className="px-4 py-3 font-medium">{u.nombre} {u.apellido}{soyYo && <span className="ml-2 text-xs text-ink/50">(tú)</span>}</td>
                      <td className="px-4 py-3"><p>{u.email}</p><p className="text-ink/55">{u.telefono}</p></td>
                      <td className="px-4 py-3">
                        {u.rol === "admin" ? <Insignia tono="oscuro">Admin</Insignia> : u.cuenta ? <Insignia>Cliente</Insignia> : <Insignia>Cliente · sin contraseña</Insignia>}
                      </td>
                      <td className="px-4 py-3 text-ink/60">{fecha(u.created_at)}</td>
                      <td className="px-4 py-3">
                        {soyYo ? <p className="text-right text-xs text-ink/50">Edita tu cuenta desde tu perfil</p> : (
                          <div className="flex justify-end gap-2">
                            <button type="button" className="rounded-full px-3 py-1.5 font-medium hover:bg-mist/20" onClick={() => editar(u)}>Editar</button>
                            {u.rol !== "admin" && <button type="button" className="rounded-full px-3 py-1.5 text-sun hover:bg-sun/10" onClick={() => desactivar(u)}>Desactivar</button>}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}
