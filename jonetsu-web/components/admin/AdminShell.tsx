"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError, aSesion, type UsuarioApi } from "@/lib/api";
import { cerrarSesion, guardarSesion } from "@/lib/session";
import { botonBorde, EVENTO_POR_REVISAR, focus } from "./AdminUI";

const enlaces = [
  { href: "/admin/tickets", nombre: "Pedidos", detalle: "Pagos y entregas" },
  { href: "/admin/usuarios", nombre: "Usuarios", detalle: "Clientes y accesos" },
  { href: "/admin/servicios", nombre: "Servicios", detalle: "Fechas y horarios" },
  { href: "/admin/menu", nombre: "Menú", detalle: "Platos y precios" },
];

type Perfil = { sub: string; role: string };

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [estado, setEstado] = useState<"cargando" | "admin" | "denegado">("cargando");
  const [porRevisar, setPorRevisar] = useState(0);

  // Pagos esperando revisión: se muestran en la pestaña Pedidos desde
  // cualquier sección. Se actualiza al cambiar de sección.
  useEffect(() => {
    if (estado !== "admin") return;
    let vigente = true;
    api<unknown[]>("/tickets?estado=pago_en_revision")
      .then((t) => { if (vigente) setPorRevisar(t.length); })
      .catch(() => {});
    return () => { vigente = false; };
  }, [estado, pathname]);

  // La sección Pedidos avisa del nuevo total cada vez que recarga su lista
  // (al aprobar, rechazar, cancelar o pulsar Actualizar).
  useEffect(() => {
    const alCambiar = (e: Event) => setPorRevisar((e as CustomEvent<number>).detail);
    window.addEventListener(EVENTO_POR_REVISAR, alCambiar);
    return () => window.removeEventListener(EVENTO_POR_REVISAR, alCambiar);
  }, []);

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
    <main className="mx-auto min-h-[70vh] max-w-6xl px-6 py-8 sm:py-10">
      <h1 className="text-xs font-semibold uppercase tracking-[0.25em] text-sun">Jonetsu · Panel de administración</h1>
      <nav aria-label="Administración" className="mt-4 grid grid-cols-2 gap-2 border-b border-ink/10 pb-5 sm:grid-cols-4">
        {enlaces.map(({ href, nombre, detalle }) => {
          const activo = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={activo ? "page" : undefined}
              className={`rounded-2xl px-4 py-3 transition ${focus} ${activo ? "bg-ink text-paper" : "bg-mist/15 text-ink hover:bg-mist/30"}`}
            >
              <span className="flex items-center justify-between gap-2 text-sm font-medium">
                {nombre}
                {href === "/admin/tickets" && porRevisar > 0 && (
                  <span className="rounded-full bg-sun px-2 py-0.5 text-xs text-paper" title={`${porRevisar} pago(s) por revisar`}>
                    {porRevisar}<span className="sr-only"> pagos por revisar</span>
                  </span>
                )}
              </span>
              <span className={`block text-xs ${activo ? "text-paper/70" : "text-ink/55"}`}>{detalle}</span>
            </Link>
          );
        })}
      </nav>
      <div className="py-6">{children}</div>
    </main>
  );
}