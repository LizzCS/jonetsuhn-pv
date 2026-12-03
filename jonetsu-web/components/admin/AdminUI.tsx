"use client";

import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";
export const boton = `rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper transition hover:bg-ink/85 disabled:cursor-wait disabled:opacity-60 ${focus}`;
export const botonBorde = `rounded-full border border-ink/25 px-5 py-2.5 text-sm font-medium transition hover:border-ink ${focus}`;
export const campo = `w-full rounded-xl border border-ink/20 bg-paper px-4 py-3 text-base outline-none focus:border-sun ${focus}`;

export function Aviso({ children, tipo = "error" }: { children: ReactNode; tipo?: "error" | "ok" }) {
  return (
    <p role={tipo === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${tipo === "error" ? "bg-sun/10 text-sun" : "bg-mist/20 text-ink"}`}>
      {children}
    </p>
  );
}

export function Campo({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <input {...props} className={`${campo} ${props.className ?? ""}`} />
    </label>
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

export function FotoInput({ onChange }: { onChange: (archivo: File | null) => void }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      Fotografía (JPG, PNG o WEBP, máximo 5 MB)
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className={`${campo} file:mr-3 file:rounded-full file:border-0 file:bg-mist/20 file:px-3 file:py-1 file:text-sm`}
        onChange={(e) => onChange(e.currentTarget.files?.[0] ?? null)}
      />
    </label>
  );
}