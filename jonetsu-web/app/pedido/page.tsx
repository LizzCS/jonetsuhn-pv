"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  GlobalStyles,
  MenuItem,
  Select,
  Slider,
  TextField,
  Typography,
} from "@mui/material";
import { Inter, Marcellus } from "next/font/google";
import {
  ApiError,
  crearTicket,
  getEvento,
  getPlatos,
  hora12,
  type EventoApi,
  type HorarioApi,
} from "@/lib/api";
import type { Plato } from "@/lib/data";
import { conSiguiente } from "@/lib/formularios";
import { cerrarSesion, useSesion } from "@/lib/session";

// app/pedido/page.tsx
// Se llega desde la página de horarios con:
//   /pedido?servicio=<id_evento>&horario=<id_horario>

const inter = Inter({ subsets: ["latin"], display: "swap" });
const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const RED = "#D42A1B";
const SUN = "#EE3124";
const LINE = "#E2E2E2";
const SOFT = "#F6F6F6";
const MUTED = "#5F5F5F";

const titulo = {
  fontFamily: marcellus.style.fontFamily,
  fontWeight: 400,
  margin: 0,
};

const dinero = (n: number) => `L. ${n.toFixed(2)}`;

// La categoría puede llegar como texto ("Bebidas") o como objeto ({ nombre })
type Categoria = string | { nombre?: string } | null | undefined;
const esBebida = (c: Categoria) =>
  (typeof c === "string" ? c : (c?.nombre ?? ""))
    .trim()
    .toLowerCase()
    .startsWith("bebida");

