"use client";

import { useState } from "react";
import { Box, Button, GlobalStyles, Grid, Typography } from "@mui/material";
import { Inter, Marcellus } from "next/font/google";
import { imagenProducto, type EventoApi } from "@/lib/api";
import { useRouter } from "next/navigation";
const inter = Inter({ subsets: ["latin"], display: "swap" });

const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

function formatearHora(valor: string): string {
  const fecha = new Date(valor);

  const horas = fecha.getUTCHours();
  const minutos = fecha.getUTCMinutes();

  const periodo = horas >= 12 ? "pm" : "am";
  const hora12 = horas % 12 || 12;

  return minutos === 0
    ? `${hora12}${periodo}`
    : `${hora12}:${String(minutos).padStart(2, "0")}${periodo}`;
}

function formatearRangoHorario(rango: string): string {
  // Si viene como una fecha ISO individual
  if (rango.includes("T")) {
    return formatearHora(rango);
  }

  // Si viene como "10:00 - 12:00"
  const [inicio, fin] = rango.split(" - ");

  if (!inicio || !fin) return rango;

  const convertir = (hora: string) => {
    const [h, m] = hora.split(":").map(Number);
    const periodo = h >= 12 ? "pm" : "am";
    const hora12 = h % 12 || 12;

    return m === 0
      ? `${hora12}${periodo}`
      : `${hora12}:${String(m).padStart(2, "0")}${periodo}`;
  };

  return `${convertir(inicio)} - ${convertir(fin)}`;
}

const RED = "#D42A1B";
const SUN = "#EE3124";
const LINE = "#E2E2E2";
const SOFT = "#F6F6F6";
const MUTED = "#6B6B6B";
const TEXT_SOFT = "#4A4A4A";

const titulo = {
  fontFamily: marcellus.style.fontFamily,
  fontWeight: 400,
  margin: 0,
};

