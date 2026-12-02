"use client";

import { useState } from "react";
import {
  Box,
  Button,
  GlobalStyles,
  Grid,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import { Inter, Marcellus } from "next/font/google";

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
const MUTED = "#6B6B6B";
const TEXT_SOFT = "#4A4A4A";

// Datos de ejemplo: reemplázalos por los de tu API
const HORARIOS = [
  { id: 1, hora: "7pm - 9pm", platos: 5 },
  { id: 2, hora: "8pm - 10pm", platos: 5 },
  { id: 3, hora: "9pm - 11pm", platos: 0 },
];

const PLATOS = [
  {
    id: "gyoza",
    kanji: "餃子",
    nombre: "Gyoza",
    descripcion: "Empanadillas japonesas a la plancha.",
  },
  {
    id: "ramen",
    kanji: "ラーメン",
    nombre: "Ramen",
    descripcion: "Caldo de la casa con fideos y huevo.",
  },
  {
    id: "sushi",
    kanji: "寿司",
    nombre: "Sushi",
    descripcion: "Selección de rolls del día.",
  },
];

const titulo = {
  fontFamily: marcellus.style.fontFamily,
  fontWeight: 400,
  margin: 0,
};

export default function Horarios() {
  const [horarioId, setHorarioId] = useState(1);
  const [cantidades, setCantidades] = useState<Record<string, number>>({
    gyoza: 0,
    ramen: 0,
    sushi: 0,
  });

  const horario = HORARIOS.find((h) => h.id === horarioId)!;
  const total = Object.values(cantidades).reduce((a, b) => a + b, 0);
  const restantes = horario.platos - total;

  const elegirHorario = (id: number) => {
    setHorarioId(id);
    setCantidades({ gyoza: 0, ramen: 0, sushi: 0 }); // cada horario tiene su cupo
  };

  return (
    <main className={inter.className}>
      {/* Fondo blanco en toda la página */}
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
            Elige el horario en que recoges tu pedido y cuántos platos reservas.
          </Typography>

          <Grid container spacing={5}>
            {/* Columna izquierda: horarios */}
            <Grid size={{ xs: 12, md: 4 }}>
              <Box>
                <Typography
                  component="h2"
                  sx={{ ...titulo, fontSize: 26, mb: 2 }}
                >
                  Elige un Horario
                </Typography>

                <Box
                  sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
                >
                  {HORARIOS.map((h) => {
                    const agotado = h.platos === 0;
                    const activo = h.id === horarioId;
                    return (
                      <Button
                        key={h.id}
                        variant="contained"
                        disabled={agotado}
                        aria-pressed={activo}
                        onClick={() => elegirHorario(h.id)}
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
                          Horas: {h.hora}
                        </span>
                        <span style={{ fontSize: 14 }}>
                          {agotado
                            ? "Agotado"
                            : `${activo ? restantes : h.platos} platos restantes`}
                        </span>
                      </Button>
                    );
                  })}
                </Box>
              </Box>
            </Grid>

            {/* Columna derecha: lugar y platos */}
            <Grid size={{ xs: 12, md: 8 }}>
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
                <Typography sx={{ color: MUTED, fontSize: 14, mt: 1 }}>
                  Horario elegido: {horario.hora} · {total} de {horario.platos}{" "}
                  platos
                </Typography>

                <Button
                  variant="contained"
                  sx={{
                    mt: 3,
                    minHeight: 48,
                    px: 4,
                    borderRadius: 999,
                    textTransform: "none",
                    fontWeight: 600,
                    bgcolor: RED,
                    color: "#fff",
                    "&:hover": { bgcolor: "#B8200F" },
                    "&.Mui-disabled": { bgcolor: "#E8E8E8", color: MUTED },
                  }}
                >
                  Confirmar Horario
                </Button>
              </Box>

              <Box>
                <Typography
                  component="h2"
                  sx={{ ...titulo, fontSize: 26, mb: 2 }}
                >
                  Platos Disponibles
                </Typography>

                <Box
                  sx={{
                    display: "grid",
                    gap: 2.5,
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  }}
                >
                  {PLATOS.map((p) => {
                    const max = Math.max(0, cantidades[p.id] + restantes);
                    return (
                      <Box key={p.id} component="article" sx={{ minWidth: 0 }}>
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
                              bgcolor: SUN,
                              color: "#fff",
                              display: "grid",
                              placeItems: "center",
                              fontFamily: marcellus.style.fontFamily,
                              fontSize: 40,
                            }}
                          >
                            {p.kanji}
                          </Box>
                        </Box>

                        <Typography
                          component="h3"
                          sx={{ ...titulo, fontSize: 22 }}
                        >
                          {p.nombre}
                        </Typography>
                        <Typography
                          sx={{ color: TEXT_SOFT, fontSize: 14, mb: 1.5 }}
                        >
                          {p.descripcion}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </main>
  );
}