function Pedidos() {
  const params = useSearchParams();
  const servicioId = params.get("servicio");
  const horarioId = params.get("horario");
  const sesion = useSesion();

  const [evento, setEvento] = useState<EventoApi | null>(null);
  const [horario, setHorario] = useState<HorarioApi | null>(null);
  const [catalogo, setCatalogo] = useState<Map<string, Plato>>(new Map());
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [notas, setNotas] = useState("");

  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [sinSesion, setSinSesion] = useState(false);
  const [version, setVersion] = useState(0); // para volver a pedir los cupos

  // Trae el servicio, se queda con el horario de la URL y cruza con el catálogo
  // Sin servicio u horario en la URL no hay nada que cargar
  const faltanDatos = !servicioId || !horarioId;

  useEffect(() => {
    if (!servicioId || !horarioId) return;

    let cancelado = false;

    Promise.all([getEvento(servicioId), getPlatos().catch(() => [] as Plato[])])
      .then(([ev, platos]) => {
        if (cancelado) return;

        const h = ev.horarios.find((x) => x.id_horario === horarioId);
        if (!h) return setError("No encontramos ese horario en el servicio.");
        if (!h.abierto) return setError("Este horario está cerrado.");

        setEvento(ev);
        setHorario(h);
        setCatalogo(new Map(platos.map((p) => [p.id, p])));
        setCantidades({});
      })
      .catch((e) => {
        if (cancelado) return;
        setError(
          e instanceof ApiError && e.status === 404
            ? "No encontramos este servicio."
            : (e as Error).message,
        );
      })
      .finally(() => !cancelado && setCargando(false));

    return () => {
      cancelado = true;
    };
  }, [servicioId, horarioId, version]);

  // Productos del horario separados por categoría (precio y cupo vienen del API).
  // La categoría se toma del producto del horario o, si no viene ahí, del catálogo.
  const { platos, bebidasHorario } = useMemo(() => {
    const productos = horario?.productos ?? [];
    const categoriaDe = (p: (typeof productos)[number]): Categoria =>
      (p as { categoria?: Categoria }).categoria ??
      (catalogo.get(p.id_producto) as { categoria?: Categoria } | undefined)
        ?.categoria;

    return {
      platos: productos.filter((p) => !esBebida(categoriaDe(p))),
      bebidasHorario: productos.filter((p) => esBebida(categoriaDe(p))),
    };
  }, [horario, catalogo]);

  // Platos y bebidas comparten `cantidades` (clave: id_producto)
  const lineas = useMemo(
    () =>
      [...platos, ...bebidasHorario]
        .filter((p) => (cantidades[p.id_producto] ?? 0) > 0)
        .map((p) => ({
          id: p.id_producto,
          nombre: p.nombre,
          cant: cantidades[p.id_producto],
          subtotal: cantidades[p.id_producto] * Number(p.precio),
        })),
    [platos, bebidasHorario, cantidades],
  );

  const total = lineas.reduce((acc, l) => acc + l.subtotal, 0);

  // Crea el ticket (POST /tickets). El API valida horario abierto, cupos y
  // precios; el total y la expiración los calcula el servidor.
  const confirmar = async () => {
    if (!horario || lineas.length === 0 || enviando) return;

    setEnviando(true);
    setErrorEnvio(null);
    setSinSesion(false);

    try {
      const ticket = await crearTicket({
        id_horario: horario.id_horario,
        items: lineas.map((l) => ({ id_producto: l.id, cantidad: l.cant })),
        ...(notas.trim() && { notas: notas.trim() }),
        // Invitado: el API crea el pedido con sus datos y le da acceso por cookie
        ...(sesion?.tipo === "invitado" && {
          invitado: {
            nombre: sesion.nombre,
            apellido: sesion.apellido,
            email: sesion.email,
            telefono: sesion.telefono,
          },
        }),
      });

      router.push(`/confirmacion-pedido/${ticket.id_ticket}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        // La sesión de la cuenta venció: se olvida para poder entrar de nuevo
        if (sesion?.tipo === "cliente") cerrarSesion();
        setSinSesion(true);
      } else if (e instanceof ApiError && e.status === 409) {
        // Cupos o horario cambiaron: refresca las cantidades disponibles
        setCargando(true);
        setError(null);
        setVersion((v) => v + 1);
      }
      setErrorEnvio((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className={inter.className}>
      <GlobalStyles
        styles={{ "html, body": { backgroundColor: "#fff", margin: 0 } }}
      />

      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "#fff",
          color: "#000",
          px: 3,
          py: { xs: 5, md: 8 },
        }}
      >
        <Box sx={{ maxWidth: 1120, mx: "auto" }}>
          {cargando && !faltanDatos && (
            <Box sx={{ display: "grid", placeItems: "center", py: 12 }}>
              <CircularProgress sx={{ color: RED }} aria-label="Cargando" />
            </Box>
          )}

          {(faltanDatos || (!cargando && error)) && (
            <Box sx={{ textAlign: "center", py: 12 }}>
              <Typography sx={{ color: MUTED, mb: 3 }}>{faltanDatos ? "Primero elige un servicio y un horario." : error}</Typography>
              <Button
                component={Link}
                href={servicioId ? `/horario/${servicioId}` : "/servicios"}
                variant="contained"
                sx={{
                  borderRadius: 999,
                  textTransform: "none",
                  px: 4,
                  bgcolor: RED,
                  "&:hover": { bgcolor: "#B8200F" },
                }}
              >
                Elegir horario
              </Button>
            </Box>
          )}

          {!faltanDatos && !cargando && !error && evento && horario && (
            <>
              {/* Encabezado */}
              <Typography
                component="h1"
                sx={{
                  ...titulo,
                  fontSize: { xs: 40, md: 56 },
                  lineHeight: 1.1,
                  mb: 1,
                }}
              >
                Platos disponibles
              </Typography>
              <Typography sx={{ color: MUTED, mb: 6 }}>
                {evento.nombre} · {hora12(horario.hora)}. Elige los platos y
                bebidas disponibles.
              </Typography>

              {/* Platos del horario */}
              {platos.length === 0 ? (
                <Typography sx={{ color: MUTED }}>
                  Este horario no tiene platos disponibles.
                </Typography>
              ) : (
                <Box sx={{ display: "grid", gap: 3 }}>
                  {platos.map((p) => {
                    const info = catalogo.get(p.id_producto);
                    const cant = cantidades[p.id_producto] ?? 0;
                    const agotado = p.disponibles === 0;
                    return (
                      <Box
                        key={p.id_producto}
                        component="article"
                        sx={{
                          display: "grid",
                          gap: 3,
                          alignItems: "center",
                          gridTemplateColumns: { xs: "1fr", md: "1fr 280px" },
                          border: `1px solid ${LINE}`,
                          p: { xs: 2, md: 3 },
                          opacity: agotado ? 0.5 : 1,
                        }}
                      >
                        <Box sx={{ minWidth: 0, order: { xs: 2, md: 1 } }}>
                          <Typography
                            component="h3"
                            sx={{ ...titulo, fontSize: 28 }}
                          >
                            {p.nombre}
                          </Typography>
                          {info?.descripcion && (
                            <Typography
                              sx={{ color: MUTED, fontSize: 14, mb: 0.5 }}
                            >
                              {info.descripcion}
                            </Typography>
                          )}
                          <Typography sx={{ fontSize: 14, mb: 2 }}>
                            {dinero(Number(p.precio))} ·{" "}
                            {agotado
                              ? "Agotado"
                              : `${p.disponibles} de ${p.cupo_total} disponibles`}
                          </Typography>

                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            <Slider
                              value={cant}
                              min={0}
                              max={p.disponibles}
                              step={1}
                              marks
                              disabled={agotado}
                              valueLabelDisplay="auto"
                              aria-label={`Cantidad de ${p.nombre}`}
                              onChange={(_, v) =>
                                setCantidades((prev) => ({
                                  ...prev,
                                  [p.id_producto]: v as number,
                                }))
                              }
                              sx={{ color: RED }}
                            />
                            <Typography
                              sx={{
                                ...titulo,
                                fontSize: 28,
                                minWidth: 36,
                                textAlign: "right",
                              }}
                            >
                              {cant}
                            </Typography>
                          </Box>
                        </Box>

                        <Box
                          sx={{
                            order: { xs: 1, md: 2 },
                            aspectRatio: "1 / 1",
                            border: `1px solid ${LINE}`,
                            bgcolor: SOFT,
                            display: "grid",
                            placeItems: "center",
                            overflow: "hidden",
                          }}
                        >
                          {info?.imagenUrl ? (
                            <Box
                              component="img"
                              src={info.imagenUrl}
                              alt={p.nombre}
                              sx={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                          ) : (
                            <Box
                              aria-hidden
                              sx={{
                                width: "62%",
                                aspectRatio: "1 / 1",
                                borderRadius: "50%",
                                bgcolor: SUN,
                                color: "#fff",
                                display: "grid",
                                placeItems: "center",
                                fontFamily: marcellus.style.fontFamily,
                                fontSize: 40,
                              }}
                            >
                              {p.nombre.charAt(0).toUpperCase()}
                            </Box>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              )}

              {/* Bebidas */}
              <Typography
                component="h2"
                sx={{ ...titulo, fontSize: { xs: 28, md: 36 }, mt: 8, mb: 1 }}
              >
                Bebidas
              </Typography>
              <Typography sx={{ color: MUTED, mb: 3 }}>
                Si quieres, puedes pedir tus bebidas desde ya.
              </Typography>

              <Box
                sx={{
                  display: "grid",
                  gap: 2.5,
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                }}
              >
                {bebidasHorario.length === 0 && (
                  <Typography sx={{ color: MUTED }}>
                    Este horario no tiene bebidas disponibles.
                  </Typography>
                )}
                {bebidasHorario.map((b) => {
                  const agotado = b.disponibles === 0;
                  // opciones 0..disponibles (tope de 10 para que el menú sea manejable)
                  const opciones = Array.from(
                    { length: Math.min(b.disponibles, 10) + 1 },
                    (_, n) => n,
                  );
                  return (
                    <Box
                      key={b.id_producto}
                      sx={{
                        border: `1px solid ${LINE}`,
                        p: 2,
                        minWidth: 0,
                        opacity: agotado ? 0.5 : 1,
                      }}
                    >
                      <Typography sx={{ ...titulo, fontSize: 20 }}>
                        {b.nombre}
                      </Typography>
                      <Typography sx={{ color: MUTED, fontSize: 14, mb: 1.5 }}>
                        {dinero(Number(b.precio))} ·{" "}
                        {agotado ? "Agotado" : `${b.disponibles} disponibles`}
                      </Typography>
                      <Select
                        fullWidth
                        size="small"
                        disabled={agotado}
                        value={cantidades[b.id_producto] ?? 0}
                        onChange={(e) =>
                          setCantidades((prev) => ({
                            ...prev,
                            [b.id_producto]: Number(e.target.value),
                          }))
                        }
                      >
                        {opciones.map((n) => (
                          <MenuItem key={n} value={n}>
                            {n}
                          </MenuItem>
                        ))}
                      </Select>
                    </Box>
                  );
                })}
              </Box>

              {/* Notas + confirmar */}
              <Box sx={{ mt: 8, maxWidth: 560 }}>
                <Typography
                  component="h2"
                  sx={{ ...titulo, fontSize: 28, mb: 1.5 }}
                >
                  Notas
                </Typography>
                <TextField
                  fullWidth
                  multiline
                  minRows={5}
                  placeholder="Alergias, preferencias, indicaciones para la cocina…"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                />
                <Button
                  variant="contained"
                  disabled={lineas.length === 0 || enviando}
                  onClick={confirmar}
                  sx={{
                    mt: 3,
                    minHeight: 48,
                    px: 4,
                    textTransform: "none",
                    fontWeight: 600,
                    bgcolor: RED,
                    color: "#fff",
                    "&:hover": { bgcolor: "#B8200F" },
                    "&.Mui-disabled": { bgcolor: "#E8E8E8", color: MUTED },
                  }}
                >
                  {enviando
                    ? "Reservando…"
                    : `Confirmar Platos y Bebidas · ${dinero(total)}`}
                </Button>

                {errorEnvio && (
                  <Alert
                    severity="error"
                    sx={{ mt: 2, borderRadius: 0 }}
                    action={
                      sinSesion ? (
                        // Vuelve a este mismo pedido después de entrar
                        <Button
                          component={Link}
                          href={conSiguiente("/login", `/pedido?${params.toString()}`)}
                          color="inherit"
                          size="small"
                        >
                          Iniciar sesión
                        </Button>
                      ) : undefined
                    }
                  >
                    {errorEnvio}
                  </Alert>
                )}
              </Box>
            </>
          )}
        </Box>
      </Box>
    </main>
  );
}

// useSearchParams necesita un Suspense para que el build de Next no falle
export default function PedidoPage() {
  return (
    <Suspense fallback={null}>
      <Pedidos />
    </Suspense>
  );
}
