import { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { z } from 'zod';

const atualizarMovimentacaoSchema = z.object({
  valor: z.number().positive('Valor deve ser positivo').optional(),
  descricao: z.string().min(1, 'Descrição é obrigatória').optional(),
  categoria: z.string().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato deve ser YYYY-MM-DD').optional(),
});

export async function atualizarMovimentacao(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const dados = atualizarMovimentacaoSchema.parse(req.body);
    
    // Verificar se a movimentação existe e buscar relacionamentos
    const movimentacao = await prisma.movimentacaoCaixa.findUnique({
      where: { id: parseInt(id) },
      include: {
        pagamento: {
          include: {
            atleta: true,
          },
        },
        saida: true,
      },
    });
    
    if (!movimentacao) {
      return res.status(404).json({ error: 'Movimentação não encontrada' });
    }
    
    // Preparar dados para atualização
    const dadosAtualizacao: any = {};
    
    if (dados.valor !== undefined) {
      dadosAtualizacao.valor = dados.valor;
    }
    
    if (dados.descricao !== undefined) {
      dadosAtualizacao.descricao = dados.descricao;
    }
    
    if (dados.categoria !== undefined) {
      dadosAtualizacao.categoria = dados.categoria;
    }
    
    if (dados.data !== undefined) {
      // Corrigir timezone: criar data local para evitar problema de "um dia antes"
      const [ano, mes, dia] = dados.data.split('-').map(Number);
      dadosAtualizacao.data = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
    }
    
    // Atualizar movimentação e registros relacionados em transação
    const resultado = await prisma.$transaction(async (tx) => {
      // Atualizar movimentação
      const movimentacaoAtualizada = await tx.movimentacaoCaixa.update({
        where: { id: parseInt(id) },
        data: dadosAtualizacao,
        include: {
          pagamento: {
            include: {
              atleta: true,
            },
          },
          saida: true,
        },
      });
      
      // Se a movimentação está vinculada a um pagamento, atualizar também
      if (movimentacao.pagamentoId && (dados.valor !== undefined || dados.descricao !== undefined)) {
        const dadosPagamento: any = {};
        if (dados.valor !== undefined) {
          dadosPagamento.valor = dados.valor;
        }
        await tx.pagamento.update({
          where: { id: movimentacao.pagamentoId },
          data: dadosPagamento,
        });
      }
      
      // Se a movimentação está vinculada a uma saída, atualizar também
      if (movimentacao.saidaId) {
        const dadosSaida: any = {};
        if (dados.valor !== undefined) {
          dadosSaida.valor = dados.valor;
        }
        if (dados.descricao !== undefined) {
          dadosSaida.descricao = dados.descricao;
        }
        if (dados.categoria !== undefined) {
          dadosSaida.categoria = dados.categoria;
        }
        await tx.saida.update({
          where: { id: movimentacao.saidaId },
          data: dadosSaida,
        });
      }
      
      return movimentacaoAtualizada;
    });
    
    // Buscar movimentação atualizada com todos os relacionamentos
    const movimentacaoCompleta = await prisma.movimentacaoCaixa.findUnique({
      where: { id: parseInt(id) },
      include: {
        pagamento: {
          include: {
            atleta: true,
          },
        },
        saida: true,
      },
    });
    
    res.json(movimentacaoCompleta);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Erro ao atualizar movimentação:', error);
    res.status(500).json({ error: 'Erro ao atualizar movimentação' });
  }
}

export async function listarMovimentacoesPorMes(req: Request, res: Response) {
  try {
    const { mes } = req.query;
    
    if (!mes || typeof mes !== 'string' || !/^\d{4}-\d{2}$/.test(mes)) {
      return res.status(400).json({ error: 'Parâmetro mes é obrigatório (formato: YYYY-MM)' });
    }
    
    const [ano, mesNum] = mes.split('-');
    const dataInicio = new Date(parseInt(ano), parseInt(mesNum) - 1, 1);
    const dataFim = new Date(parseInt(ano), parseInt(mesNum), 0, 23, 59, 59, 999);
    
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
    
    // Agrupar por dia para o calendário
    // Usar data local para evitar problemas de timezone
    const movimentacoesPorDia = movimentacoes.reduce((acc: Record<string, any[]>, mov) => {
      const dataLocal = new Date(mov.data);
      const ano = dataLocal.getFullYear();
      const mes = String(dataLocal.getMonth() + 1).padStart(2, '0');
      const dia = String(dataLocal.getDate()).padStart(2, '0');
      const diaStr = `${ano}-${mes}-${dia}`;
      
      if (!acc[diaStr]) {
        acc[diaStr] = [];
      }
      acc[diaStr].push(mov);
      return acc;
    }, {});
    
    res.json({
      mes,
      movimentacoes,
      movimentacoesPorDia,
    });
  } catch (error) {
    console.error('Erro ao listar movimentações:', error);
    res.status(500).json({ error: 'Erro ao listar movimentações' });
  }
}
