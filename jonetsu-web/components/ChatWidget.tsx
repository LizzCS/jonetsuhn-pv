"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Fab,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { api, ApiError } from "@/lib/api";

// components/ChatWidget.tsx
// Se monta una sola vez en app/layout.tsx:  <ChatWidget />

const RED = "#D42A1B";
const LINE = "#E2E2E2";
const SOFT = "#F6F6F6";
const MAX_HISTORIAL = 10;

type Mensaje = { role: "user" | "assistant"; content: string };

const SUGERENCIAS = [
  "¿Qué platos hay en el menú?",
  "¿Cómo hago una reserva?",
  "¿Cómo pago mi pedido?",
  "¿Dónde están ubicados?",
];

// En el panel de administración no se muestra: tapaba los botones de
// la pantalla En vivo en la tablet
export default function ChatWidget() {
  const enPanel = usePathname().startsWith("/admin");
  return enPanel ? null : <Chat />;
}

function Chat() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const finRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes, cargando, abierto]);

  const enviar = async (contenido: string) => {
    const limpio = contenido.trim();
    if (!limpio || cargando) return;

    const nuevo: Mensaje[] = [
      ...mensajes,
      { role: "user", content: limpio.slice(0, 500) },
    ];
    setMensajes(nuevo);
    setTexto("");
    setCargando(true);

    try {
      const r = await api<{ respuesta: string }>("/chat", {
        method: "POST",
        body: JSON.stringify({ mensajes: nuevo.slice(-MAX_HISTORIAL) }),
      });
      setMensajes([...nuevo, { role: "assistant", content: r.respuesta }]);
    } catch (e) {
      // 429: se pasó del límite de mensajes por minuto del API
      const limite = e instanceof ApiError && e.status === 429;
      setMensajes([
        ...nuevo,
        {
          role: "assistant",
          content: limite
            ? "Enviaste muchos mensajes seguidos. Espera un minuto y vuelve a preguntarme."
            : "Ahora mismo no puedo responder. Intenta de nuevo en un momento.",
        },
      ]);
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      {abierto && (
        <Paper
          elevation={6}
          role="dialog"
          aria-label="Asistente de Jonetsu"
          sx={{
            position: "fixed",
            right: { xs: 12, sm: 24 },
            bottom: 96,
            width: { xs: "calc(100vw - 24px)", sm: 380 },
            height: { xs: "70vh", sm: 520 },
            display: "flex",
            flexDirection: "column",
            borderRadius: 2,
            overflow: "hidden",
            zIndex: 1300,
            color: "#000",
          }}
        >
          <Box
            sx={{
              bgcolor: RED,
              color: "#fff",
              px: 2,
              py: 1.5,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Typography sx={{ fontWeight: 600 }}>Asistente Jonetsu</Typography>
            <Button
              onClick={() => setAbierto(false)}
              aria-label="Cerrar chat"
              sx={{ color: "#fff", minWidth: 0 }}
            >
              ✕
            </Button>
          </Box>

          <Box
            sx={{
              flex: 1,
              overflowY: "auto",
              p: 2,
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
              bgcolor: "#fff",
            }}
          >
            <Bubble role="assistant">
              ¡Hola! Soy el asistente de Jonetsu. Pregúntame por el menú, las
              reservas o los pagos.
            </Bubble>

            {mensajes.length === 0 && (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                {SUGERENCIAS.map((s) => (
                  <Chip
                    key={s}
                    label={s}
                    onClick={() => enviar(s)}
                    variant="outlined"
                    sx={{ borderColor: RED, color: RED }}
                  />
                ))}
              </Box>
            )}

            {mensajes.map((m, i) => (
              <Bubble key={i} role={m.role}>
                {m.content}
              </Bubble>
            ))}

            {cargando && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CircularProgress size={16} sx={{ color: RED }} />
                <Typography sx={{ fontSize: 13, color: "#6B6B6B" }}>
                  Escribiendo…
                </Typography>
              </Box>
            )}
            <div ref={finRef} />
          </Box>

          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              enviar(texto);
            }}
            sx={{
              display: "flex",
              gap: 1,
              p: 1.5,
              borderTop: `1px solid ${LINE}`,
              bgcolor: "#fff",
            }}
          >
            <TextField
              fullWidth
              size="small"
              placeholder="Escribe tu pregunta…"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!texto.trim() || cargando}
              sx={{
                bgcolor: RED,
                textTransform: "none",
                "&:hover": { bgcolor: "#B8200F" },
              }}
            >
              Enviar
            </Button>
          </Box>
        </Paper>
      )}

      <Fab
        aria-label={abierto ? "Cerrar chat" : "Abrir chat"}
        onClick={() => setAbierto((a) => !a)}
        sx={{
          position: "fixed",
          right: { xs: 12, sm: 24 },
          bottom: 24,
          bgcolor: RED,
          color: "#fff",
          zIndex: 1300,
          "&:hover": { bgcolor: "#B8200F" },
        }}
      >
        {abierto ? (
          "✕"
        ) : (
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          </svg>
        )}
      </Fab>
    </>
  );
}

function Bubble({
  role,
  children,
}: {
  role: "user" | "assistant";
  children: React.ReactNode;
}) {
  const esUsuario = role === "user";
  return (
    <Box
      sx={{
        alignSelf: esUsuario ? "flex-end" : "flex-start",
        maxWidth: "85%",
        px: 1.5,
        py: 1,
        borderRadius: 2,
        fontSize: 14,
        lineHeight: 1.45,
        whiteSpace: "pre-wrap",
        bgcolor: esUsuario ? RED : SOFT,
        color: esUsuario ? "#fff" : "#000",
      }}
    >
      {children}
    </Box>
  );
}
