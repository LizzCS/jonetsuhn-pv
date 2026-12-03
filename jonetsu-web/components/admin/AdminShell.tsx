"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError, aSesion, type UsuarioApi } from "@/lib/api";
import { cerrarSesion, guardarSesion } from "@/lib/session";
import { botonBorde, focus } from "./AdminUI";

const enlaces = [
  { href: "/admin/servicios", nombre: "Servicios" },
  { href: "/admin/menu", nombre: "Menú" },
  { href: "/admin/tickets", nombre: "Tickets" },
];

type Perfil = { sub: string; role: string };

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [estado, setEstado] = useState<"cargando" | "admin" | "denegado">("cargando");

  useEffect(() => {
    let activo = true;
    api<Perfil>("/auth/profile")
      .then(async (perfil) => {
        if (!activo) return;
        if (perfil.role !== "admin") {
          setEstado("denegado");
          return;
        }
        // Recupera la información visible de la sesión al abrir otra pestaña.
        const usuario = await api<UsuarioApi>(`/users/${perfil.sub}`);
        if (!activo) return;
        guardarSesion(aSesion(usuario));
        setEstado("admin");
      })
      .catch((error: unknown) => {
        if (!activo) return;
        if (error instanceof ApiError && error.status === 401) {
          cerrarSesion();
          router.replace("/login");
        } else {
          setEstado("denegado");
        }
      });
    return () => { activo = false; };
  }, [router]);

  if (estado === "cargando") {
    return <main className="mx-auto min-h-[60vh] max-w-6xl px-6 py-20" role="status">Verificando acceso administrativo…</main>;
  }
  if (estado === "denegado") {
    return (
      <main className="mx-auto min-h-[60vh] max-w-xl px-6 py-20">
        <h1 className="font-display text-3xl">Acceso restringido</h1>
        <p className="mt-4 text-ink/70">Esta sección requiere una sesión de administrador activa.</p>
        <Link className={`${botonBorde} mt-6 inline-block`} href="/">Volver al inicio</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-6xl px-6 py-12 sm:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sun">Jonetsu · Administración</p>
      <h1 className="mt-3 font-display text-[clamp(2rem,5vw,3.3rem)]">Panel administrativo</h1>
      <nav aria-label="Administración" className="mt-8 flex flex-wrap gap-2 border-b border-ink/10 pb-5">
        {enlaces.map(({ href, nombre }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className={`rounded-full px-5 py-2.5 text-sm font-medium transition ${focus} ${pathname === href ? "bg-ink text-paper" : "bg-mist/15 text-ink hover:bg-mist/30"}`}
          >
            {nombre}
          </Link>
        ))}
      </nav>
      <div className="py-8">{children}</div>
    </main>
  );
}