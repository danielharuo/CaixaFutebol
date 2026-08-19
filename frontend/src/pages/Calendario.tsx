import { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import NavegacaoMes from '../components/NavegacaoMes';
import api from '../services/api';

interface Movimentacao {
  id: number;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  descricao: string;
  data: string;
}

interface MovimentacoesResponse {
  mes: string;
  movimentacoes: Movimentacao[];
  movimentacoesPorDia: Record<string, Movimentacao[]>;
}

export default function Calendario() {
  const [mesAtual, setMesAtual] = useState(format(new Date(), 'yyyy-MM'));
  const [dados, setDados] = useState<MovimentacoesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    carregarMovimentacoes();
  }, [mesAtual]);

  const carregarMovimentacoes = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/movimentacoes?mes=${mesAtual}`);
      setDados(response.data);
    } catch (error) {
      console.error('Erro ao carregar movimentações:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatarMoeda = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(valor);
  };

  if (loading || !dados) {
    return (
      <div className="container">
        <p className="state">Carregando calendário...</p>
      </div>
    );
  }

  // Data local do 1º dia (evita deslocamento de fuso como em parseISO em alguns casos)
  const [anoStr, mesStr] = mesAtual.split('-');
  const dataInicio = new Date(Number(anoStr), Number(mesStr) - 1, 1);
  const primeiroDia = startOfMonth(dataInicio);
  const diasDoMes = eachDayOfInterval({
    start: primeiroDia,
    end: endOfMonth(dataInicio),
  });

  /** Alinhar ao cabeçalho Dom–Sáb (getDay: 0 = domingo) */
  const celulasVaziasAntes = primeiroDia.getDay();
  const totalOcupadas = celulasVaziasAntes + diasDoMes.length;
  const celulasVaziasDepois = totalOcupadas % 7 === 0 ? 0 : 7 - (totalOcupadas % 7);

  const getMovimentacoesDia = (dia: Date) => {
    const diaStr = format(dia, 'yyyy-MM-dd');
    return dados.movimentacoesPorDia[diaStr] || [];
  };

  const getTotalEntradasDia = (dia: Date) => {
    return getMovimentacoesDia(dia)
      .filter((m) => m.tipo === 'entrada')
      .reduce((acc, m) => acc + m.valor, 0);
  };

  const getTotalSaidasDia = (dia: Date) => {
    return getMovimentacoesDia(dia)
      .filter((m) => m.tipo === 'saida')
      .reduce((acc, m) => acc + m.valor, 0);
  };

  const temChurrasco = (dia: Date) => {
    return getMovimentacoesDia(dia).some((m) => m.categoria === 'churrasco');
  };

  return (
    <div className="container">
      <NavegacaoMes mesAtual={mesAtual} onMesChange={setMesAtual} />

      <div className="card">
        <h2>Calendário — {format(dataInicio, "MMMM 'de' yyyy", { locale: ptBR })}</h2>
        <div className="calendar-grid">
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((dia, i) => (
            <div key={`${dia}-${i}`} className="cal-head">
              <span className="cal-head-short">{dia}</span>
            </div>
          ))}
          {Array.from({ length: celulasVaziasAntes }, (_, i) => (
            <div key={`pad-in-${i}`} className="cal-cell is-empty" aria-hidden />
          ))}
          {diasDoMes.map((dia) => {
            const movimentacoes = getMovimentacoesDia(dia);
            const temMovimentacoes = movimentacoes.length > 0;
            const entrada = getTotalEntradasDia(dia);
            const saida = getTotalSaidasDia(dia);
            const churrasco = temChurrasco(dia);
            const hoje = isToday(dia);

            return (
              <div
                key={format(dia, 'yyyy-MM-dd')}
                className={`cal-cell${hoje ? ' is-today' : ''}`}
              >
                <div className="cal-day">{format(dia, 'd')}</div>
                {temMovimentacoes && (
                  <div>
                    {entrada > 0 && (
                      <div className="entrada">+{formatarMoeda(entrada)}</div>
                    )}
                    {saida > 0 && (
                      <div className="saida">-{formatarMoeda(saida)}</div>
                    )}
                    {churrasco && (
                      <div className="cal-chip">Churrasco</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {Array.from({ length: celulasVaziasDepois }, (_, i) => (
            <div key={`pad-out-${i}`} className="cal-cell is-empty" aria-hidden />
          ))}
        </div>
      </div>
    </div>
  );
}
