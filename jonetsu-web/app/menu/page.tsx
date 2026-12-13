import Link from "next/link";
import { Suspense } from "react";
import ImageSlot from "@/components/ImageSlot";
import Reveal from "@/components/Reveal";
import MenuCategorias from "@/components/MenuCategorias";
import LetrasMascara from "@/components/efectos/LetrasMascara";
import { focus } from "@/components/perfil/pedido-ui";
import { esBebida, getPlatos } from "@/lib/api";
import type { Plato } from "@/lib/data";

export const metadata = { title: "Menú - Jonetsu" };

// Categorías que se muestran en grande, intercaladas (los platos fuertes).
// Las demás (sides, bebidas…) van en tarjetas pequeñas.
const DESTACADAS = ["ramen"];

type Grupo = {
  slug: string;
  nombre: string;
  destacada: boolean;
  platos: Plato[];
};

const slug = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "otros";

// Agrupa respetando el orden del API: destacadas primero, bebidas al final
function agrupar(platos: Plato[]): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const p of platos) {
    const nombre = p.categoria?.trim() || "Otros";
    const clave = slug(nombre);
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        slug: clave,
        nombre,
        destacada: DESTACADAS.some((d) => clave.includes(d)),
        platos: [],
      });
    }
    grupos.get(clave)!.platos.push(p);
  }
  const peso = (g: Grupo) => (g.destacada ? 0 : esBebida(g.nombre) ? 2 : 1);
  return [...grupos.values()].sort((a, b) => peso(a) - peso(b));
}

export default function MenuPage() {
  return (
    <>
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-6 pt-14 pb-12 sm:pt-20 sm:pb-16">
          <p
            className="aparecer text-sm tracking-[0.3em] text-sun uppercase"
            style={{ animationDelay: "50ms" }}
          >
            Jonetsu
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.5rem,8vw,4.5rem)] leading-none font-normal">
            <LetrasMascara texto="Menú" retraso={100} paso={60} />
          </h1>
          <p
            className="aparecer mt-5 max-w-xl text-lg leading-relaxed text-paper/80"
            style={{ animationDelay: "400ms" }}
          >
            Lo que cocinamos en nuestros servicios. Cada servicio puede tener su
            propia selección de platos.
          </p>
        </div>
      </section>

      <Suspense
        fallback={
          <p className="py-20 text-center text-lg text-ink/60">
            Cargando menú…
          </p>
        }
      >
        <Menu />
      </Suspense>
    </>
  );
}

// Se pide al API en cada visita
async function Menu() {
  let platos;
  try {
    platos = await getPlatos();
  } catch (e) {
    return (
      <p className="mx-auto max-w-6xl px-6 py-20 text-center text-lg text-ink/70">
        {(e as Error).message}
      </p>
    );
  }

  if (platos.length === 0) {
    return (
      <p className="mx-auto max-w-6xl px-6 py-20 text-center text-lg text-ink/70">
        Aún no hay platos en el menú.
      </p>
    );
  }

  const grupos = agrupar(platos);

  return (
    <>
      {grupos.length > 1 && (
        <MenuCategorias
          categorias={grupos.map(({ slug, nombre }) => ({ slug, nombre }))}
        />
      )}

      <div className="mx-auto grid max-w-6xl gap-20 px-6 py-16 sm:gap-24 sm:py-20">
        {grupos.map((g) => (
          <section
            key={g.slug}
            id={g.slug}
            aria-labelledby={`${g.slug}-titulo`}
            className="scroll-mt-36"
          >
            <div className="flex items-baseline gap-4 border-b border-ink/10 pb-4">
              <h2
                id={`${g.slug}-titulo`}
                className="font-display text-[clamp(1.75rem,4vw,2.25rem)] font-normal"
              >
                {g.nombre}
              </h2>
              <span className="text-base text-ink/50">
                {g.platos.length} {g.platos.length === 1 ? "plato" : "platos"}
              </span>
            </div>

            {g.destacada ? (
              <ul className="mt-10 grid gap-14 sm:gap-20">
                {g.platos.map((p, i) => (
                  <li key={p.id}>
                    <PlatoGrande plato={p} invertido={i % 2 === 1} />
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {g.platos.map((p, i) => (
                  <li key={p.id}>
                    <PlatoTarjeta plato={p} retraso={(i % 3) * 80} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <Reveal className="rounded-3xl bg-ink px-8 py-12 text-center text-paper sm:px-12 sm:py-16">
          <p className="font-display text-[clamp(1.75rem,4vw,2.5rem)] leading-tight">
            ¿Se te antojó?
          </p>
          <p className="mx-auto mt-3 max-w-md text-lg leading-relaxed text-paper/75">
            Los platos se piden al reservar tu horario en uno de nuestros
            servicios.
          </p>
          <Link
            href="/servicios"
            className={`group mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-sun px-7 text-base font-medium text-paper transition-colors hover:bg-paper hover:text-ink ${focus}`}
          >
            Ver próximos servicios
            <span
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-1"
            >
              →
            </span>
          </Link>
        </Reveal>
      </div>
    </>
  );
}

function Precio({ valor }: { valor: number }) {
  return (
    <span className="inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-base font-medium tabular-nums">
      L {valor}
    </span>
  );
}

// Plato fuerte: foto y texto lado a lado, alternando el lado en cada fila
function PlatoGrande({
  plato,
  invertido,
}: {
  plato: Plato;
  invertido: boolean;
}) {
  return (
    <Reveal className="grid items-center gap-8 md:grid-cols-[1.1fr_1fr] md:gap-14">
      <ImageSlot
        src={plato.imagenUrl}
        alt={plato.nombre}
        className={`aspect-[4/3] ${invertido ? "md:order-last" : ""}`}
      />
      <div>
        <h3 className="font-display text-[clamp(1.5rem,3.5vw,2rem)] leading-tight font-normal">
          {plato.nombre}
        </h3>
        {plato.descripcion && (
          <p className="mt-4 max-w-md text-lg leading-relaxed text-ink/70">
            {plato.descripcion}
          </p>
        )}
        <div className="mt-6">
          <Precio valor={plato.precio} />
        </div>
      </div>
    </Reveal>
  );
}

// Sides, bebidas y demás: tarjeta compacta en cuadrícula
function PlatoTarjeta({ plato, retraso }: { plato: Plato; retraso: number }) {
  return (
    <Reveal delay={retraso} className="group flex h-full flex-col">
      <div className="overflow-hidden rounded-2xl">
        <ImageSlot
          src={plato.imagenUrl}
          alt={plato.nombre}
          className="aspect-[4/3] transition-transform duration-500 motion-safe:group-hover:scale-105"
        />
      </div>
      <div className="mt-5 flex items-start justify-between gap-4">
        <h3 className="min-w-0 font-display text-2xl leading-tight font-normal">
          {plato.nombre}
        </h3>
        <Precio valor={plato.precio} />
      </div>
      {plato.descripcion && (
        <p className="mt-3 line-clamp-3 text-base leading-relaxed text-ink/70">
          {plato.descripcion}
        </p>
      )}
    </Reveal>
  );
}
