"use client";

import { useEffect, useRef } from "react";

type Item = { jp: string; es: string };

// Dos filas de texto que se mueven en sentidos opuestos y aceleran cuando
// se hace scroll. Es decorativa: los lectores de pantalla la saltan.
export default function BandaVelocidad({ items }: { items: Item[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const filaA = useRef<HTMLDivElement>(null);
  const filaB = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = caja.current, a = filaA.current, b = filaB.current;
    if (!c || !a || !b) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const BASE = 45; // px por segundo sin scroll
    let x = 0, extra = 0, raf = 0, visible = false;
    let ultimoT = performance.now(), ultimoY = window.scrollY;

    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - ultimoT) / 1000);
      ultimoT = t;
      const velocidad = Math.abs(window.scrollY - ultimoY) / Math.max(dt, 0.001);
      ultimoY = window.scrollY;
      // Se suaviza para que acelere y frene sin saltos
      extra += (Math.min(velocidad * 0.5, 700) - extra) * 0.08;
      x += (BASE + extra) * dt;

      const ancho = a.scrollWidth / 2; // el contenido va duplicado
      if (ancho > 0) {
        const d = x % ancho;
        a.style.transform = `translate3d(${-d}px, 0, 0)`;
        b.style.transform = `translate3d(${d - ancho}px, 0, 0)`;
      }
      raf = visible ? requestAnimationFrame(tick) : 0;
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        ultimoT = performance.now();
        ultimoY = window.scrollY;
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(c);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const fila = (clave: string, conJp: boolean) =>
    [0, 1].flatMap((copia) =>
      items.map((it, i) => (
        <span key={`${clave}-${copia}-${i}`} className="flex shrink-0 items-center gap-6 pr-6">
          {conJp ? (
            <>
              <span className="text-sun">{it.jp}</span>
              <span>{it.es}</span>
            </>
          ) : (
            <span className="text-paper/35">{it.es}</span>
          )}
          <span className="size-2 rounded-full bg-sun" />
        </span>
      )),
    );

  return (
    <div
      ref={caja}
      aria-hidden="true"
      className="overflow-hidden border-y border-paper/10 bg-ink py-8 font-display text-[clamp(1.75rem,5vw,3.25rem)] leading-tight text-paper select-none"
    >
      <div ref={filaA} className="flex w-max will-change-transform">
        {fila("a", true)}
      </div>
      <div ref={filaB} className="mt-2 flex w-max will-change-transform">
        {fila("b", false)}
      </div>
    </div>
  );
}
