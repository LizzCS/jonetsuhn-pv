"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Box,
  Button,
  CircularProgress,
  GlobalStyles,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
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

const SEGUNDOS_TOTALES = 15 * 60; // timer de 5 minutos

// Datos de ejemplo: reemplázalos por los de tu API / estado del pedido
const PEDIDO = {
  id: "JNT-000123",
  lineas: [
    { id: "gyoza", nombre: "Gyoza", cant: 2, precio: 6 },
    { id: "ramen", nombre: "Ramen", cant: 3, precio: 9 },
    { id: "sushi", nombre: "Sushi", cant: 3, precio: 12 },
  ],
  servicio: {
    lugar: "Jonetsu Japanese Kitchen",
    ciudad: "San Pedro Sula, Honduras",
    direccion: "[DIRECCIÓN DEL LOCAL]",
    tipo: "En el local",
    hora: "7pm - 9pm",
  },
};

const titulo = {
  fontFamily: marcellus.style.fontFamily,
  fontWeight: 400,
  margin: 0,
};

const dinero = (n: number) => `$${n.toFixed(2)}`;

type Estado = "pendiente" | "pagado" | "expirado";

export default function Pago() {
  const [estado, setEstado] = useState<Estado>("pendiente");
  const [segundos, setSegundos] = useState(SEGUNDOS_TOTALES);

  useEffect(() => {
    if (estado !== "pendiente") return;
    const t = setInterval(() => {
      setSegundos((s) => {
        if (s <= 1) {
          clearInterval(t);
          setEstado("expirado");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [estado]);

  const mm = String(Math.floor(segundos / 60)).padStart(2, "0");
  const ss = String(segundos % 60).padStart(2, "0");
  const progreso = (segundos / SEGUNDOS_TOTALES) * 100;
  const total = PEDIDO.lineas.reduce((a, l) => a + l.cant * l.precio, 0);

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
          {/* ===== PAGO EXITOSO ===== */}
          {estado === "pagado" && (
            <Box sx={{ textAlign: "center", py: { xs: 6, md: 10 } }}>
              <Box
                aria-hidden
                sx={{
                  width: 96,
                  height: 96,
                  borderRadius: "50%",
                  bgcolor: SUN,
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  fontFamily: marcellus.style.fontFamily,
                  fontSize: 44,
                  mx: "auto",
                  mb: 4,
                }}
              >
                ✓
              </Box>
              <Typography
                component="h1"
                sx={{
                  ...titulo,
                  fontSize: { xs: 40, md: 64 },
                  lineHeight: 1.1,
                }}
              >
                Pago exitoso
              </Typography>
              <Typography sx={{ color: TEXT_SOFT, mt: 2 }}>
                Tu pedido fue confirmado.
              </Typography>
              <Typography sx={{ ...titulo, fontSize: 28, mt: 3 }}>
                ID del pedido: {PEDIDO.id}
              </Typography>
              <Typography sx={{ color: MUTED, mt: 1 }}>
                {PEDIDO.servicio.lugar} · {PEDIDO.servicio.hora}
              </Typography>

              <Button
                component={Link}
                href="/"
                variant="contained"
                sx={{
                  mt: 5,
                  minHeight: 48,
                  px: 4,
                  borderRadius: 999,
                  textTransform: "none",
                  fontWeight: 600,
                  bgcolor: RED,
                  "&:hover": { bgcolor: "#B8200F" },
                }}
              >
                Volver al inicio
              </Button>
            </Box>
          )}

          {/* ===== TIEMPO AGOTADO ===== */}
          {estado === "expirado" && (
            <Box sx={{ textAlign: "center", py: { xs: 6, md: 10 } }}>
              <Typography
                component="h1"
                sx={{
                  ...titulo,
                  fontSize: { xs: 36, md: 56 },
                  lineHeight: 1.1,
                }}
              >
                Se acabó el tiempo
              </Typography>
              <Typography sx={{ color: TEXT_SOFT, mt: 2 }}>
                El pedido no se pagó a tiempo y no fue confirmado. Puedes
                intentarlo de nuevo.
              </Typography>
              <Button
                component={Link}
                href="/pedido"
                variant="contained"
                sx={{
                  mt: 5,
                  minHeight: 48,
                  px: 4,
                  borderRadius: 999,
                  textTransform: "none",
                  fontWeight: 600,
                  bgcolor: RED,
                  "&:hover": { bgcolor: "#B8200F" },
                }}
              >
                Volver a pedir
              </Button>
            </Box>
          )}

          {/* ===== CONFIRMACIÓN / PAGO ===== */}
          {estado === "pendiente" && (
            <>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 3,
                  flexWrap: "wrap",
                  mb: 6,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component="h1"
                    sx={{
                      ...titulo,
                      fontSize: { xs: 40, md: 56 },
                      lineHeight: 1.1,
                      mb: 1,
                    }}
                  >
                    Confirma tu pedido
                  </Typography>
                  <Typography sx={{ color: TEXT_SOFT }}>
                    Realiza el pago antes de que termine el tiempo para
                    confirmar tu reserva.
                  </Typography>
                </Box>

                {/* Timer de 5 minutos */}
                <Box
                  role="timer"
                  aria-label={`Tiempo restante ${mm}:${ss}`}
                  sx={{ position: "relative", width: 120, height: 120 }}
                >
                  <CircularProgress
                    variant="determinate"
                    value={100}
                    size={120}
                    thickness={3}
                    sx={{ color: LINE, position: "absolute", inset: 0 }}
                  />
                  <CircularProgress
                    variant="determinate"
                    value={progreso}
                    size={120}
                    thickness={3}
                    sx={{ color: segundos <= 60 ? SUN : RED }}
                  />
                  <Box
                    sx={{
                      position: "absolute",
                      inset: 0,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <Typography sx={{ ...titulo, fontSize: 28 }}>
                      {mm}:{ss}
                    </Typography>
                  </Box>
                </Box>
              </Box>

              <Box
                sx={{
                  display: "grid",
                  gap: 4,
                  gridTemplateColumns: { xs: "1fr", md: "3fr 2fr" },
                  alignItems: "start",
                }}
              >
                {/* Columna izquierda: desglose + pago */}
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component="h2"
                    sx={{ ...titulo, fontSize: 26, mb: 2 }}
                  >
                    Desglose del pedido
                  </Typography>

                  <Box sx={{ border: `1px solid ${LINE}`, overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: SOFT }}>
                          <TableCell>Plato</TableCell>
                          <TableCell align="right">Cant</TableCell>
                          <TableCell align="right">Total</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {PEDIDO.lineas.map((l) => (
                          <TableRow key={l.id}>
                            <TableCell>{l.nombre}</TableCell>
                            <TableCell align="right">{l.cant}</TableCell>
                            <TableCell align="right">
                              {dinero(l.cant * l.precio)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow>
                          <TableCell />
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            TOTAL
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {dinero(total)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </Box>

                  <Typography
                    component="h2"
                    sx={{ ...titulo, fontSize: 26, mt: 5, mb: 2 }}
                  >
                    Link de pago o transferencia
                  </Typography>
                  <Box
                    sx={{
                      border: `1px dashed ${LINE}`,
                      bgcolor: SOFT,
                      p: 3,
                      color: MUTED,
                      fontSize: 14,
                    }}
                  >
                    Aquí irá el link de pago o las instrucciones de
                    transferencia (en definición).
                  </Box>

                  {/* Reemplazar por la verificación real del pago */}
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() => setEstado("pagado")}
                    sx={{
                      mt: 4,
                      py: 1.5,
                      borderRadius: 0,
                      textTransform: "none",
                      fontSize: 16,
                      bgcolor: RED,
                      "&:hover": { bgcolor: "#B8200F" },
                    }}
                  >
                    Ya realicé el pago
                  </Button>
                </Box>

                {/* Columna derecha: datos del servicio */}
                <Box
                  component="aside"
                  sx={{ border: `1px solid ${LINE}`, bgcolor: SOFT, p: 4 }}
                >
                  <Typography
                    component="h2"
                    sx={{ ...titulo, fontSize: 26, mb: 2 }}
                  >
                    Datos del servicio
                  </Typography>

                  <Typography sx={{ fontWeight: 600 }}>
                    {PEDIDO.servicio.lugar}
                  </Typography>
                  <Typography sx={{ color: TEXT_SOFT }}>
                    {PEDIDO.servicio.ciudad}
                  </Typography>
                  <Typography sx={{ color: MUTED, mb: 2 }}>
                    {PEDIDO.servicio.direccion}
                  </Typography>

                  <Box
                    sx={{
                      display: "grid",
                      gap: 1,
                      pt: 2,
                      borderTop: `1px solid ${LINE}`,
                      fontSize: 14,
                    }}
                  >
                    <Box
                      sx={{ display: "flex", justifyContent: "space-between" }}
                    >
                      <span style={{ color: MUTED }}>Servicio</span>
                      <span>{PEDIDO.servicio.tipo}</span>
                    </Box>
                    <Box
                      sx={{ display: "flex", justifyContent: "space-between" }}
                    >
                      <span style={{ color: MUTED }}>Horario</span>
                      <span>{PEDIDO.servicio.hora}</span>
                    </Box>
                    <Box
                      sx={{ display: "flex", justifyContent: "space-between" }}
                    >
                      <span style={{ color: MUTED }}>Pedido</span>
                      <span>{PEDIDO.id}</span>
                    </Box>
                  </Box>

                  <Typography sx={{ color: MUTED, fontSize: 13, mt: 3 }}>
                    Recordatorio: el pedido solo se efectúa si está pagado.
                  </Typography>
                </Box>
              </Box>
            </>
          )}
        </Box>
      </Box>
    </main>
  );
}
