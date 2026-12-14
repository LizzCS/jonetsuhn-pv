-- Entrar con el correo y un código: reemplaza al registro con contraseña
-- (los registros pendientes eran temporales: vencían a los 15 minutos)
DROP TABLE "verificacion_correo";

-- CreateTable
CREATE TABLE "codigo_entrada" (
    "email" TEXT NOT NULL,
    "codigo_hash" TEXT NOT NULL,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "expira_en" TIMESTAMP(3) NOT NULL,
    "enviado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codigo_entrada_pkey" PRIMARY KEY ("email")
);
