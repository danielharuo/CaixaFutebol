import { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { z } from 'zod';

const criarSaidaSchema = z.object({
  descricao: z.string().min(1, 'Descrição é obrigatória'),
  valor: z.number().positive('Valor deve ser positivo'),
  categoria: z.string().default('outros'),
  observacao: z.string().optional(),
  data: z.string().optional(), // ISO date string
});

export async function criarSaida(req: Request, res: Response) {
  try {
    const dados = criarSaidaSchema.parse(req.body);
    
    // Criar saída e movimentação em transação
    const resultado = await prisma.$transaction(async (tx) => {
      const saida = await tx.saida.create({
        data: {
          descricao: dados.descricao,
          valor: dados.valor,
          categoria: dados.categoria,
          observacao: dados.observacao,
        },
      });
      
      // Usar data fornecida ou data atual
      // Corrigir timezone: criar data local para evitar problema de "um dia antes"
      let dataMovimentacao: Date;
      if (dados.data) {
        const [ano, mes, dia] = dados.data.split('-').map(Number);
        dataMovimentacao = new Date(ano, mes - 1, dia, 12, 0, 0, 0); // Meio-dia para evitar problemas de timezone
      } else {
        dataMovimentacao = new Date();
      }

      // Criar movimentação de saída automaticamente
      const movimentacao = await tx.movimentacaoCaixa.create({
        data: {
          tipo: 'saida',
          valor: dados.valor,
          categoria: dados.categoria,
          descricao: dados.descricao,
          data: dataMovimentacao,
          saidaId: saida.id,
        },
      });
      
      return { saida, movimentacao };
    });
    
    res.status(201).json(resultado.saida);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Erro ao criar saída' });
  }
}

export async function listarSaidas(req: Request, res: Response) {
  try {
    const { mes, categoria } = req.query;
    
    const where: any = {};
    if (categoria) where.categoria = categoria;
    if (mes) {
      const [ano, mesNum] = (mes as string).split('-');
      where.createdAt = {
        gte: new Date(parseInt(ano), parseInt(mesNum) - 1, 1),
        lt: new Date(parseInt(ano), parseInt(mesNum), 1),
      };
    }
    
    const saidas = await prisma.saida.findMany({
      where,
      include: {
        movimentacao: {
          select: {
            id: true,
            data: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    
    // Ordenar por data da movimentação se existir, senão por data de criação
    saidas.sort((a, b) => {
      const dataA = a.movimentacao?.data || a.createdAt;
      const dataB = b.movimentacao?.data || b.createdAt;
      return new Date(dataB).getTime() - new Date(dataA).getTime();
    });
    
    res.json(saidas);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar saídas' });
  }
}

export async function obterSaida(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const saida = await prisma.saida.findUnique({
      where: { id: parseInt(id) },
      include: {
        movimentacao: true,
      },
    });
    
    if (!saida) {
      return res.status(404).json({ error: 'Saída não encontrada' });
    }
    
    res.json(saida);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter saída' });
  }
}

export async function atualizarSaida(req: Request, res: Response) {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    const dados = criarSaidaSchema.parse(req.body);

    const saidaExistente = await prisma.saida.findUnique({
      where: { id },
      include: { movimentacao: true },
    });

    if (!saidaExistente) {
      return res.status(404).json({ error: 'Saída não encontrada' });
    }

    const saida = await prisma.$transaction(async (tx) => {
      const atualizada = await tx.saida.update({
        where: { id },
        data: {
          descricao: dados.descricao,
          valor: dados.valor,
          categoria: dados.categoria,
          observacao: dados.observacao || null,
        },
      });

      let dataMovimentacao: Date;
      if (dados.data) {
        const [ano, mes, dia] = dados.data.split('-').map(Number);
        dataMovimentacao = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
      } else if (saidaExistente.movimentacao) {
        dataMovimentacao = saidaExistente.movimentacao.data;
      } else {
        dataMovimentacao = new Date();
      }

      const dadosMovimentacao = {
        tipo: 'saida' as const,
        valor: dados.valor,
        categoria: dados.categoria,
        descricao: dados.descricao,
        data: dataMovimentacao,
        saidaId: id,
      };

      if (saidaExistente.movimentacao) {
        await tx.movimentacaoCaixa.update({
          where: { id: saidaExistente.movimentacao.id },
          data: dadosMovimentacao,
        });
      } else {
        await tx.movimentacaoCaixa.create({
          data: dadosMovimentacao,
        });
      }

      return atualizada;
    });

    res.json(saida);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Erro ao atualizar saída:', error);
    res.status(500).json({ error: 'Erro ao atualizar saída' });
  }
}
