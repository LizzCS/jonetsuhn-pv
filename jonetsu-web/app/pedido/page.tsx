"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Divider,
  MenuItem,
  Select,
  Slider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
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
const MUTED = "#5F5F5F";

// Datos de ejemplo: reemplázalos por los de tu API
const PLATOS = [
  {
    id: "gyoza",
    kanji: "餃子",
    nombre: "Gyoza",
    descripcion: "Empanadillas japonesas a la plancha.",
    precio: 6,
    disponibles: 10,
  },
  {
    id: "ramen",
    kanji: "ラーメン",
    nombre: "Ramen",
    descripcion: "Caldo de la casa con fideos y huevo.",
    precio: 9,
    disponibles: 8,
  },
  {
    id: "sushi",
    kanji: "寿司",
    nombre: "Sushi",
    descripcion: "Selección de rolls del día.",
    precio: 12,
    disponibles: 6,
  },
];

const BEBIDAS = [
  { id: "te", nombre: "Té verde", precio: 2 },
  { id: "sake", nombre: "Sake", precio: 7 },
  { id: "ramune", nombre: "Ramune", precio: 3 },
];

const HORARIOS = [
  { id: 1, hora: "7pm - 9pm", platos: 5 },
  { id: 2, hora: "8pm - 10pm", platos: 5 },
  { id: 3, hora: "9pm - 11pm", platos: 0 },
];

const titulo = {
  fontFamily: marcellus.style.fontFamily,
  fontWeight: 400,
  margin: 0,
};

const dinero = (n: number) => `$${n.toFixed(2)}`;

export default function Pedidos() {
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [bebidas, setBebidas] = useState<Record<string, number>>({});
  const [notas, setNotas] = useState("");
  const [servicio, setServicio] = useState<string>("local");
  const [horario, setHorario] = useState<number | "">("");

  const lineas = useMemo(() => {
    const platos = PLATOS.filter((p) => (cantidades[p.id] ?? 0) > 0).map(
      (p) => ({
        id: p.id,
        nombre: p.nombre,
        cant: cantidades[p.id],
        subtotal: cantidades[p.id] * p.precio,
      }),
    );
    const drinks = BEBIDAS.filter((b) => (bebidas[b.id] ?? 0) > 0).map((b) => ({
      id: b.id,
      nombre: b.nombre,
      cant: bebidas[b.id],
      subtotal: bebidas[b.id] * b.precio,
    }));
    return [...platos, ...drinks];
  }, [cantidades, bebidas]);

  const total = lineas.reduce((acc, l) => acc + l.subtotal, 0);

  return (
    <main className={inter.className}>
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
            Elige los platos y bebidas disponibles.
          </Typography>

          {/* Platos: controles a la izquierda, tarjeta a la derecha */}
          <Box sx={{ display: "grid", gap: 3 }}>
            {PLATOS.map((p) => {
              const cant = cantidades[p.id] ?? 0;
              return (
                <Box
                  key={p.id}
                  component="article"
                  sx={{
                    display: "grid",
                    gap: 3,
                    alignItems: "center",
                    gridTemplateColumns: { xs: "1fr", md: "1fr 280px" },
                    border: `1px solid ${LINE}`,
                    p: { xs: 2, md: 3 },
                  }}
                >
                  <Box sx={{ minWidth: 0, order: { xs: 2, md: 1 } }}>
                    <Typography component="h3" sx={{ ...titulo, fontSize: 28 }}>
                      {p.nombre}
                    </Typography>
                    <Typography sx={{ color: MUTED, fontSize: 14, mb: 0.5 }}>
                      {p.descripcion}
                    </Typography>
                    <Typography sx={{ fontSize: 14, mb: 2 }}>
                      {dinero(p.precio)} · {p.disponibles} disponibles
                    </Typography>

                    <Box sx={{ display: "flex", alignItems: "center", gap: 3 }}>
                      <Slider
                        value={cant}
                        min={0}
                        max={p.disponibles}
                        step={1}
                        marks
                        valueLabelDisplay="auto"
                        aria-label={`Cantidad de ${p.nombre}`}
                        onChange={(_, v) =>
                          setCantidades((prev) => ({
                            ...prev,
                            [p.id]: v as number,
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
                    aria-hidden
                    sx={{
                      order: { xs: 1, md: 2 },
                      aspectRatio: "1 / 1",
                      border: `1px solid ${LINE}`,
                      bgcolor: SOFT,
                      display: "grid",
                      placeItems: "center",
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
                </Box>
              );
            })}
          </Box>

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
            {BEBIDAS.map((b) => (
              <Box
                key={b.id}
                sx={{ border: `1px solid ${LINE}`, p: 2, minWidth: 0 }}
              >
                <Typography sx={{ ...titulo, fontSize: 20 }}>
                  {b.nombre}
                </Typography>
                <Typography sx={{ color: MUTED, fontSize: 14, mb: 1.5 }}>
                  {dinero(b.precio)}
                </Typography>
                <Select
                  fullWidth
                  size="small"
                  value={bebidas[b.id] ?? 0}
                  onChange={(e) =>
                    setBebidas((prev) => ({
                      ...prev,
                      [b.id]: Number(e.target.value),
                    }))
                  }
                >
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <MenuItem key={n} value={n}>
                      {n}
                    </MenuItem>
                  ))}
                </Select>
              </Box>
            ))}
          </Box>

          {/* Notas + advertencia */}
          <Box
            sx={{
              display: "grid",
              gap: 3,
              mt: 8,
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              alignItems: "start",
            }}
          >
            {/* Notas - put them in columns? 1 - 1*/}
            <Box>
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
                Confirmar Platos y Bebidas
              </Button>{" "}
            </Box>
          </Box>
        </Box>
      </Box>
    </main>
  );
}