export default function Horarios({ evento }: { evento: EventoApi }) {
  const [horarioId, setHorarioId] = useState(
    evento.horarios[0]?.id_horario ?? "",
  );
  const router = useRouter();
  const [cantidades, setCantidades] = useState<Record<string, number>>({});

  const horario = evento.horarios.find((h) => h.id_horario === horarioId);

  const total = Object.values(cantidades).reduce((a, b) => a + b, 0);

  const platosDisponibles =
    horario?.productos.reduce(
      (sum, producto) => sum + producto.disponibles,
      0,
    ) ?? 0;

  const restantes = Math.max(0, platosDisponibles - total);

  // Cambiar de horario y reiniciar las cantidades
  const elegirHorario = (id: string) => {
    setHorarioId(id);
    setCantidades({});
  };

  return (
    <main className={inter.className}>
      <GlobalStyles
        styles={{
          "html, body": {
            backgroundColor: "#fff",
            margin: 0,
          },
        }}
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
          <Typography
            component="h1"
            sx={{
              ...titulo,
              fontSize: { xs: 40, md: 56 },
              lineHeight: 1.1,
              mb: 1,
            }}
          >
            Horarios de servicio
          </Typography>

          <Typography sx={{ color: TEXT_SOFT, mb: 6 }}>
            {evento.nombre}: elige el horario en que realizarás tu reserva.
          </Typography>

          <Grid container spacing={5}>
            {/* Columna izquierda: horarios */}
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography
                component="h2"
                sx={{ ...titulo, fontSize: 26, mb: 2 }}
              >
                Elige un Horario
              </Typography>

              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.5,
                }}
              >
                {evento.horarios.map((h) => {
                  const disponibles = h.productos.reduce(
                    (sum, p) => sum + p.disponibles,
                    0,
                  );

                  const agotado = !h.abierto || disponibles <= 0;
                  const activo = h.id_horario === horarioId;

                  const restantesHorario = activo
                    ? Math.max(0, disponibles - total)
                    : disponibles;

                  return (
                    <Button
                      key={h.id_horario}
                      variant="contained"
                      disabled={agotado}
                      aria-pressed={activo}
                      onClick={() => elegirHorario(h.id_horario)}
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        textTransform: "none",
                        borderRadius: 0,
                        boxShadow: "none",
                        minHeight: 64,
                        px: 2.5,
                        bgcolor: activo ? RED : "#fff",
                        color: activo ? "#fff" : "#000",
                        border: `1px solid ${activo ? RED : "#CFCFCF"}`,
                        "&:hover": {
                          bgcolor: activo ? RED : SOFT,
                          borderColor: SUN,
                          boxShadow: "none",
                        },
                        "&.Mui-disabled": {
                          bgcolor: "#fff",
                          color: "#9A9A9A",
                          borderStyle: "dashed",
                          borderColor: "#D5D5D5",
                        },
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 17 }}>
                        Horas: {formatearRangoHorario(h.hora)}
                      </span>

                      <span style={{ fontSize: 14 }}>
                        {agotado
                          ? "Agotado"
                          : `${restantesHorario} platos restantes`}
                      </span>
                    </Button>
                  );
                })}

                {evento.horarios.length === 0 && (
                  <Typography sx={{ color: MUTED }}>
                    No hay horarios disponibles para este servicio.
                  </Typography>
                )}
              </Box>
            </Grid>

            {/* Columna derecha */}
            <Grid size={{ xs: 12, md: 8 }}>
              {/* Información del lugar */}
              <Box
                sx={{
                  border: `1px solid ${LINE}`,
                  bgcolor: SOFT,
                  p: 4,
                  mb: 4,
                }}
              >
                <Typography
                  component="h2"
                  sx={{ ...titulo, fontSize: 26, mb: 1.5 }}
                >
                  Lugar de Reserva
                </Typography>

                <Typography>Jonetsu Japanese Kitchen</Typography>

                <Typography sx={{ color: TEXT_SOFT }}>
                  San Pedro Sula, Honduras
                </Typography>

                <Typography sx={{ color: MUTED }}>
                  [DIRECCIÓN DEL LOCAL]
                </Typography>

                {horario ? (
                  <>
                    <Typography sx={{ color: MUTED, fontSize: 14, mt: 2 }}>
                      Horario elegido:{" "}
                      {formatearRangoHorario(horario.hora)}{" "}
                    </Typography>

                    <Typography sx={{ color: MUTED, fontSize: 14 }}>
                      {total} platos seleccionados · {restantes} disponibles
                    </Typography>
                  </>
                ) : (
                  <Typography sx={{ color: MUTED, mt: 2 }}>
                    Selecciona un horario para ver los platos.
                  </Typography>
                )}
                <Button
                  variant="contained"
                  disabled={!horario}
                  onClick={() =>
                    router.push(
                      `/pedido?servicio=${evento.id_evento}&horario=${horario!.id_horario}`,
                    )
                  }
                  sx={{
                    mt: 3,
                    minHeight: 48,
                    px: 4,
                    textTransform: "none",
                    fontWeight: 600,
                    bgcolor: RED,
                    color: "#fff",
                    "&:hover": { bgcolor: "#B8200F" },
                    "&.Mui-disabled": {
                      bgcolor: "#E8E8E8",
                      color: MUTED,
                    },
                  }}
                >
                  Confirmar Horario
                </Button>
              </Box>

              {/* Productos disponibles */}
              <Box>
                <Typography
                  component="h2"
                  sx={{ ...titulo, fontSize: 26, mb: 2 }}
                >
                  Platos Disponibles
                </Typography>

                {!horario ? (
                  <Typography sx={{ color: MUTED }}>
                    No hay un horario seleccionado.
                  </Typography>
                ) : horario.productos.length === 0 ? (
                  <Typography sx={{ color: MUTED }}>
                    No hay platos disponibles en este horario.
                  </Typography>
                ) : (
                  <Box
                    sx={{
                      display: "grid",
                      gap: 2.5,
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(200px, 1fr))",
                    }}
                  >
                    {horario.productos.map((p) => {
                      const agotado = p.disponibles <= 0;

                      return (
                        <Box
                          key={p.id_producto}
                          component="article"
                          sx={{ minWidth: 0 }}
                        >
                          {p.imagen_url ? (
                            <Box
                              component="img"
                              src={imagenProducto(p.id_producto)}
                              alt={p.nombre}
                              loading="lazy"
                              sx={{
                                display: "block",
                                width: "100%",
                                aspectRatio: "1 / 1",
                                objectFit: "cover",
                                border: `1px solid ${LINE}`,
                                bgcolor: SOFT,
                                mb: 1.5,
                                ...(agotado && {
                                  filter: "grayscale(1)",
                                  opacity: 0.5,
                                }),
                              }}
                            />
                          ) : (
                            // Sin imagen: la inicial del plato
                            <Box
                              aria-hidden
                              sx={{
                                aspectRatio: "1 / 1",
                                border: `1px solid ${LINE}`,
                                bgcolor: SOFT,
                                display: "grid",
                                placeItems: "center",
                                mb: 1.5,
                              }}
                            >
                              <Box
                                sx={{
                                  width: "62%",
                                  aspectRatio: "1 / 1",
                                  borderRadius: "50%",
                                  bgcolor: agotado ? "#BDBDBD" : SUN,
                                  color: "#fff",
                                  display: "grid",
                                  placeItems: "center",
                                  fontFamily: marcellus.style.fontFamily,
                                  fontSize: 40,
                                }}
                              >
                                {p.nombre.charAt(0)}
                              </Box>
                            </Box>
                          )}

                          <Typography
                            component="h3"
                            sx={{ ...titulo, fontSize: 22 }}
                          >
                            {p.nombre}
                          </Typography>

                          <Typography sx={{ color: TEXT_SOFT, fontSize: 14 }}>
                            L. {Number(p.precio).toFixed(2)}
                          </Typography>

                          <Typography
                            sx={{
                              color: agotado ? RED : MUTED,
                              fontSize: 14,
                              mb: 1.5,
                            }}
                          >
                            {agotado
                              ? "Agotado"
                              : `${p.disponibles} disponibles`}
                          </Typography>

                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 2,
                            }}
                          ></Box>
                        </Box>
                      );
                    })}
                  </Box>
                )}
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </main>
  );
}
