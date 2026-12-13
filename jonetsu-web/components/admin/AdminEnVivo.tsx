"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  marcarLlegada, obtenerEventos, obtenerHorarios, obtenerTickets, servirPlato,
  type EstadoTicketAdmin, type EventoAdmin, type HorarioAdmin, type TicketAdmin,
} from "@/lib/admin-api";
import { hora12, imagenProducto, soloHora } from "@/lib/api";
import { MINUTOS_POR_BLOQUE } from "@/lib/tickets";
import { Aviso, botonBorde, campo, focus, Insignia, mensajeError, Vacio } from "./AdminUI";

// Pantalla del servicio (tablet en la puerta o en la cocina):
// Pagado → [Llegó] → Atendiendo (la cocina tacha cada plato) → Entregado.
// Se actualiza sola para que varias pantallas vean lo mismo.
const SEGUNDOS_ACTUALIZAR = 10;

type Item = TicketAdmin["items"][number];

const hoy = () => new Date().toLocaleDateString("en-CA"); // AAAA-MM-DD local
const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const aMinutos = (iso: string) => { const [h, m] = soloHora(iso).split(":").map(Number); return h * 60 + m; };
const horaDe = (iso: string) => new Date(iso).toLocaleTimeString("es-HN", { hour: "numeric", minute: "2-digit" });

const pagado = (e: EstadoTicketAdmin) => e === "confirmado" || e === "entregado";
const atendiendo = (t: TicketAdmin) => t.estado === "confirmado" && !!t.llego_en;

// En cada hora: primero quien falta por llegar, al final lo ya entregado
const orden: Record<EstadoTicketAdmin, number> = { confirmado: 0, pago_en_revision: 1, reservado: 2, entregado: 3, cancelado: 4 };
const etiqueta: Record<EstadoTicketAdmin, string> = {
  confirmado: "Pagado", pago_en_revision: "Pago por revisar", reservado: "Esperando pago", entregado: "Entregado", cancelado: "Cancelado",
};
const tono: Record<EstadoTicketAdmin, "neutro" | "alerta" | "exito" | "oscuro"> = {
  confirmado: "exito", pago_en_revision: "alerta", reservado: "neutro", entregado: "oscuro", cancelado: "neutro",
};

const platosDe = (t: TicketAdmin) => t.items.reduce((n, i) => n + i.cantidad, 0);

function fechaLarga(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-HN", { weekday: "long", day: "numeric", month: "long" });
}

