"use client";

import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/logo-jonetsu.png";
// Mismo logo con las letras en blanco, para el panel de administración (oscuro)
import logoBlanco from "@/assets/logo-jonetsu-blanco.png";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSesion } from "@/lib/session";
import { useSincronizarSesion } from "@/lib/useSincronizarSesion";

const links = [
  { href: "/servicios", label: "Servicios" },
  { href: "/menu", label: "Menú" },
  { href: "/sobre-nosotros", label: "Sobre nosotros" },
];

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";

export default function AppBar() {
  const pathname = usePathname();
  const sesion = useSesion();
  const [open, setOpen] = useState(false);
  useSincronizarSesion();

  const activo = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        {/* Logo oficial, sin fondo (assets/logo-jonetsu.png) */}
        <Link
          href="/"
          onClick={() => setOpen(false)}
          aria-label="Jonetsu, ir al inicio"
          className={`flex shrink-0 items-center ${focus}`}
        >
          <Image
            src={pathname.startsWith("/admin") ? logoBlanco : logo}
            alt=""
            priority
            sizes="120px"
            className="h-5 w-auto"
          />
        </Link>

        <div className="flex items-center gap-10">
          <nav aria-label="Principal" className="hidden items-center gap-10 md:flex">
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={activo(href) ? "page" : undefined}
                className={`text-base transition-colors hover:text-sun aria-[current=page]:underline aria-[current=page]:decoration-sun aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8 ${focus}`}
              >
                {label}
              </Link>
            ))}
            {sesion?.rol === "admin" && (
              <Link href="/admin/servicios" className={`text-base font-medium text-sun ${focus}`}>Administración</Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href={sesion ? "/perfil" : "/login"}
              aria-label={sesion ? "Mi perfil" : "Iniciar sesión"}
              title={sesion ? "Mi perfil" : "Iniciar sesión"}
              className={`grid size-10 place-items-center rounded-full border border-ink transition-colors ${focus} ${
                sesion
                  ? "bg-ink text-paper hover:bg-ink/85"
                  : "hover:bg-ink hover:text-paper"
              }`}
            >
              {sesion ? (
                <span aria-hidden="true" className="text-base font-medium">
                  {sesion.nombre.charAt(0).toUpperCase()}
                </span>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
              )}
            </Link>

            <button
              type="button"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              aria-controls="menu-movil"
              onClick={() => setOpen((o) => !o)}
              className={`grid size-10 place-items-center md:hidden ${focus}`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                {open ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {open && (
        <nav
          id="menu-movil"
          aria-label="Principal móvil"
          className="border-t border-ink/10 md:hidden"
        >
          <ul className="mx-auto max-w-6xl px-6 py-2">
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={activo(href) ? "page" : undefined}
                  className={`block py-3 text-lg aria-[current=page]:text-sun ${focus}`}
                >
                  {label}
                </Link>
              </li>
            ))}
            {sesion?.rol === "admin" && (
              <li><Link href="/admin/servicios" onClick={() => setOpen(false)} className={`block py-3 text-lg text-sun ${focus}`}>Administración</Link></li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
