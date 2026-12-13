-- Pantalla En vivo: hora de llegada del cliente y platos ya servidos
ALTER TABLE "ticket" ADD COLUMN "llego_en" TIMESTAMP(3);
ALTER TABLE "ticket_item" ADD COLUMN "servidos" INTEGER NOT NULL DEFAULT 0;
