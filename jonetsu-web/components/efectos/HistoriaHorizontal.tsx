"use client";

import Image, { type StaticImageData } from "next/image";
import { useLayoutEffect, useRef } from "react";
import { useMedia } from "@/lib/useMedia";

type Capitulo = { titulo: string; texto: string; foto: StaticImageData; alt: string };

const ALTO_BARRA = 64; // alto de la barra de navegación (h-16)

// En computadora: la sección se queda fija y las fotos avanzan de lado
// mientras se hace scroll. En celular o con "reducir movimiento": un
// carrusel que se desliza con el dedo.
export default function HistoriaHorizontal({ titulo, capitulos }: { titulo: string; capitulos: Capitulo[] }) {
  const fijo = useMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
  const seccion = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLDivElement>(null);

  // useLayoutEffect: la altura se pone antes de pintar. Next oculta la página
  // al salir y la vuelve a mostrar al regresar; si la altura llegara tarde, la
  // página cambiaría de tamaño justo cuando Next sube al inicio.
  useLayoutEffect(() => {
    const s = seccion.current, p = pista.current, b = barra.current;
    if (!fijo || !s || !p || !b) return;

    let distancia = 0, raf = 0;
    const actualizar = () => {
      raf = 0;
      const progreso = distancia > 0
        ? Math.min(1, Math.max(0, (ALTO_BARRA - s.getBoundingClientRect().top) / distancia))
        : 0;
      p.style.transform = `translate3d(${-progreso * distancia}px, 0, 0)`;
      b.style.transform = `scaleX(${progreso})`;
    };
    const medir = () => {
      distancia = Math.max(0, p.scrollWidth - document.documentElement.clientWidth);
      s.style.height = `${distancia + window.innerHeight - ALTO_BARRA}px`;
      actualizar();
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(actualizar);
    };

    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(p);
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", medir);
      cancelAnimationFrame(raf);
      s.style.height = "";
      p.style.transform = "";
    };
  }, [fijo]);

  const intro = (
    <div className="flex w-[min(80vw,24rem)] shrink-0 flex-col justify-center">
      <p className="text-sm font-medium tracking-[0.25em] text-sun uppercase">Desde Japón</p>
      <h2 id="historia-titulo" className="mt-4 font-display text-[clamp(2rem,5vw,3.5rem)] leading-tight font-normal">
        {titulo}
      </h2>
      <p className="mt-6 text-ink/60">
        {fijo ? "Sigue bajando para recorrerla." : "Desliza para recorrerla."}
      </p>
    </div>
  );

  return (
    <section ref={seccion} aria-labelledby="historia-titulo" className="relative bg-paper">
      <div
        className={
          fijo
            ? "sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center overflow-hidden"
            : "py-20"
        }
      >
        {!fijo && <div className="mb-10 px-6">{intro}</div>}
        <div
          ref={pista}
          className={`flex gap-8 px-6 md:gap-12 md:px-[8vw] ${
            fijo ? "w-max will-change-transform" : "snap-x snap-mandatory scroll-px-6 overflow-x-auto pb-4 [scrollbar-width:thin]"
          }`}
        >
          {fijo && intro}

          {capitulos.map((c, i) => (
            <article
              key={c.titulo}
              className="grid w-[min(85vw,52rem)] shrink-0 snap-start content-start items-center gap-6 md:content-normal md:grid-cols-[1.1fr_1fr] md:gap-10"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-mist/25 md:aspect-[3/4] md:max-h-[70svh]">
                <Image
                  src={c.foto}
                  alt={c.alt}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 768px) 28rem, 85vw"
                  className="object-cover"
                />
              </div>
              <div>
                <p className="font-display text-6xl text-sun/90" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-2 font-display text-[clamp(1.5rem,3vw,2rem)] font-normal">{c.titulo}</h3>
                <p className="mt-4 text-lg leading-relaxed text-ink/70">{c.texto}</p>
              </div>
            </article>
          ))}
        </div>

        {fijo && (
          <div aria-hidden="true" className="mx-[8vw] mt-10 h-0.5 bg-ink/10">
            <div ref={barra} className="h-full origin-left scale-x-0 bg-sun" />
          </div>
        )}
      </div>
    </section>
  );
}
