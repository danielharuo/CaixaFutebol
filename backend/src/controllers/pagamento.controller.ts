import { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { z } from 'zod';

const criarPagamentoSchema = z.object({
  atletaId: z.number().int().positive().nullable(),
  tipo: z.enum(['mensalidade', 'avulso', 'churrasco', 'outros']),
  valor: z.number().positive('Valor deve ser positivo'),
  mesReferencia: z.string().regex(/^\d{4}-\d{2}$/, 'Formato deve ser YYYY-MM'),
  nomePessoa: z.string().optional(), // Nome da pessoa para churrasco quando não é atleta
  observacao: z.string().optional(),
  data: z.string().optional(), // ISO date string
});

export async function criarPagamento(req: Request, res: Response) {
  try {
    const dados = criarPagamentoSchema.parse(req.body);
    
    let nomeAtleta: string | null = null;
    
    // Se for mensalidade, verificar se o atleta existe e está ativo
    if (dados.tipo === 'mensalidade') {
      if (!dados.atletaId) {
        return res.status(400).json({ error: 'Atleta é obrigatório para mensalidade' });
      }
      
      const atleta = await prisma.atleta.findUnique({
        where: { id: dados.atletaId },
      });
      
      if (!atleta) {
        return res.status(404).json({ error: 'Atleta não encontrado' });
      }
      
      if (!atleta.ativo) {
        return res.status(400).json({ error: 'Atleta está inativo' });
      }
      
      nomeAtleta = atleta.nome;
    } else if (dados.tipo === 'outros' && dados.atletaId) {
      const atleta = await prisma.atleta.findUnique({
        where: { id: dados.atletaId },
      });
      if (atleta) nomeAtleta = atleta.nome;
    }
    
    // Criar pagamento e movimentação em transação
    const resultado = await prisma.$transaction(async (tx) => {
      // Criar pagamento
      const pagamento = await tx.pagamento.create({
        data: {
          atletaId: dados.atletaId,
          tipo: dados.tipo,
          valor: dados.valor,
          mesReferencia: dados.mesReferencia,
          nomePessoa: dados.nomePessoa || null,
          observacao: dados.observacao,
        },
      });
      
      // Criar movimentação de entrada automaticamente
      let descricao = '';
      if (dados.tipo === 'mensalidade') {
        descricao = nomeAtleta 
          ? `Mensalidade - ${nomeAtleta} - ${dados.mesReferencia}`
          : `Mensalidade - ${dados.mesReferencia}`;
      } else if (dados.tipo === 'churrasco') {
        // Para churrasco, incluir nome do atleta ou pessoa avulsa
        if (nomeAtleta) {
          descricao = `Arrecadação de Churrasco - ${nomeAtleta}`;
        } else if (dados.nomePessoa) {
          descricao = `Arrecadação de Churrasco - ${dados.nomePessoa}`;
        } else {
          descricao = 'Arrecadação de Churrasco';
        }
      } else if (dados.tipo === 'outros') {
        if (nomeAtleta) {
          descricao = dados.observacao?.trim() ? `Outros - ${nomeAtleta} - ${dados.observacao.trim()}` : `Outros - ${nomeAtleta}`;
        } else {
          descricao = dados.observacao?.trim() ? `Outros - ${dados.observacao.trim()}` : 'Outros';
        }
      } else {
        descricao = 'Pagamento Avulso';
      }

      // Usar data fornecida ou data atual
      // Corrigir timezone: criar data local para evitar problema de "um dia antes"
      let dataMovimentacao: Date;
      if (dados.data) {
        const [ano, mes, dia] = dados.data.split('-').map(Number);
        dataMovimentacao = new Date(ano, mes - 1, dia, 12, 0, 0, 0); // Meio-dia para evitar problemas de timezone
      } else {
        dataMovimentacao = new Date();
      }

      const movimentacao = await tx.movimentacaoCaixa.create({
        data: {
          tipo: 'entrada',
          valor: dados.valor,
          categoria: dados.tipo,
          descricao,
          data: dataMovimentacao,
          pagamentoId: pagamento.id,
        },
      });
      
      return { pagamento, movimentacao };
    });
    
    res.status(201).json(resultado.pagamento);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Erro ao criar pagamento:', error);
    res.status(500).json({ error: 'Erro ao criar pagamento' });
  }
}

export async function listarPagamentos(req: Request, res: Response) {
  try {
    const { mes, tipo, atletaId } = req.query;
    
    const where: any = {};
    if (mes) where.mesReferencia = mes;
    if (tipo) where.tipo = tipo;
    if (atletaId) where.atletaId = parseInt(atletaId as string);
    
    const pagamentos = await prisma.pagamento.findMany({
      where,
      include: {
        atleta: true,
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
    pagamentos.sort((a, b) => {
      const dataA = a.movimentacao?.data || a.createdAt;
      const dataB = b.movimentacao?.data || b.createdAt;
      return new Date(dataB).getTime() - new Date(dataA).getTime();
    });
    
    res.json(pagamentos);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar pagamentos' });
  }
}

export async function obterPagamento(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const pagamento = await prisma.pagamento.findUnique({
      where: { id: parseInt(id) },
      include: {
        atleta: true,
        movimentacao: true,
      },
    });
    
    if (!pagamento) {
      return res.status(404).json({ error: 'Pagamento não encontrado' });
    }
    
    res.json(pagamento);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter pagamento' });
  }
}

const atualizarPagamentoSchema = z.object({
  atletaId: z.number().int().positive().nullable(),
  tipo: z.enum(['mensalidade', 'avulso', 'churrasco', 'outros']),
  valor: z.number().positive('Valor deve ser positivo'),
  mesReferencia: z.string().regex(/^\d{4}-\d{2}$/, 'Formato deve ser YYYY-MM'),
  nomePessoa: z.string().optional(),
  observacao: z.string().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato da data deve ser YYYY-MM-DD').optional(),
});

export async function atualizarPagamento(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const dados = atualizarPagamentoSchema.parse(req.body);
    
    // Verificar se o pagamento existe
    const pagamentoExistente = await prisma.pagamento.findUnique({
      where: { id: parseInt(id) },
      include: {
        atleta: true,
        movimentacao: true,
      },
    });
    
    if (!pagamentoExistente) {
      return res.status(404).json({ error: 'Pagamento não encontrado' });
    }
    
    let nomeAtleta: string | null = null;
    
    // Se for mensalidade, verificar se o atleta existe e está ativo
    if (dados.tipo === 'mensalidade') {
      if (!dados.atletaId) {
        return res.status(400).json({ error: 'Atleta é obrigatório para mensalidade' });
      }
      
      const atleta = await prisma.atleta.findUnique({
        where: { id: dados.atletaId },
      });
      
      if (!atleta) {
        return res.status(404).json({ error: 'Atleta não encontrado' });
      }
      
      if (!atleta.ativo) {
        return res.status(400).json({ error: 'Atleta está inativo' });
      }
      
      nomeAtleta = atleta.nome;
    } else if (dados.tipo === 'churrasco' && dados.atletaId) {
      const atleta = await prisma.atleta.findUnique({
        where: { id: dados.atletaId },
      });
      if (atleta) nomeAtleta = atleta.nome;
    } else if (dados.tipo === 'outros' && dados.atletaId) {
      const atleta = await prisma.atleta.findUnique({
        where: { id: dados.atletaId },
      });
      if (atleta) nomeAtleta = atleta.nome;
    }
    
    // Atualizar pagamento e movimentação em transação
    const resultado = await prisma.$transaction(async (tx) => {
      // Atualizar pagamento
      const pagamento = await tx.pagamento.update({
        where: { id: parseInt(id) },
        data: {
          atletaId: dados.atletaId,
          tipo: dados.tipo,
          valor: dados.valor,
          mesReferencia: dados.mesReferencia,
          nomePessoa: dados.nomePessoa || null,
          observacao: dados.observacao,
        },
      });
      
      // Atualizar ou criar movimentação
      let descricao = '';
      if (dados.tipo === 'mensalidade') {
        descricao = nomeAtleta 
          ? `Mensalidade - ${nomeAtleta} - ${dados.mesReferencia}`
          : `Mensalidade - ${dados.mesReferencia}`;
      } else if (dados.tipo === 'churrasco') {
        if (nomeAtleta) {
          descricao = `Arrecadação de Churrasco - ${nomeAtleta}`;
        } else if (dados.nomePessoa) {
          descricao = `Arrecadação de Churrasco - ${dados.nomePessoa}`;
        } else {
          descricao = 'Arrecadação de Churrasco';
        }
      } else if (dados.tipo === 'outros') {
        if (nomeAtleta) {
          descricao = dados.observacao?.trim() ? `Outros - ${nomeAtleta} - ${dados.observacao.trim()}` : `Outros - ${nomeAtleta}`;
        } else {
          descricao = dados.observacao?.trim() ? `Outros - ${dados.observacao.trim()}` : 'Outros';
        }
      } else {
        descricao = 'Pagamento Avulso';
      }
      
      // Usar data fornecida ou manter a data atual da movimentação
      let dataMovimentacao: Date;
      if (dados.data) {
        const [ano, mes, dia] = dados.data.split('-').map(Number);
        dataMovimentacao = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
      } else if (pagamentoExistente.movimentacao) {
        dataMovimentacao = pagamentoExistente.movimentacao.data;
      } else {
        dataMovimentacao = new Date();
      }
      
      // Se já existe movimentação, atualizar. Senão, criar nova
      if (pagamentoExistente.movimentacao) {
        await tx.movimentacaoCaixa.update({
          where: { id: pagamentoExistente.movimentacao.id },
          data: {
            valor: dados.valor,
            categoria: dados.tipo,
            descricao,
            data: dataMovimentacao,
          },
        });
      } else {
        await tx.movimentacaoCaixa.create({
          data: {
            tipo: 'entrada',
            valor: dados.valor,
            categoria: dados.tipo,
            descricao,
            data: dataMovimentacao,
            pagamentoId: pagamento.id,
          },
        });
      }
      
      return pagamento;
    });
    
    // Buscar pagamento atualizado com relacionamentos
    const pagamentoAtualizado = await prisma.pagamento.findUnique({
      where: { id: parseInt(id) },
      include: {
        atleta: true,
        movimentacao: true,
      },
    });
    
    res.json(pagamentoAtualizado);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Erro ao atualizar pagamento:', error);
    res.status(500).json({ error: 'Erro ao atualizar pagamento' });
  }
}
