-- CreateTable
CREATE TABLE "atletas" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "mensalidade" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "pagamentos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "atletaId" INTEGER,
    "tipo" TEXT NOT NULL,
    "valor" REAL NOT NULL,
    "mesReferencia" TEXT NOT NULL,
    "observacao" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pagamentos_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "atletas" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "saidas" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "descricao" TEXT NOT NULL,
    "valor" REAL NOT NULL,
    "categoria" TEXT NOT NULL DEFAULT 'outros',
    "observacao" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "movimentacoes_caixa" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tipo" TEXT NOT NULL,
    "valor" REAL NOT NULL,
    "categoria" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "data" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pagamentoId" INTEGER,
    "saidaId" INTEGER,
    CONSTRAINT "movimentacoes_caixa_pagamentoId_fkey" FOREIGN KEY ("pagamentoId") REFERENCES "pagamentos" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "movimentacoes_caixa_saidaId_fkey" FOREIGN KEY ("saidaId") REFERENCES "saidas" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "movimentacoes_caixa_pagamentoId_key" ON "movimentacoes_caixa"("pagamentoId");

-- CreateIndex
CREATE UNIQUE INDEX "movimentacoes_caixa_saidaId_key" ON "movimentacoes_caixa"("saidaId");

-- CreateIndex
CREATE INDEX "movimentacoes_caixa_data_idx" ON "movimentacoes_caixa"("data");

-- CreateIndex
CREATE INDEX "movimentacoes_caixa_tipo_idx" ON "movimentacoes_caixa"("tipo");

-- CreateIndex
CREATE INDEX "movimentacoes_caixa_categoria_idx" ON "movimentacoes_caixa"("categoria");
