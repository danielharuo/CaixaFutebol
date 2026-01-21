import { Request, Response } from 'express';
import prisma from '../lib/prisma.js';

export async function gerarRelatorioMensal(req: Request, res: Response) {
  try {
    const { mes } = req.query;
    
    if (!mes || typeof mes !== 'string' || !/^\d{4}-\d{2}$/.test(mes)) {
      return res.status(400).json({ error: 'Parâmetro mes é obrigatório (formato: YYYY-MM)' });
    }
    
    const [ano, mesNum] = mes.split('-');
    const dataInicio = new Date(parseInt(ano), parseInt(mesNum) - 1, 1);
    const dataFim = new Date(parseInt(ano), parseInt(mesNum), 0, 23, 59, 59, 999);
    
    // Calcular saldo inicial
    const movimentacoesAnteriores = await prisma.movimentacaoCaixa.findMany({
      where: {
        data: {
          lt: dataInicio,
        },
      },
    });
    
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
    
    // Calcular totais
    const entradas = movimentacoes
      .filter((m) => m.tipo === 'entrada')
      .reduce((acc, m) => acc + m.valor, 0);
    
    const saidas = movimentacoes
      .filter((m) => m.tipo === 'saida')
      .reduce((acc, m) => acc + m.valor, 0);
    
    const saldoFinal = saldoInicial + entradas - saidas;
    
    // Detalhar entradas
    const entradasDetalhadas = movimentacoes
      .filter((m) => m.tipo === 'entrada')
      .map((m) => ({
        id: m.id,
        data: m.data,
        valor: m.valor,
        categoria: m.categoria,
        descricao: m.descricao,
        atleta: m.pagamento?.atleta?.nome || m.pagamento?.nomePessoa || null, // Incluir nomePessoa se não houver atleta
        tipo: m.pagamento?.tipo || null,
      }));
    
    // Detalhar saídas
    const saidasDetalhadas = movimentacoes
      .filter((m) => m.tipo === 'saida')
      .map((m) => ({
        id: m.id,
        data: m.data,
        valor: m.valor,
        categoria: m.categoria,
        descricao: m.descricao,
        observacao: m.saida?.observacao || null,
      }));
    
    // Buscar atletas ativos e verificar inadimplentes
    const atletasAtivos = await prisma.atleta.findMany({
      where: { ativo: true },
      include: {
        pagamentos: {
          where: {
            mesReferencia: mes,
            tipo: 'mensalidade',
          },
        },
      },
    });
    
    const atletasInadimplentes = atletasAtivos
      .filter((atleta) => atleta.pagamentos.length === 0)
      .map((atleta) => ({
        id: atleta.id,
        nome: atleta.nome,
        mensalidade: atleta.mensalidade,
      }));
    
    const relatorio = {
      mes,
      resumo: {
        saldoInicial,
        entradas,
        saidas,
        saldoFinal,
      },
      entradasDetalhadas,
      saidasDetalhadas,
      atletasInadimplentes,
      totalAtletasAtivos: atletasAtivos.length,
      totalInadimplentes: atletasInadimplentes.length,
    };
    
    res.json(relatorio);
  } catch (error) {
    console.error('Erro ao gerar relatório:', error);
    res.status(500).json({ error: 'Erro ao gerar relatório' });
  }
}
