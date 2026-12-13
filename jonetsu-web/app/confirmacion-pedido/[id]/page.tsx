"use client";

import {
  useMemo,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import { olvidarPendiente } from "@/lib/pedidoGuardado";
import { useParams, useRouter } from "next/navigation";
import {
  Alert,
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
import {
  ApiError,
  getTicket,
  retirarTicket,
  subirComprobante,
  soloFecha,
  hora12,
  type TicketDetalleApi,
} from "@/lib/api";
import { formatFecha } from "@/lib/data";
import { optimizarImagen } from "@/lib/imagen";

// app/confirmacion-pedido/[id]/page.tsx  (id = id_ticket)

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

// Datos del negocio. No hay dirección fija: cada pop-up es en un lugar distinto
const LOCAL = {
  nombre: "Jonetsu Japanese Kitchen",
  ciudad: "San Pedro Sula, Honduras",
};

const POLL_MS = 10_000;

// Mensaje para el cliente cuando no se puede abrir el pedido
function mensajeCarga(e: unknown) {
  if (e instanceof ApiError && e.status === 404) return "No encontramos este pedido.";
  if (e instanceof ApiError && e.status === 401) return "Inicia sesión para ver este pedido.";
  return e instanceof Error ? e.message : "No se pudo cargar el pedido.";
}

// Cuenta regresiva fija de 20 minutos (no depende de la hora del servidor)
const RESERVA_SEG = 20 * 60;

// Datos para hacer la transferencia
const CUENTA = {
  banco: "BAC",
  numero: "727199891",
  titular: "Josue Mauricio Hernandez Gonzales",
};

const titulo = {
  fontFamily: marcellus.style.fontFamily,
  fontWeight: 400,
  margin: 0,
};

const dinero = (n: number) => `L. ${n.toFixed(2)}`;

type Vista = "pendiente" | "revision" | "pagado" | "expirado";

function Pago() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [ticket, setTicket] = useState<TicketDetalleApi | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [segundos, setSegundos] = useState(RESERVA_SEG);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [errorSubida, setErrorSubida] = useState<string | null>(null);

  // Recarga silenciosa (sondeo cada 10 s): si falla, se mantiene lo que había
  const cargar = useCallback(async () => {
    try {
      setTicket(await getTicket(id));
      setError(null);
    } catch {
      // se reintenta en el siguiente sondeo
    }
  }, [id]);

  // Carga inicial: el estado se actualiza solo cuando llega la respuesta
  useEffect(() => {
    let vigente = true;
    getTicket(id)
      .then((t) => {
        if (!vigente) return;
        setTicket(t);
        setError(null);
      })
      .catch((e: unknown) => {
        if (vigente) setError(mensajeCarga(e));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [id]);

  const estado = ticket?.estado as string | undefined;

  // Un comprobante enviado queda "pendiente" hasta que el staff lo verifica
  const pagoEnCurso =
    ticket?.pagos.some(
      (p) => p.estado === "pendiente" || p.estado === "verificado",
    ) ?? false;
  const pagoRechazado =
    ticket?.pagos.some((p) => p.estado === "rechazado") ?? false;
  const vista: Vista | null = !ticket
    ? null
    : estado === "confirmado" || estado === "entregado"
      ? "pagado"
      : estado === "cancelado"
        ? "expirado"
        : pagoEnCurso
          ? "revision" // el comprobante ya se envió y espera verificación
          : estado === "reservado"
            ? segundos === 0
              ? "expirado"
              : "pendiente"
            : "revision";

  // Cuenta regresiva (solo mientras corre el plazo)
  useEffect(() => {
    if (vista !== "pendiente") return;
    const t = setInterval(() => setSegundos((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [vista]);

  // Revisa cada 10 s si el staff ya confirmó el pago
  useEffect(() => {
    if (vista !== "pendiente" && vista !== "revision") return;
    const t = setInterval(() => void cargar(), POLL_MS);
    return () => clearInterval(t);
  }, [vista, cargar]);

  const volver = async () => {
    if (!ticket) return;
    setSaliendo(true);
    setAviso(null);
    try {
      await retirarTicket(ticket.id_ticket);
      router.push(
        `/pedido?servicio=${ticket.horario.id_evento}&horario=${ticket.horario.id_horario}`,
      );
    } catch (e) {
      setAviso((e as Error).message);
      setSaliendo(false);
    }
  };

  // Vista previa de la foto elegida (se deriva del archivo; se libera al cambiarlo)
  const preview = useMemo(
    () => (archivo ? URL.createObjectURL(archivo) : null),
    [archivo],
  );
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  // Las fotos grandes del celular se reducen antes de subir (el API acepta
  // hasta 5 MB). Se deja más resolución que en el menú para que el texto del
  // comprobante siga legible.
  const elegirArchivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const f = input.files?.[0] ?? null;
    input.value = ""; // permite volver a elegir la misma foto
    setErrorSubida(null);
    if (!f) return;

    setProcesando(true);
    try {
      const r = await optimizarImagen(f, { ladoMax: 2000, calidad: 0.88 });
      setArchivo(r.archivo);
    } catch (err) {
      setArchivo(null);
      setErrorSubida((err as Error).message);
    } finally {
      setProcesando(false);
    }
  };

  const enviarComprobante = async () => {
    if (!ticket || !archivo) return;
    setSubiendo(true);
    setErrorSubida(null);
    try {
      await subirComprobante(ticket.id_ticket, archivo);
      // Ya tiene comprobante: volver a /pedido no debe retirar esta reserva
      olvidarPendiente(ticket.horario.id_horario);
      setArchivo(null);
      await cargar(); // pasa a "Estamos revisando tu pago"
    } catch (e) {
      setErrorSubida((e as Error).message);
    } finally {
      setSubiendo(false);
    }
  };

  const mm = String(Math.floor(segundos / 60)).padStart(2, "0");
  const ss = String(segundos % 60).padStart(2, "0");
  const progreso = Math.min(100, (segundos / RESERVA_SEG) * 100);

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
          {cargando && (
            <Box sx={{ display: "grid", placeItems: "center", py: 12 }}>
              <CircularProgress sx={{ color: RED }} aria-label="Cargando" />
            </Box>
          )}

          {!cargando && error && (
            <Box sx={{ textAlign: "center", py: 12 }}>
              <Typography sx={{ color: TEXT_SOFT, mb: 3 }}>{error}</Typography>
              <Button
                component={Link}
                href="/servicios"
                variant="contained"
                sx={{
                  borderRadius: 999,
                  textTransform: "none",
                  px: 4,
                  bgcolor: RED,
                  "&:hover": { bgcolor: "#B8200F" },
                }}
              >
                Ir a servicios
              </Button>
            </Box>
          )}

          {/* ===== PAGO EXITOSO ===== */}
          {ticket && vista === "pagado" && (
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
                Tu pedido fue confirmado. Presenta este código el día del
                servicio.
              </Typography>
              <Typography sx={{ ...titulo, fontSize: 32, mt: 3 }}>
                {ticket.codigo_acceso}
              </Typography>
              <Typography sx={{ color: MUTED, mt: 1 }}>
                {ticket.horario.evento.nombre} ·{" "}
                {formatFecha(soloFecha(ticket.horario.evento.fecha))} ·{" "}
                {hora12(ticket.horario.hora)}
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

          {/* ===== EN REVISIÓN ===== */}
          {ticket && vista === "revision" && (
            <Box sx={{ textAlign: "center", py: { xs: 6, md: 10 } }}>
              <Typography
                component="h1"
                sx={{
                  ...titulo,
                  fontSize: { xs: 36, md: 56 },
                  lineHeight: 1.1,
                }}
              >
                Estamos revisando tu pago
              </Typography>
              <Typography sx={{ color: TEXT_SOFT, mt: 2 }}>
                Esta página se actualiza sola cuando el pago sea confirmado.
              </Typography>
              <CircularProgress sx={{ color: RED, mt: 4 }} />
            </Box>
          )}

          {/* ===== TIEMPO AGOTADO / CANCELADO ===== */}
          {ticket && vista === "expirado" && (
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
                El pedido no se pagó a tiempo y los platos fueron liberados.
                Puedes intentarlo de nuevo.
              </Typography>
              <Button
                component={Link}
                href={`/pedido?servicio=${ticket.horario.id_evento}&horario=${ticket.horario.id_horario}`}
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
          {ticket && vista === "pendiente" && (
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

              {aviso && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 0 }}>
                  {aviso}
                </Alert>
              )}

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
                        {ticket.items.map((i) => (
                          <TableRow key={i.id_item}>
                            <TableCell>{i.producto.nombre}</TableCell>
                            <TableCell align="right">{i.cantidad}</TableCell>
                            <TableCell align="right">
                              {dinero(i.cantidad * Number(i.precio_unitario))}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow>
                          <TableCell />
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            TOTAL
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {dinero(Number(ticket.total))}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </Box>

                  {ticket.notas && (
                    <Typography sx={{ color: MUTED, fontSize: 14, mt: 2 }}>
                      Notas: {ticket.notas}
                    </Typography>
                  )}

                  <Typography
                    component="h2"
                    sx={{ ...titulo, fontSize: 26, mt: 5, mb: 2 }}
                  >
                    Sube tu comprobante de pago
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
                    Realiza la transferencia y sube una foto de tu comprobante.
                    <Box
                      component="dl"
                      sx={{
                        mt: 2,
                        mb: 0,
                        display: "grid",
                        gridTemplateColumns: "auto 1fr",
                        columnGap: 2,
                        rowGap: 0.75,
                        color: "#000",
                        fontSize: 15,
                        "& dt": { color: MUTED },
                        "& dd": { m: 0, fontWeight: 600 },
                      }}
                    >
                      <dt>Banco</dt>
                      <dd>{CUENTA.banco}</dd>
                      <dt>Cuenta</dt>
                      <dd style={{ letterSpacing: "0.04em" }}>{CUENTA.numero}</dd>
                      <dt>A nombre de</dt>
                      <dd>{CUENTA.titular}</dd>
                    </Box>
                  </Box>

                  {pagoRechazado && (
                    <Alert severity="warning" sx={{ mt: 2, borderRadius: 0 }}>
                      Tu comprobante anterior fue rechazado. Sube uno nuevo.
                    </Alert>
                  )}
                  {errorSubida && (
                    <Alert severity="error" sx={{ mt: 2, borderRadius: 0 }}>
                      {errorSubida}
                    </Alert>
                  )}

                  <Box
                    component="label"
                    sx={{
                      mt: 2,
                      display: "grid",
                      placeItems: "center",
                      minHeight: 160,
                      p: 2,
                      textAlign: "center",
                      cursor: "pointer",
                      border: `2px dashed ${archivo ? RED : LINE}`,
                      color: MUTED,
                      fontSize: 14,
                      "&:hover": { borderColor: SUN },
                    }}
                  >
                    <input
                      hidden
                      type="file"
                      accept="image/*"
                      onChange={elegirArchivo}
                    />
                    {procesando ? (
                      <Box
                        component="span"
                        role="status"
                        sx={{ display: "flex", alignItems: "center", gap: 1 }}
                      >
                        <CircularProgress size={18} sx={{ color: RED }} />
                        Preparando la foto…
                      </Box>
                    ) : preview ? (
                      <Box
                        component="img"
                        src={preview}
                        alt="Vista previa del comprobante"
                        sx={{ maxWidth: "100%", maxHeight: 280 }}
                      />
                    ) : (
                      "Toca para elegir o tomar una foto del comprobante"
                    )}
                  </Box>

                  <Button
                    fullWidth
                    variant="contained"
                    disabled={!archivo || subiendo || procesando}
                    onClick={enviarComprobante}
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
                    {subiendo ? "Enviando comprobante…" : "Enviar comprobante"}
                  </Button>

                  <Button
                    fullWidth
                    onClick={volver}
                    disabled={saliendo}
                    sx={{
                      mt: 1.5,
                      textTransform: "none",
                      color: TEXT_SOFT,
                      textDecoration: "underline",
                    }}
                  >
                    {saliendo ? "Liberando platos…" : "Volver y cambiar pedido"}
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
                    {LOCAL.nombre}
                  </Typography>
                  <Typography sx={{ color: TEXT_SOFT, mb: 2 }}>
                    {LOCAL.ciudad}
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
                    {[
                      ["Servicio", ticket.horario.evento.nombre],
                      [
                        "Fecha",
                        formatFecha(soloFecha(ticket.horario.evento.fecha)),
                      ],
                      ["Horario", hora12(ticket.horario.hora)],
                      ["Código", ticket.codigo_acceso],
                    ].map(([k, v]) => (
                      <Box
                        key={k}
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 2,
                        }}
                      >
                        <span style={{ color: MUTED }}>{k}</span>
                        <span>{v}</span>
                      </Box>
                    ))}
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

// useParams necesita un Suspense para que Next pueda pre-renderizar la ruta
export default function ConfirmacionPedidoPage() {
  return (
    <Suspense fallback={null}>
      <Pago />
    </Suspense>
  );
}
