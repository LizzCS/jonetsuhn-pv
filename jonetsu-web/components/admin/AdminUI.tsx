"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode, type TextareaHTMLAttributes } from "react";

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";
export const boton = `rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper transition hover:bg-ink/85 disabled:cursor-wait disabled:opacity-60 ${focus}`;
export const botonBorde = `rounded-full border border-ink/25 px-5 py-2.5 text-sm font-medium transition hover:border-ink disabled:cursor-wait disabled:opacity-60 ${focus}`;
export const botonPeligro = `rounded-full border border-sun/50 px-4 py-2 text-sm font-medium text-sun transition hover:bg-sun/10 disabled:cursor-wait disabled:opacity-60 ${focus}`;
export const campo = `w-full rounded-xl border border-ink/20 bg-paper px-4 py-3 text-base outline-none transition focus:border-ink focus:ring-2 focus:ring-mist/40`;

export function Aviso({ children, tipo = "error", onCerrar }: { children: ReactNode; tipo?: "error" | "ok"; onCerrar?: () => void }) {
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${tipo === "error" ? "bg-sun/10 text-sun" : "bg-mist/20 text-ink"}`}>
      <p>{tipo === "ok" ? "✓ " : ""}{children}</p>
      {onCerrar && (
        <button type="button" aria-label="Cerrar aviso" className={`-my-1 rounded-full px-2 text-lg leading-none opacity-60 hover:opacity-100 ${focus}`} onClick={onCerrar}>×</button>
      )}
    </div>
  );
}

// Encabezado de cada sección del panel
export function Encabezado({ titulo, descripcion, children }: { titulo: string; descripcion: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-3xl">{titulo}</h2>
        <p className="mt-2 max-w-2xl text-ink/65">{descripcion}</p>
      </div>
      {children}
    </div>
  );
}

export function Insignia({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "alerta" | "exito" | "oscuro" }) {
  const tonos = {
    neutro: "bg-mist/20 text-ink",
    alerta: "bg-sun/15 text-sun",
    exito: "bg-emerald-100 text-emerald-800",
    oscuro: "bg-ink text-paper",
  };
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${tonos[tono]}`}>{children}</span>;
}

type CampoProps = { label: string; ayuda?: string; error?: string; extra?: ReactNode } & ComponentProps<"input">;

// Campo con etiqueta, texto de ayuda y error en línea
export function Campo({ label, ayuda, error, extra, ...props }: CampoProps) {
  const id = useId();
  const descripcion = error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined;
  return (
    <div className="grid content-start gap-2 text-sm font-medium">
      <label htmlFor={id}>
        {label}
        {props.required && <span className="text-sun" aria-hidden="true"> *</span>}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={descripcion}
          {...props}
          className={`${campo} ${error ? "border-sun" : ""} ${props.className ?? ""}`}
        />
        {extra}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-xs font-normal text-sun">{error}</p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="text-xs font-normal text-ink/55">{ayuda}</p>
      ) : null}
    </div>
  );
}

export function Area({ label, ...props }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <textarea {...props} className={`${campo} min-h-28 resize-y ${props.className ?? ""}`} />
    </label>
  );
}

// Selector de foto con vista previa. "actual" es la imagen ya guardada.
export function FotoInput({ onChange, actual }: { onChange: (archivo: File | null) => void; actual?: string | null }) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista); }, [vista]);

  function elegir(f: File | null) {
    // Se revisa al elegir, no al guardar: el archivo inválido no queda seleccionado
    if (f && !/^image\/(jpeg|png|webp)$/.test(f.type)) {
      setError(`«${f.name}» no es JPG, PNG ni WEBP. Elige otra imagen.`);
      if (input.current) input.current.value = "";
      return;
    }
    if (f && f.size > 5 * 1024 * 1024) {
      setError(`«${f.name}» pesa ${(f.size / 1024 / 1024).toFixed(1)} MB; el máximo es 5 MB. Prueba con una foto más liviana.`);
      if (input.current) input.current.value = "";
      return;
    }
    setError("");
    setArchivo(f);
    setVista(f ? URL.createObjectURL(f) : null);
    onChange(f);
  }

  const imagen = vista ?? actual ?? null;
  return (
    <div className="grid gap-2 text-sm font-medium">
      <span>Fotografía</span>
      <div className="flex items-center gap-4 rounded-xl border border-dashed border-ink/25 bg-paper p-3">
        <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-lg bg-mist/20 text-xs font-normal text-ink/40" style={imagen ? { backgroundImage: `url('${imagen}')`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
          {!imagen && "Sin foto"}
        </div>
        <div className="grid min-w-0 gap-1">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${botonBorde} px-4 py-2`} onClick={() => input.current?.click()}>{imagen ? "Cambiar foto" : "Elegir foto"}</button>
            {archivo && <button type="button" className="px-2 text-sm text-ink/60 underline" onClick={() => { elegir(null); if (input.current) input.current.value = ""; }}>Quitar</button>}
          </div>
          {error
            ? <p role="alert" className="text-xs font-normal text-sun">{error}</p>
            : <p className="truncate text-xs font-normal text-ink/55">{archivo ? archivo.name : "JPG, PNG o WEBP · máximo 5 MB"}</p>}
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Fotografía" onChange={(e) => elegir(e.currentTarget.files?.[0] ?? null)} />
      </div>
    </div>
  );
}

// Lista vacía o sin resultados
export function Vacio({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-ink/20 p-10 text-center text-ink/60">{children}</div>;
}

// Pastillas de filtro con conteo
export function Filtros<T extends string>({ opciones, valor, onCambio, etiqueta }: {
  opciones: { id: T; nombre: string; total?: number; resaltar?: boolean }[];
  valor: T;
  onCambio: (v: T) => void;
  etiqueta: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => onCambio(o.id)}
          className={`rounded-full px-4 py-2 text-sm transition ${focus} ${valor === o.id ? "bg-ink text-paper" : o.resaltar ? "bg-sun/15 text-sun hover:bg-sun/25" : "bg-mist/15 hover:bg-mist/30"}`}>
          {o.nombre}{o.total !== undefined && <span className="ml-1 opacity-60">{o.total}</span>}
        </button>
      ))}
    </div>
  );
}

// Evento con el número de pagos por revisar (lo escucha el contador del menú)
export const EVENTO_POR_REVISAR = "jonetsu:pagos-por-revisar";

export const mensajeError = (e: unknown, porDefecto: string) =>
  e instanceof Error && e.message ? e.message : porDefecto;