// El de hoy; si no hay, el próximo; si no, el más reciente
function servicioPorDefecto(eventos: EventoAdmin[]) {
  const d = hoy();
  const lista = [...eventos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return lista.find((e) => e.fecha.slice(0, 10) >= d) ?? lista.at(-1);
}

export default function AdminEnVivo() {
  const [eventos, setEventos] = useState<EventoAdmin[]>([]);
  const [idEvento, setIdEvento] = useState("");
  const [horarios, setHorarios] = useState<HorarioAdmin[]>([]);
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [ahora, setAhora] = useState(minutosAhora);
  // Cambios enviados que aún no responden: mientras haya, la recarga
  // automática no pisa lo que se ve en pantalla
  const enCurso = useRef(0);

  useEffect(() => {
    let vigente = true;
    obtenerEventos()
      .then((e) => { if (vigente) { setEventos(e); setIdEvento(servicioPorDefecto(e)?.id_evento ?? ""); if (!e.length) setCargando(false); } })
      .catch((e: unknown) => { if (vigente) { setError(mensajeError(e, "No se pudieron cargar los servicios.")); setCargando(false); } });
    return () => { vigente = false; };
  }, []);

  const traer = useCallback(async (id: string) => {
    const [h, t] = await Promise.all([obtenerHorarios(id), obtenerTickets(id)]);
    if (enCurso.current > 0) return;
    setHorarios(h); setTickets(t); setAhora(minutosAhora()); setError("");
  }, []);

  useEffect(() => {
    if (!idEvento) return;
    let vigente = true;
    const ciclo = () => {
      traer(idEvento)
        .catch((e: unknown) => { if (vigente) setError(mensajeError(e, "No se pudo actualizar. Se reintenta solo.")); })
        .finally(() => { if (vigente) setCargando(false); });
    };
    ciclo();
    const intervalo = window.setInterval(ciclo, SEGUNDOS_ACTUALIZAR * 1000);
    return () => { vigente = false; window.clearInterval(intervalo); };
  }, [idEvento, traer]);

  // Cambia la pantalla al instante y luego lo guarda; si falla, vuelve a
  // pedir los datos para mostrar lo que de verdad quedó guardado
  async function cambiar(id: string, local: (t: TicketAdmin) => TicketAdmin, guardar: () => Promise<{ estado: EstadoTicketAdmin }>) {
    setError("");
    setTickets((lista) => lista.map((t) => (t.id_ticket === id ? local(t) : t)));
    enCurso.current++;
    try {
      const r = await guardar();
      setTickets((lista) => lista.map((t) => (t.id_ticket === id ? { ...t, estado: r.estado } : t)));
    } catch (e) {
      setError(mensajeError(e, "No se pudo guardar el cambio."));
      enCurso.current--;
      await traer(idEvento).catch(() => {});
      return;
    }
    enCurso.current--;
  }

  async function llego(t: TicketAdmin, valor: boolean) {
    setOcupado(t.id_ticket);
    await cambiar(t.id_ticket, (x) => ({ ...x, llego_en: valor ? new Date().toISOString() : null }), () => marcarLlegada(t.id_ticket, valor));
    setOcupado(null);
  }

  // Un toque en un plato servido lo destacha; en uno pendiente, lo tacha
  function servir(t: TicketAdmin, item: Item, tachar: boolean) {
    const servidos = Math.min(item.cantidad, Math.max(0, item.servidos + (tachar ? 1 : -1)));
    const items = t.items.map((i) => (i.id_item === item.id_item ? { ...i, servidos } : i));
    const completo = items.every((i) => i.servidos >= i.cantidad);
    void cambiar(t.id_ticket, (x) => ({ ...x, items, estado: completo ? "entregado" : "confirmado" }), () => servirPlato(t.id_ticket, item.id_item, servidos));
  }

  const evento = eventos.find((e) => e.id_evento === idEvento);
  const esHoy = evento?.fecha.slice(0, 10) === hoy();
  const vigentes = useMemo(() => tickets.filter((t) => t.estado !== "cancelado"), [tickets]);

  const resumen = useMemo(() => {
    const pagados = vigentes.filter((t) => pagado(t.estado));
    const porPlato = new Map<string, { nombre: string; foto: string | null; vendidos: number }>();
    for (const t of pagados) for (const i of t.items) {
      const p = porPlato.get(i.id_producto) ?? { nombre: i.producto.nombre, foto: i.producto.imagen_url ? imagenProducto(i.id_producto) : null, vendidos: 0 };
      p.vendidos += i.cantidad;
      porPlato.set(i.id_producto, p);
    }
    return {
      pedidos: vigentes.length,
      platos: pagados.reduce((n, t) => n + platosDe(t), 0),
      entregados: `${vigentes.filter((t) => t.estado === "entregado").length} / ${pagados.length}`,
      porConfirmar: vigentes.length - pagados.length,
      porPlato: [...porPlato.entries()].sort((a, b) => b[1].vendidos - a[1].vendidos || a[1].nombre.localeCompare(b[1].nombre)),
    };
  }, [vigentes]);

  const q = busqueda.trim().toLocaleLowerCase();
  const coincide = useCallback((t: TicketAdmin) => !q || `${t.codigo_acceso} ${t.codigo_acceso.replace("-", "")} ${t.user.nombre} ${t.user.apellido}`.toLocaleLowerCase().includes(q), [q]);

  // Quienes ya llegaron y esperan su comida, en orden de llegada
  const enAtencion = useMemo(
    () => vigentes.filter((t) => atendiendo(t) && coincide(t)).sort((a, b) => (a.llego_en ?? "").localeCompare(b.llego_en ?? "")),
    [vigentes, coincide],
  );

  const horas = useMemo(() => [...horarios]
    .sort((a, b) => a.hora.localeCompare(b.hora))
    .map((h) => {
      const todos = vigentes.filter((t) => t.id_horario === h.id_horario);
      return {
        horario: h,
        todos,
        lista: todos.filter((t) => !atendiendo(t) && coincide(t)).sort((a, b) => orden[a.estado] - orden[b.estado] || a.user.nombre.localeCompare(b.user.nombre)),
      };
    }), [horarios, vigentes, coincide]);

  if (!cargando && eventos.length === 0) {
    return <Vacio>No hay servicios todavía. Crea uno en la pestaña Servicios.</Vacio>;
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-3 font-display text-3xl">
            En vivo
            {esHoy && <span className="flex items-center gap-1.5 rounded-full bg-sun/15 px-3 py-1 font-sans text-sm font-medium text-sun"><span className="size-2 animate-pulse rounded-full bg-sun" aria-hidden="true" />Hoy</span>}
          </h2>
          <p className="mt-2 text-ink/65">Marca quién llegó y tacha cada plato al servirlo.</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <select aria-label="Servicio" className={`${campo} min-w-0 flex-1 py-2.5 sm:w-auto sm:flex-none`} value={idEvento} onChange={(e) => { setCargando(true); setIdEvento(e.target.value); setBusqueda(""); }}>
            {[...eventos].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((e) => (
              <option key={e.id_evento} value={e.id_evento}>{e.fecha.slice(0, 10)} · {e.nombre}</option>
            ))}
          </select>
          <button type="button" aria-label="Actualizar" title="Actualizar" className={`${botonBorde} shrink-0`} onClick={() => void traer(idEvento).catch((e: unknown) => setError(mensajeError(e, "No se pudo actualizar.")))}>↻</button>
        </div>
      </div>

      {error && <Aviso onCerrar={() => setError("")}>{error}</Aviso>}
      {evento && !esHoy && !cargando && (
        <p role="status" className="rounded-xl border border-ink/15 bg-mist/10 px-4 py-3 text-ink/80">
          Este servicio es el <strong className="font-medium first-letter:uppercase">{fechaLarga(evento.fecha)}</strong>. «Llegó» y tachar platos se activan ese día.
        </p>
      )}

      {evento && (
        <section aria-label="Resumen del servicio" className="grid gap-3">
          <p className="text-sm text-ink/60 first-letter:uppercase">{evento.nombre} · {fechaLarga(evento.fecha)}</p>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { titulo: "Pedidos", valor: resumen.pedidos },
              { titulo: "Platos vendidos", valor: resumen.platos },
              { titulo: "Entregados", valor: resumen.entregados },
              { titulo: "Por confirmar", valor: resumen.porConfirmar, alerta: resumen.porConfirmar > 0 },
            ].map((d) => (
              <div key={d.titulo} className="rounded-2xl border border-ink/10 bg-mist/10 p-4">
                <dt className="text-sm text-ink/60">{d.titulo}</dt>
                <dd className={`mt-1 font-display text-4xl ${d.alerta ? "text-sun" : ""}`}>{d.valor}</dd>
              </div>
            ))}
          </dl>
          {resumen.porPlato.length > 0 && (
            <ul aria-label="Vendidos por plato" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {resumen.porPlato.map(([id, p]) => (
                <li key={id} className="flex items-center gap-3 rounded-xl border border-ink/10 p-2 pr-4">
                  <span aria-hidden="true" className="size-12 shrink-0 rounded-lg bg-mist/20 bg-cover bg-center" style={p.foto ? { backgroundImage: `url('${p.foto}')` } : undefined} />
                  <span className="min-w-0 flex-1 truncate font-medium">{p.nombre}</span>
                  <span className="font-display text-3xl">{p.vendidos}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <input type="search" aria-label="Buscar por nombre o código" className={`${campo} sm:max-w-sm`} placeholder="Buscar por nombre o código…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />

      {cargando ? <p role="status">Cargando el servicio…</p> : (
        <>
          {/* Atendiendo ahora: lo que la cocina tiene que sacar */}
          <section aria-labelledby="atendiendo" className="rounded-2xl border-2 border-sun/60 bg-sun/5">
            <h3 id="atendiendo" className="flex items-center justify-between gap-2 px-5 pt-4 font-display text-2xl">
              Atendiendo ahora
              <span className="rounded-full bg-sun px-3 py-0.5 font-sans text-base font-medium text-paper">{enAtencion.length}</span>
            </h3>
            {enAtencion.length === 0 ? (
              <p className="px-5 pt-2 pb-5 text-ink/55">Nadie esperando. Cuando llegue alguien, toca «Llegó» en su pedido.</p>
            ) : (
              <ul className="grid gap-3 p-4 lg:grid-cols-2">
                {enAtencion.map((t) => (
                  <li key={t.id_ticket} className="grid gap-3 rounded-xl bg-paper p-4 shadow-sm ring-1 ring-ink/10">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-lg font-medium">{t.user.nombre} {t.user.apellido}</p>
                      <p className="font-mono text-sm tracking-wider text-ink/60">{t.codigo_acceso}</p>
                    </div>
                    <p className="-mt-2 text-sm text-ink/55">
                      Llegó {t.llego_en ? horaDe(t.llego_en) : ""} · reservó a las {hora12(t.horario.hora)}
                    </p>
                    <Platos ticket={t} onServir={servir} />
                    {t.items.every((i) => i.servidos === 0) && (
                      <button type="button" disabled={ocupado === t.id_ticket} onClick={() => llego(t, false)} className={`justify-self-start text-sm text-ink/50 underline underline-offset-4 hover:text-ink ${focus}`}>
                        Deshacer llegada
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {horas.length === 0 ? <Vacio>Este servicio no tiene horarios.</Vacio> : (
            <div className="grid gap-5">
              {horas.map(({ horario: h, todos, lista }) => {
                const inicio = aMinutos(h.hora);
                const ahoraAqui = esHoy && ahora >= inicio && ahora < inicio + MINUTOS_POR_BLOQUE;
                if (q && lista.length === 0) return null;
                return (
                  <section key={h.id_horario} aria-label={hora12(h.hora)} className={`overflow-hidden rounded-2xl border ${ahoraAqui ? "border-sun" : "border-ink/15"}`}>
                    <header className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 ${ahoraAqui ? "bg-sun/10" : "bg-mist/10"}`}>
                      <h3 className="flex items-center gap-2 font-display text-2xl">
                        {hora12(h.hora)}
                        {ahoraAqui && <span className="rounded-full bg-sun px-2.5 py-0.5 font-sans text-xs font-medium text-paper">Ahora</span>}
                      </h3>
                      <p className="text-sm text-ink/60">{todos.length} {todos.length === 1 ? "pedido" : "pedidos"} · {todos.reduce((n, t) => n + platosDe(t), 0)} platos</p>
                    </header>
                    {lista.length === 0 ? (
                      <p className="px-5 py-4 text-sm text-ink/50">{todos.length ? "Todos ya llegaron." : "Nadie reservó a esta hora."}</p>
                    ) : (
                      <ul className="divide-y divide-ink/10">
                        {lista.map((t) => (
                          <li key={t.id_ticket} className={`grid gap-3 px-4 py-4 sm:grid-cols-[9rem_1fr_auto] sm:px-5 sm:items-center ${t.estado === "entregado" ? "opacity-55" : ""}`}>
                            <p className="font-mono text-lg tracking-wider">{t.codigo_acceso}</p>
                            <div className="min-w-0">
                              <p className="text-lg font-medium">{t.user.nombre} {t.user.apellido}</p>
                              {t.estado === "entregado" && t.llego_en
                                ? <Platos ticket={t} onServir={servir} compacto />
                                : <p className="text-base text-ink/70">{t.items.map((i) => `${i.cantidad} × ${i.producto.nombre}`).join(" · ")}</p>}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                              <Insignia tono={tono[t.estado]}>{etiqueta[t.estado]}</Insignia>
                              {t.estado === "confirmado" && (
                                <button type="button" disabled={ocupado !== null || !esHoy} onClick={() => llego(t, true)}
                                  title={esHoy ? undefined : "Solo el día del servicio"}
                                  className={`min-w-32 rounded-full bg-ink px-5 py-3 text-base font-medium text-paper transition hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`}>
                                  {ocupado === t.id_ticket ? "…" : "Llegó"}
                                </button>
                              )}
                              {t.estado === "pago_en_revision" && (
                                <Link href={`/admin/tickets?q=${encodeURIComponent(t.codigo_acceso)}`} className={`${botonBorde} min-w-32 py-3 text-center text-base`}>Revisar pago</Link>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Un botón por cada plato pedido (2 Tonkotsu = 2 botones). Tocar tacha
// el plato como servido; tocar uno tachado lo destacha.
function Platos({ ticket: t, onServir, compacto = false }: {
  ticket: TicketAdmin;
  onServir: (t: TicketAdmin, item: Item, tachar: boolean) => void;
  compacto?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label={`Platos de ${t.user.nombre}`}>
      {t.items.flatMap((i) => Array.from({ length: i.cantidad }, (_, n) => {
        const servido = n < i.servidos;
        return (
          <li key={`${i.id_item}-${n}`}>
            <button type="button" aria-pressed={servido} onClick={() => onServir(t, i, !servido)}
              title={servido ? "Servido. Toca para destachar" : "Toca cuando se sirva"}
              className={`flex items-center gap-2 rounded-xl border text-left transition ${compacto ? "px-3 py-1.5 text-sm" : "px-4 py-3 text-base"} ${focus} ${
                servido ? "border-ink/10 bg-ink/5 text-ink/45 line-through" : "border-ink/25 bg-paper font-medium hover:border-ink"
              }`}>
              <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-md border ${servido ? "border-exito bg-exito text-paper" : "border-ink/40"}`}>
                {servido && "✓"}
              </span>
              {i.producto.nombre}
            </button>
          </li>
        );
      }))}
    </ul>
  );
}
