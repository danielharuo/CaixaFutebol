import { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ajusteSaldoInicialSchema = z.object({
  valor: z.number(),
  data: z.string().optional(), // ISO date string
  observacao: z.string().optional(),
});

export async function criarAjusteSaldoInicial(req: Request, res: Response) {
  try {
    const dados = ajusteSaldoInicialSchema.parse(req.body);
    
    // Buscar a primeira movimentação existente para usar data anterior
    const primeiraMovimentacao = await prisma.movimentacaoCaixa.findFirst({
      orderBy: { data: 'asc' },
    });
    
    let dataAjuste: Date;
    if (dados.data) {
      // Corrigir timezone: criar data local para evitar problema de "um dia antes"
      const [ano, mes, dia] = dados.data.split('-').map(Number);
      dataAjuste = new Date(ano, mes - 1, dia, 12, 0, 0, 0); // Meio-dia para evitar problemas de timezone
    } else if (primeiraMovimentacao) {
      // Se houver movimentações, usar 1 dia antes da primeira
      dataAjuste = new Date(primeiraMovimentacao.data);
      dataAjuste.setDate(dataAjuste.getDate() - 1);
      // Garantir que seja sempre anterior a qualquer movimentação
      dataAjuste.setHours(0, 0, 0, 0);
    } else {
      // Se não houver movimentações, usar data de 1 ano atrás para garantir que seja sempre "inicial"
      dataAjuste = new Date();
      dataAjuste.setFullYear(dataAjuste.getFullYear() - 1);
      dataAjuste.setMonth(0, 1); // 1º de janeiro do ano passado
      dataAjuste.setHours(0, 0, 0, 0);
    }
    
    // Criar movimentação de ajuste (entrada ou saída dependendo do valor)
    const tipo = dados.valor >= 0 ? 'entrada' : 'saida';
    const valor = Math.abs(dados.valor);
    
    const movimentacao = await prisma.movimentacaoCaixa.create({
      data: {
        tipo,
        valor,
        categoria: 'ajuste',
        descricao: dados.observacao || 'Ajuste de Saldo Inicial',
        data: dataAjuste,
      },
    });
    
    res.status(201).json(movimentacao);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Erro ao criar ajuste de saldo inicial:', error);
    res.status(500).json({ error: 'Erro ao criar ajuste de saldo inicial' });
  }
}

export async function obterUltimoMes(_req: Request, res: Response) {
  try {
    const ultima = await prisma.movimentacaoCaixa.findFirst({
      orderBy: { data: 'desc' },
      select: { data: true },
    });
    const base = ultima?.data ?? new Date();
    const mes = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`;
    res.json({ mes });
  } catch (error) {
    console.error('Erro ao obter último mês:', error);
    res.status(500).json({ error: 'Erro ao obter último mês' });
  }
}

export async function obterResumoMensal(req: Request, res: Response) {
  try {
    const { mes } = req.query;
    
    if (!mes || typeof mes !== 'string' || !/^\d{4}-\d{2}$/.test(mes)) {
      return res.status(400).json({ error: 'Parâmetro mes é obrigatório (formato: YYYY-MM)' });
    }
    
    const [ano, mesNum] = mes.split('-');
    const dataInicio = new Date(parseInt(ano), parseInt(mesNum) - 1, 1);
    const dataFim = new Date(parseInt(ano), parseInt(mesNum), 0, 23, 59, 59, 999);
    
    // Buscar todas as movimentações antes do mês para calcular saldo inicial
    const movimentacoesAnteriores = await prisma.movimentacaoCaixa.findMany({
      where: {
        data: {
          lt: dataInicio,
        },
      },
    });
    
    // Calcular saldo inicial
    const saldoInicial = movimentacoesAnteriores.reduce((acc, mov) => {
      return acc + (mov.tipo === 'entrada' ? mov.valor : -mov.valor);
    }, 0);
    
    // Buscar movimentações do mês
    const movimentacoes = await prisma.movimentacaoCaixa.findMany({
      where: {
        data: {
          gte: dataInicio,
          lte: dataFim,
        },
      },
      include: {
        pagamento: {
          include: {
            atleta: true,
          },
        },
        saida: true,
      },
      orderBy: { data: 'asc' },
    });
    
    // Calcular totais do mês
    const entradas = movimentacoes
      .filter((m) => m.tipo === 'entrada')
      .reduce((acc, m) => acc + m.valor, 0);
    
    const saidas = movimentacoes
      .filter((m) => m.tipo === 'saida')
      .reduce((acc, m) => acc + m.valor, 0);
    
    const saldoFinal = saldoInicial + entradas - saidas;
    
    // Agrupar por categoria
    const entradasPorCategoria = movimentacoes
      .filter((m) => m.tipo === 'entrada')
      .reduce((acc: Record<string, number>, m) => {
        acc[m.categoria] = (acc[m.categoria] || 0) + m.valor;
        return acc;
      }, {});
    
    const saidasPorCategoria = movimentacoes
      .filter((m) => m.tipo === 'saida')
      .reduce((acc: Record<string, number>, m) => {
        acc[m.categoria] = (acc[m.categoria] || 0) + m.valor;
        return acc;
      }, {});
    
    res.json({
      mes,
      saldoInicial,
      entradas,
      saidas,
      saldoFinal,
      entradasPorCategoria,
      saidasPorCategoria,
      movimentacoes,
    });
  } catch (error) {
    console.error('Erro ao obter resumo mensal:', error);
    res.status(500).json({ error: 'Erro ao obter resumo mensal' });
  }
}

function caminhoSqlite(): string {
  const raw = (process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '');
  if (path.isAbsolute(raw)) return raw;
  const prismaDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../prisma');
  return path.resolve(prismaDir, raw);
}

export async function exportarSqlite(_req: Request, res: Response) {
  try {
    const dbPath = caminhoSqlite();
    if (!fs.existsSync(dbPath)) {
      return res.status(404).json({ error: 'Arquivo SQLite não encontrado' });
    }
    const nome = `caixa-futebol-${new Date().toISOString().slice(0, 10)}.db`;
    res.setHeader('Content-Type', 'application/vnd.sqlite3');
    res.setHeader('Content-Disposition', `attachment; filename="${nome}"`);
    res.sendFile(path.resolve(dbPath));
  } catch (error) {
    console.error('Erro ao exportar SQLite:', error);
    res.status(500).json({ error: 'Erro ao exportar banco SQLite' });
  }
}
