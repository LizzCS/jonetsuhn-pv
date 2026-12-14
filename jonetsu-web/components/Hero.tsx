import Image from "next/image";
import Link from "next/link";
import Parallax from "@/components/efectos/Parallax";
import LetrasMascara from "@/components/efectos/LetrasMascara";
import { INICIO } from "@/lib/contenido";
import fotoHero from "@/assets/fotos/hero.webp";

// Portada de Inicio: foto con movimiento al hacer scroll y el nombre que
// aparece letra por letra dentro del sol.
export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-ink text-paper">
      <Parallax factor={0.35}>
        <Image
          src={fotoHero}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="object-cover"
        />
      </Parallax>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/45 to-ink/80" />

      <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col items-center justify-center px-6 py-20 text-center">
        <div className="sun-enter grid aspect-square w-[min(72vw,22rem)] place-items-center rounded-full bg-sun shadow-[0_0_120px_rgb(240_49_31/0.45)]">
          <div>
            <h1 className="font-display text-[clamp(2.25rem,9vw,3.5rem)] leading-none font-normal">
              <LetrasMascara texto="Jōnetsu" retraso={350} />
            </h1>
            <p className="aparecer mt-3 text-2xl tracking-[0.3em]" style={{ animationDelay: "900ms" }} lang="ja">
              情熱
            </p>
          </div>
        </div>
        <p className="aparecer mt-10 font-display text-2xl font-normal" style={{ animationDelay: "1000ms" }}>
          Japanese Kitchen
        </p>
        <p className="aparecer mt-3 max-w-md text-base text-paper/80" style={{ animationDelay: "1100ms" }}>
          {INICIO.lema}
        </p>
        <div className="aparecer mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "1200ms" }}>
          <Link
            href="/servicios"
            className="rounded-full bg-paper px-6 py-3 font-medium text-ink transition-colors hover:bg-sun hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun"
          >
            Reservar
          </Link>
          <a
            href="#como-reservar"
            className="rounded-full px-6 py-3 font-medium text-paper ring-1 ring-paper/50 transition-colors hover:bg-paper/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun"
          >
            ¿Cómo funciona?
          </a>
        </div>
      </div>
    </section>
  );
}
