import Image from "next/image";
import Parallax from "@/components/efectos/Parallax";
import LetrasMascara from "@/components/efectos/LetrasMascara";
import foto from "@/assets/fotos/mesera-popup.webp";

// Portada de Servicios: foto con movimiento al hacer scroll y el título
// que aparece letra por letra (mismo lenguaje que la portada de Inicio).
export default function ServiciosHeader() {
  return (
    <section className="relative isolate overflow-hidden bg-ink text-paper">
      <Parallax factor={0.3}>
        <Image
          src={foto}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="object-cover object-[center_40%]"
        />
      </Parallax>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/55 to-ink/20" />

      <div className="relative mx-auto max-w-6xl px-6 py-20 sm:py-28">
        <p className="aparecer flex items-center gap-3 text-sm tracking-[0.25em] text-paper/80 uppercase">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-sun" />
          Pop-ups en San Pedro Sula
        </p>
        <h1 className="mt-5 font-display text-[clamp(2.75rem,9vw,5rem)] leading-none font-normal">
          <LetrasMascara texto="Servicios" retraso={150} />
        </h1>
        <p
          className="aparecer mt-5 max-w-md text-lg leading-relaxed text-paper/80"
          style={{ animationDelay: "650ms" }}
        >
          Elige un servicio y la hora, y aparta tu plato antes de que se acaben los cupos.
        </p>
      </div>
    </section>
  );
}
