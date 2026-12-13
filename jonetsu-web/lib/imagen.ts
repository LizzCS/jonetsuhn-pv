// Reduce fotos en el navegador antes de subirlas.
// El API acepta hasta 5 MB (IMAGEN_MAX_BYTES en jonetsu-api); una foto de
// celular suele pesar 3–12 MB. Aquí se redimensiona y se recomprime para que
// quede muy por debajo del límite sin diferencia visible en la página.

export const IMAGEN_MAX_BYTES = 5 * 1024 * 1024;
const TIPOS_API = /^image\/(jpeg|png|webp)$/;
// Por debajo de esto y con medidas razonables, se sube tal cual
const SIN_TOCAR_BYTES = 1024 * 1024;

export type ImagenOptimizada = {
  archivo: File;
  bytesOriginal: number;
  bytesFinal: number;
  optimizada: boolean;
};

type Opciones = {
  ladoMax?: number; // lado más largo en píxeles
  calidad?: number; // 0–1
};

export const pesoLegible = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function aBlob(lienzo: HTMLCanvasElement, tipo: string, calidad: number) {
  return new Promise<Blob | null>((ok) => lienzo.toBlob(ok, tipo, calidad));
}

export async function optimizarImagen(
  original: File,
  { ladoMax = 1600, calidad = 0.85 }: Opciones = {},
): Promise<ImagenOptimizada> {
  if (!original.type.startsWith("image/")) {
    throw new Error("El archivo no es una imagen. Elige una foto JPG, PNG o WEBP.");
  }

  // imageOrientation corrige las fotos de celular que vienen giradas (EXIF)
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(original, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No se pudo leer la foto. Prueba con una JPG, PNG o WEBP.");
  }

  const ladoMayor = Math.max(imagen.width, imagen.height);
  if (TIPOS_API.test(original.type) && original.size <= SIN_TOCAR_BYTES && ladoMayor <= ladoMax) {
    imagen.close();
    return { archivo: original, bytesOriginal: original.size, bytesFinal: original.size, optimizada: false };
  }

  const lienzo = document.createElement("canvas");
  const contexto = lienzo.getContext("2d");
  if (!contexto) {
    imagen.close();
    throw new Error("Tu navegador no pudo procesar la foto.");
  }

  // Si aún pesa demasiado, se intenta más pequeña y con menos calidad
  let lado = ladoMax;
  let q = calidad;
  let resultado: Blob | null = null;
  for (let intento = 0; intento < 4; intento++) {
    const escala = Math.min(1, lado / ladoMayor);
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    contexto.fillStyle = "#fff"; // fondo blanco para PNG con transparencia
    contexto.fillRect(0, 0, lienzo.width, lienzo.height);
    contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

    // WEBP pesa menos; si el navegador no lo genera (Safari antiguo), JPEG
    resultado = await aBlob(lienzo, "image/webp", q);
    if (!resultado || resultado.type !== "image/webp") resultado = await aBlob(lienzo, "image/jpeg", q);
    if (resultado && resultado.size <= IMAGEN_MAX_BYTES) break;
    lado = Math.round(lado * 0.75);
    q = Math.max(0.6, q - 0.1);
  }
  imagen.close();

  if (!resultado || resultado.size > IMAGEN_MAX_BYTES) {
    throw new Error("No se pudo reducir la foto lo suficiente. Prueba con otra.");
  }

  // Si la versión reducida no ahorra nada, se usa la original (si el API la acepta)
  if (TIPOS_API.test(original.type) && original.size <= IMAGEN_MAX_BYTES && resultado.size >= original.size) {
    return { archivo: original, bytesOriginal: original.size, bytesFinal: original.size, optimizada: false };
  }

  const extension = resultado.type === "image/webp" ? "webp" : "jpg";
  const nombre = `${original.name.replace(/\.[^.]+$/, "") || "foto"}.${extension}`;
  return {
    archivo: new File([resultado], nombre, { type: resultado.type, lastModified: Date.now() }),
    bytesOriginal: original.size,
    bytesFinal: resultado.size,
    optimizada: true,
  };
}
