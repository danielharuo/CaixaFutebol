import { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { z } from 'zod';

const criarAtletaSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório'),
  mensalidade: z.number().min(0, 'Mensalidade deve ser positiva').default(0),
  ativo: z.boolean().default(true),
});

const atualizarAtletaSchema = z.object({
  nome: z.string().min(1).optional(),
  mensalidade: z.number().min(0).optional(),
  ativo: z.boolean().optional(),
});

export async function criarAtleta(req: Request, res: Response) {
  try {
    const dados = criarAtletaSchema.parse(req.body);
    const atleta = await prisma.atleta.create({ data: dados });
    res.status(201).json(atleta);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Erro ao criar atleta' });
  }
}

export async function listarAtletas(req: Request, res: Response) {
  try {
    const { ativo } = req.query;
    const where = ativo !== undefined ? { ativo: ativo === 'true' } : {};
    
    const atletas = await prisma.atleta.findMany({
      where,
      orderBy: { nome: 'asc' },
      include: {
        pagamentos: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });
    
    res.json(atletas);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar atletas' });
  }
}

export async function obterAtleta(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const atleta = await prisma.atleta.findUnique({
      where: { id: parseInt(id) },
      include: {
        pagamentos: {
          orderBy: { createdAt: 'desc' },
          include: {
            movimentacao: true,
          },
        },
      },
    });
    
    if (!atleta) {
      return res.status(404).json({ error: 'Atleta não encontrado' });
    }
    
    res.json(atleta);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter atleta' });
  }
}

export async function atualizarAtleta(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const dados = atualizarAtletaSchema.parse(req.body);
    
    const atleta = await prisma.atleta.update({
      where: { id: parseInt(id) },
      data: dados,
    });
    
    res.json(atleta);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Erro ao atualizar atleta' });
  }
}

export async function desativarAtleta(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const atleta = await prisma.atleta.update({
      where: { id: parseInt(id) },
      data: { ativo: false },
    });
    res.json(atleta);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao desativar atleta' });
  }
}

export async function ativarAtleta(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const atleta = await prisma.atleta.update({
      where: { id: parseInt(id) },
      data: { ativo: true },
    });
    res.json(atleta);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao ativar atleta' });
  }
}

export async function listarInadimplentes(req: Request, res: Response) {
  try {
    const { mes } = req.query;
    
    // Se não especificar mês, usar o mês atual
    const mesReferencia = mes && typeof mes === 'string' && /^\d{4}-\d{2}$/.test(mes)
      ? mes
      : new Date().toISOString().slice(0, 7); // YYYY-MM
    
    // Buscar todos os atletas ativos
    const atletasAtivos = await prisma.atleta.findMany({
      where: { ativo: true },
      include: {
        pagamentos: {
          where: {
            mesReferencia: mesReferencia,
            tipo: 'mensalidade',
          },
        },
      },
      orderBy: { nome: 'asc' },
    });
    
    // Filtrar apenas os que não têm pagamento de mensalidade no mês
    const inadimplentes = atletasAtivos
      .filter((atleta) => {
        // Se a mensalidade for 0, não considerar inadimplente
        if (atleta.mensalidade === 0) return false;
        return atleta.pagamentos.length === 0;
      })
      .map((atleta) => ({
        id: atleta.id,
        nome: atleta.nome,
        mensalidade: atleta.mensalidade,
        totalDevido: atleta.mensalidade, // Valor devido no mês
      }));
    
    // Calcular total devido
    const totalDevido = inadimplentes.reduce((acc, atleta) => acc + atleta.totalDevido, 0);
    
    res.json({
      mes: mesReferencia,
      inadimplentes,
      totalInadimplentes: inadimplentes.length,
      totalDevido,
      totalAtletasAtivos: atletasAtivos.length,
    });
  } catch (error) {
    console.error('Erro ao listar inadimplentes:', error);
    res.status(500).json({ error: 'Erro ao listar atletas inadimplentes' });
  }
}
