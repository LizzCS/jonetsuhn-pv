import Image from "next/image";
import Reveal from "@/components/Reveal";
import LetrasMascara from "@/components/efectos/LetrasMascara";
import HistoriaHorizontal from "@/components/efectos/HistoriaHorizontal";
import PreguntasFrecuentes from "@/components/PreguntasFrecuentes";
import { HISTORIA, INSTAGRAM, NOSOTROS, WHATSAPP } from "@/lib/contenido";
import fotoEspalda from "@/assets/fotos/jonetsu-espalda.webp";
import fotoChef from "@/assets/fotos/chef-mauricio.webp";
import fotoRamen from "@/assets/fotos/ramen-detalle.webp";
import fotoGyoza from "@/assets/fotos/gyoza.webp";
import fotoKatsudon from "@/assets/fotos/katsudon.webp";
import fotoEquipo1 from "@/assets/fotos/equipo-1.webp";
import fotoEquipo2 from "@/assets/fotos/equipo-2.webp";
import fotoEquipo3 from "@/assets/fotos/equipo-3.webp";

export const metadata = {
  title: "Sobre nosotros - Jonetsu",
  description: "Quiénes somos, nuestra historia y respuestas a las preguntas frecuentes.",
};

const h2 = "font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal";

const fotosHistoria = [
  { foto: fotoChef, alt: "El chef Mauricio Hernández sonríe mientras prepara ramen en la cocina" },
  { foto: fotoRamen, alt: "Ramen con huevo marinado, chashu, cebollín y alga nori" },
  { foto: fotoGyoza, alt: "Plato de gyōza doradas con salsa y palillos" },
  { foto: fotoKatsudon, alt: "Katsudon: lomo de cerdo empanizado sobre arroz, en un tazón" },
];

export default function SobreNosotrosPage() {
  return (
    <>
      {/* ¿Por qué Jonetsu? */}
      <section aria-labelledby="por-que" className="overflow-hidden bg-ink text-paper">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
          <div>
            <p className="aparecer text-sm font-medium tracking-[0.25em] text-sun uppercase">Sobre nosotros</p>
            <h1 id="por-que" className="mt-4 font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-tight font-normal">
              <LetrasMascara texto="¿Por qué Jonetsu?" retraso={150} paso={35} />
            </h1>
            <p lang="ja" aria-hidden="true" className="aparecer mt-6 font-display text-[clamp(3.5rem,10vw,6rem)] leading-none text-sun" style={{ animationDelay: "500ms" }}>
              情熱
            </p>
            {NOSOTROS.porQue.map((p, i) => (
              <p key={i} className="aparecer mt-6 text-lg leading-relaxed text-paper/75" style={{ animationDelay: `${650 + i * 120}ms` }}>
                {p}
              </p>
            ))}
          </div>
          <div className="sun-enter relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-[2rem]">
            <Image
              src={fotoEspalda}
              alt="Integrante del equipo de espaldas, con el logo de Jonetsu en la camiseta"
              fill
              priority
              placeholder="blur"
              sizes="(min-width: 768px) 28rem, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <HistoriaHorizontal
        titulo="Nuestra historia"
        capitulos={HISTORIA.map((c, i) => ({ ...c, ...fotosHistoria[i] }))}
      />

      {/* Misión y visión */}
      <section aria-label="Misión y visión" className="bg-mist/10">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-24 md:grid-cols-2">
          {[
            { titulo: "Misión", texto: NOSOTROS.mision },
            { titulo: "Visión", texto: NOSOTROS.vision },
          ].map((b, i) => (
            <Reveal key={b.titulo} delay={i * 150} className="h-full">
              <article className="h-full rounded-2xl bg-paper p-8 ring-1 ring-ink/10 sm:p-10">
                <span aria-hidden="true" className="block size-4 rounded-full bg-sun" />
                <h2 className={`${h2} mt-6`}>{b.titulo}</h2>
                <p className="mt-4 text-lg leading-relaxed text-ink/70">{b.texto}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* El equipo */}
      <section aria-labelledby="equipo">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 id="equipo" className={h2}>
              El equipo
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/70">
              Detrás de cada plato hay horas de preparación: caldos de tres días,
              marinados y mucho cuidado en cada detalle.
            </p>
          </Reveal>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { foto: fotoEquipo1, alt: "El equipo preparando platos en la cocina", clase: "sm:col-span-2 aspect-[3/2] lg:aspect-auto" },
              { foto: fotoEquipo2, alt: "Dos integrantes del equipo cocinan los fideos", clase: "aspect-[3/4]" },
              { foto: fotoEquipo3, alt: "Una cocinera prepara gyōza", clase: "aspect-[3/4]" },
            ].map((f, i) => (
              <Reveal key={i} delay={i * 120} className={`group relative overflow-hidden rounded-2xl bg-mist/25 ${f.clase}`}>
                <Image
                  src={f.foto}
                  alt={f.alt}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 1024px) 34rem, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Preguntas frecuentes */}
      <section id="preguntas-frecuentes" aria-labelledby="faq-titulo" className="scroll-mt-16 bg-mist/10">
        <div className="mx-auto max-w-3xl px-6 py-24">
          <Reveal className="text-center">
            <h2 id="faq-titulo" className={h2}>
              Preguntas frecuentes
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/70">
              ¿No encuentras tu respuesta? Pregúntale al asistente del chat, abajo a la derecha.
            </p>
          </Reveal>
          <div className="mt-12">
            <PreguntasFrecuentes />
          </div>
        </div>
      </section>

      {/* Contacto */}
      <section aria-labelledby="contacto" className="bg-ink text-paper">
        <Reveal className="mx-auto max-w-2xl px-6 py-24 text-center">
          <h2 id="contacto" className={h2}>
            Contáctanos
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-paper/70">
            ¿Tienes dudas sobre un pedido o quieres cotizar un catering para tu evento? Escríbenos por WhatsApp o Instagram.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={WHATSAPP.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-full bg-sun px-6 py-3 font-medium text-paper transition-colors hover:bg-paper hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun"
            >
              WhatsApp {WHATSAPP.numero} <span aria-hidden="true">↗</span>
            </a>
            <a
              href={INSTAGRAM.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-full px-6 py-3 font-medium text-paper ring-1 ring-paper/50 transition-colors hover:bg-paper/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun"
            >
              {INSTAGRAM.usuario} <span aria-hidden="true">↗</span>
            </a>
          </div>
        </Reveal>
      </section>
    </>
  );
}
