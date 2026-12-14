"use client";

import { useEffect, useRef } from "react";

type Props = {
  children: React.ReactNode;
  factor?: number; // 0 = fijo, 0.3 = la imagen baja a 30% de la velocidad del scroll
};

// Fondo que se mueve más lento que la página. Va dentro de un contenedor
// con position: relative y overflow: hidden.
export default function Parallax({ children, factor = 0.3 }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const padre = el?.parentElement;
    if (!el || !padre) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const actualizar = () => {
      raf = 0;
      const r = padre.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      el.style.transform = `translate3d(0, ${(-r.top * factor).toFixed(1)}px, 0)`;
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(actualizar);
    };

    actualizar();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      cancelAnimationFrame(raf);
      el.style.transform = "";
    };
  }, [factor]);

  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-x-0 -top-[10%] h-[120%] will-change-transform">
      {children}
    </div>
  );
}
