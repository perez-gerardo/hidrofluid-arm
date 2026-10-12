-- Índices para las búsquedas más frecuentes: contacto por WhatsApp/teléfono (webhook de mensajes y leads),
-- altas por fecha (dashboard), actividades por cliente y métricas por día.
CREATE INDEX "clientes_whatsapp_idx" ON "clientes"("whatsapp");
CREATE INDEX "clientes_telefono_idx" ON "clientes"("telefono");
CREATE INDEX "clientes_createdAt_idx" ON "clientes"("createdAt");
CREATE INDEX "actividades_clienteId_idx" ON "actividades"("clienteId");
CREATE INDEX "metricas_diarias_fecha_idx" ON "metricas_diarias"("fecha");
