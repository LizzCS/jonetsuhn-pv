import Image from "next/image";
import Link from "next/link";
import Hero from "@/components/Hero";
import SectionCard from "@/components/SectionCard";
import Reveal from "@/components/Reveal";
import BandaVelocidad from "@/components/efectos/BandaVelocidad";
import { INICIO, INSTAGRAM, PLATOS } from "@/lib/contenido";
import fotoServicios from "@/assets/fotos/gyoza.webp";
import fotoMenu from "@/assets/fotos/menu.webp";
import fotoPopups from "@/assets/fotos/mesera-popup.webp";
import fotoCatering from "@/assets/fotos/catering.webp";

const h2 = "font-display text-[clamp(1.5rem,4vw,1.875rem)] font-normal";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun";

const modalidades = [
  {
    id: "popups",
    titulo: "Pop-ups",
    texto: INICIO.popups,
    foto: fotoPopups,
    alt: "Una mesera lleva un plato de gyōza recién hechas durante un pop-up",
    posicion: "50% 100%",
    accion: { href: "/servicios", label: "Ver pop-ups abiertos", externo: false },
  },
  {
    id: "catering",
    titulo: "Catering",
    texto: INICIO.catering,
    foto: fotoCatering,
    alt: "Tazón de ramen con fideos y alga nori",
    accion: { href: INSTAGRAM.url, label: "Cotiza tu evento", externo: true },
  },
];

export default function Home() {
  return (
    <>
      <Hero />

      <section aria-labelledby="bienvenida">
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
          <Reveal>
            <h2 id="bienvenida" className={h2}>
              Bienvenidos a Jonetsu
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/70">{INICIO.bienvenida}</p>
          </Reveal>
        </div>
      </section>

      <BandaVelocidad items={PLATOS} />

      {/* Pop-ups y Catering */}
      <section aria-label="Cómo trabajamos" className="mx-auto grid max-w-6xl gap-10 px-6 py-24 md:grid-cols-2">
        {modalidades.map((m, i) => (
          <Reveal key={m.id} delay={i * 150}>
            <article aria-labelledby={m.id} className="group">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-mist/25">
                <Image
                  src={m.foto}
                  alt={m.alt}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 768px) 34rem, 100vw"
                  style={{ objectPosition: m.posicion ?? "center" }}
                  className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
                />
              </div>
              <h2 id={m.id} className={`${h2} mt-8`}>
                {m.titulo}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink/70">{m.texto}</p>
              {m.accion.externo ? (
                <a
                  href={m.accion.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-6 inline-block font-medium text-sun underline decoration-2 underline-offset-8 hover:text-ink ${focus}`}
                >
                  {m.accion.label} en Instagram <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <Link
                  href={m.accion.href}
                  className={`mt-6 inline-block font-medium text-sun underline decoration-2 underline-offset-8 hover:text-ink ${focus}`}
                >
                  {m.accion.label} <span aria-hidden="true">→</span>
                </Link>
              )}
            </article>
          </Reveal>
        ))}
      </section>

      {/* Cómo reservar */}
      <section id="como-reservar" aria-labelledby="como-reservar-titulo" className="scroll-mt-16 bg-mist/10">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 id="como-reservar-titulo" className={h2}>
              Cómo reservar
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/70">En tres pasos, desde tu celular.</p>
          </Reveal>
          <ol className="mt-14 grid gap-10 md:grid-cols-3">
            {INICIO.pasos.map((p, i) => (
              <li key={p.titulo}>
                <Reveal delay={i * 150} className="text-center">
                  <span className="mx-auto grid size-14 place-items-center rounded-full bg-sun font-display text-2xl text-paper">
                    {i + 1}
                  </span>
                  <h3 className="mt-6 font-display text-xl font-normal">{p.titulo}</h3>
                  <p className="mt-3 leading-relaxed text-ink/70">{p.texto}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="servicios" aria-labelledby="servicios-titulo">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 id="servicios-titulo" className={h2}>
              Servicios
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/70">
              Cada servicio tiene su fecha, sus horarios y un cupo limitado de
              platos. Revisa cuáles están abiertos.
            </p>
          </Reveal>
          <Reveal delay={150}>
            <SectionCard
              href="/servicios"
              label="Ver servicios"
              tone="light"
              image={fotoServicios}
              alt="Plato de gyōza doradas con salsa y palillos"
              posicion="50% 60%"
            />
          </Reveal>
        </div>
      </section>

      <section id="menu" aria-labelledby="menu-titulo" className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 id="menu-titulo" className={h2}>
              Menú
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-paper/70">
              Mira los platos disponibles, con su descripción y su precio.
            </p>
          </Reveal>
          <Reveal delay={150}>
            <SectionCard
              href="/menu"
              label="Ver menú"
              tone="dark"
              image={fotoMenu}
              alt="Ramen con chashu, huevo marinado, cebollín y alga nori"
              posicion="50% 55%"
            />
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="dudas">
        <Reveal className="mx-auto max-w-2xl px-6 py-24 text-center">
          <h2 id="dudas" className={h2}>
            ¿Tienes preguntas?
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-ink/70">
            Dónde estamos, cómo pagar, si puedes pedir para llevar… Revisa las
            preguntas frecuentes o pregúntale al asistente del chat.
          </p>
          <Link
            href="/sobre-nosotros#preguntas-frecuentes"
            className={`mt-8 inline-block rounded-full bg-ink px-6 py-3 font-medium text-paper transition-colors hover:bg-sun ${focus}`}
          >
            Ver preguntas frecuentes
          </Link>
        </Reveal>
      </section>
    </>
  );
}
