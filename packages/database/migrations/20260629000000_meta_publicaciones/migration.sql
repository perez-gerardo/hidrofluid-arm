-- CreateTable
CREATE TABLE "publicaciones_red_social" (
    "id" TEXT NOT NULL,
    "contenidoId" TEXT NOT NULL,
    "plataforma" "Plataforma" NOT NULL,
    "estado" "EstadoAgente" NOT NULL DEFAULT 'NO_CONFIGURADO',
    "postId" TEXT,
    "postUrl" TEXT,
    "ultimoError" TEXT,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "publicadoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publicaciones_red_social_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracion_meta" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "appId" TEXT,
    "appSecretCifrado" TEXT,
    "pageAccessTokenCifrado" TEXT,
    "pageId" TEXT,
    "igBusinessAccountId" TEXT,
    "pageNombreCache" TEXT,
    "igUsernameCache" TEXT,
    "estado" "EstadoAgente" NOT NULL DEFAULT 'NO_CONFIGURADO',
    "ultimoError" TEXT,
    "ultimaPruebaAt" TIMESTAMP(3),
    "tokenExpiraAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_meta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "publicaciones_red_social_contenidoId_plataforma_key" ON "publicaciones_red_social"("contenidoId", "plataforma");

-- AddForeignKey
ALTER TABLE "publicaciones_red_social" ADD CONSTRAINT "publicaciones_red_social_contenidoId_fkey" FOREIGN KEY ("contenidoId") REFERENCES "contenido_marketing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
