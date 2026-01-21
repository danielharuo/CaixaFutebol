import { useState, useEffect } from 'react';
import { format, parse, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday } from 'date-fns';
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
        <p>Carregando...</p>
      </div>
    );
  }

  const dataInicio = parse(mesAtual + '-01', 'yyyy-MM-dd', new Date());
  const diasDoMes = eachDayOfInterval({
    start: startOfMonth(dataInicio),
    end: endOfMonth(dataInicio),
  });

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
        <h2>Calendário Financeiro - {format(dataInicio, "MMMM 'de' yyyy", { locale: ptBR })}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '10px', marginTop: '20px' }}>
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dia) => (
            <div key={dia} style={{ fontWeight: 'bold', textAlign: 'center', padding: '10px' }}>
              {dia}
            </div>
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
                key={dia.toISOString()}
                style={{
                  minHeight: '100px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  padding: '8px',
                  backgroundColor: hoje ? '#e3f2fd' : 'white',
                  position: 'relative',
                }}
              >
                <div style={{ fontWeight: hoje ? 'bold' : 'normal', marginBottom: '5px' }}>
                  {format(dia, 'd')}
                </div>
                {temMovimentacoes && (
                  <div style={{ fontSize: '11px' }}>
                    {entrada > 0 && (
                      <div className="entrada" style={{ marginBottom: '2px' }}>
                        +{formatarMoeda(entrada)}
                      </div>
                    )}
                    {saida > 0 && (
                      <div className="saida" style={{ marginBottom: '2px' }}>
                        -{formatarMoeda(saida)}
                      </div>
                    )}
                    {churrasco && (
                      <div style={{ 
                        backgroundColor: '#ff9800', 
                        color: 'white', 
                        padding: '2px 4px', 
                        borderRadius: '3px',
                        fontSize: '10px',
                        marginTop: '4px',
                        fontWeight: 'bold'
                      }}>
                        🍖 Churrasco
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
