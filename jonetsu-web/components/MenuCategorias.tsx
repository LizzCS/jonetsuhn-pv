"use client";

import { useEffect, useState } from "react";
import { focus } from "@/components/perfil/pedido-ui";

type Categoria = { slug: string; nombre: string };

// Chips que se quedan pegados bajo la barra de arriba.
// Llevan a cada categoría y marcan en cuál va la persona.
export default function MenuCategorias({
  categorias,
}: {
  categorias: Categoria[];
}) {
  const [activa, setActiva] = useState(categorias[0]?.slug);

  useEffect(() => {
    const secciones = categorias
      .map((c) => document.getElementById(c.slug))
      .filter((el): el is HTMLElement => el !== null);
    if (secciones.length === 0) return;

    // Cuenta como "activa" la sección que cruza la franja de arriba de la pantalla
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) if (e.isIntersecting) setActiva(e.target.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    secciones.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [categorias]);

  return (
    <nav
      aria-label="Categorías del menú"
      className="sticky top-16 z-30 border-b border-ink/10 bg-paper"
    >
      <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-6 py-3 [scrollbar-width:none]">
        {categorias.map((c) => {
          const esta = c.slug === activa;
          return (
            <li key={c.slug} className="shrink-0">
              <a
                href={`#${c.slug}`}
                aria-current={esta ? "true" : undefined}
                onClick={() => setActiva(c.slug)}
                className={`inline-flex h-10 items-center rounded-full border px-5 text-base transition-colors ${focus} ${
                  esta
                    ? "border-ink bg-ink text-paper"
                    : "border-ink/15 text-ink/75 hover:border-ink/40 hover:text-ink"
                }`}
              >
                {c.nombre}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
