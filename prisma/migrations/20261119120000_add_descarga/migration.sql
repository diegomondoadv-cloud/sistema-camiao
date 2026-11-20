-- CreateEnum
CREATE TYPE "TipoDescarga" AS ENUM ('reembolsavel', 'custo_proprio');

-- CreateTable
CREATE TABLE "descargas" (
    "id" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,
    "tipo" "TipoDescarga" NOT NULL DEFAULT 'custo_proprio',
    "reembolsado" BOOLEAN NOT NULL DEFAULT false,
    "data_reembolso" TIMESTAMP(3),
    "cavalo_id" TEXT,
    "viagem_id" TEXT,
    "observacoes" TEXT,
    "filial_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "descargas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "descargas_data_idx" ON "descargas"("data");

-- CreateIndex
CREATE INDEX "descargas_tipo_idx" ON "descargas"("tipo");

-- CreateIndex
CREATE INDEX "descargas_reembolsado_idx" ON "descargas"("reembolsado");

-- CreateIndex
CREATE INDEX "descargas_cavalo_id_idx" ON "descargas"("cavalo_id");

-- CreateIndex
CREATE INDEX "descargas_viagem_id_idx" ON "descargas"("viagem_id");

-- AddForeignKey
ALTER TABLE "descargas" ADD CONSTRAINT "descargas_cavalo_id_fkey" FOREIGN KEY ("cavalo_id") REFERENCES "cavalos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descargas" ADD CONSTRAINT "descargas_viagem_id_fkey" FOREIGN KEY ("viagem_id") REFERENCES "viagens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descargas" ADD CONSTRAINT "descargas_filial_id_fkey" FOREIGN KEY ("filial_id") REFERENCES "filiais"("id") ON DELETE SET NULL ON UPDATE CASCADE;
