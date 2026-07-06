-- CreateIndex
CREATE INDEX "clientes_activo_idx" ON "clientes"("activo");

-- CreateIndex
CREATE INDEX "contenido_marketing_estado_idx" ON "contenido_marketing"("estado");

-- CreateIndex
CREATE INDEX "contenido_marketing_ordenId_idx" ON "contenido_marketing"("ordenId");

-- CreateIndex
CREATE INDEX "cotizaciones_clienteId_idx" ON "cotizaciones"("clienteId");

-- CreateIndex
CREATE INDEX "cotizaciones_estado_idx" ON "cotizaciones"("estado");

-- CreateIndex
CREATE INDEX "cotizaciones_createdAt_idx" ON "cotizaciones"("createdAt");

-- CreateIndex
CREATE INDEX "ordenes_trabajo_clienteId_idx" ON "ordenes_trabajo"("clienteId");

-- CreateIndex
CREATE INDEX "ordenes_trabajo_tecnicoId_idx" ON "ordenes_trabajo"("tecnicoId");

-- CreateIndex
CREATE INDEX "ordenes_trabajo_estado_idx" ON "ordenes_trabajo"("estado");

-- CreateIndex
CREATE INDEX "ordenes_trabajo_createdAt_idx" ON "ordenes_trabajo"("createdAt");

