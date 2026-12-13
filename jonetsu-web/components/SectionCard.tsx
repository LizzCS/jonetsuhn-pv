import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

type Props = {
  href: string;
  label: string;
  tone: "light" | "dark";
  image: StaticImageData;
  alt: string;
  posicion?: string; // qué parte de la foto se ve al recortarla, ej. "50% 70%"
};

// Toda la tarjeta es un enlace. Con mouse, la foto está en blanco y negro y
// toma color al pasar por encima; en celular se ve a color siempre.
export default function SectionCard({ href, label, tone, image, alt, posicion = "center" }: Props) {
  const dark = tone === "dark";

  return (
    <Link
      href={href}
      className={`group relative mt-14 flex aspect-[4/3] items-end overflow-hidden rounded-2xl p-6 sm:aspect-[21/9] sm:p-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sun ${
        dark ? "bg-paper/5 ring-1 ring-paper/15" : "bg-mist"
      }`}
    >
      <Image
        src={image}
        alt={alt}
        fill
        placeholder="blur"
        sizes="(min-width: 1152px) 1104px, 100vw"
        style={{ objectPosition: posicion }}
        className="object-cover transition-[filter,scale] duration-700 ease-out [@media(hover:hover)]:grayscale group-hover:grayscale-0 group-focus-visible:grayscale-0 motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105"
      />
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink/50 to-transparent" />

      {/* Botón con texto que "rueda" al pasar el mouse */}
      <span
        className={`relative inline-flex h-12 items-center overflow-hidden rounded-full px-6 text-base font-medium transition-colors ${
          dark ? "bg-paper text-ink group-hover:bg-sun group-hover:text-paper" : "bg-ink text-paper group-hover:bg-sun"
        }`}
      >
        <span className="relative block overflow-hidden">
          <span className="block transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-full">
            {label} <span aria-hidden="true">→</span>
          </span>
          <span aria-hidden="true" className="absolute inset-0 block translate-y-full transition-transform duration-500 ease-out motion-safe:group-hover:translate-y-0">
            {label} →
          </span>
        </span>
      </span>
    </Link>
  );
}
