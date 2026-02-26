import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import NavegacaoMes from '../components/NavegacaoMes';
import api from '../services/api';

interface ResumoMensal {
  mes: string;
  saldoInicial: number;
  entradas: number;
  saidas: number;
  saldoFinal: number;
  entradasPorCategoria: Record<string, number>;
  saidasPorCategoria: Record<string, number>;
  movimentacoes: Movimentacao[];
}

interface Movimentacao {
  id: number;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  descricao: string;
  data: string;
}

interface Inadimplente {
  id: number;
  nome: string;
  mensalidade: number;
  totalDevido: number;
}

interface InadimplentesResponse {
  mes: string;
  inadimplentes: Inadimplente[];
  totalInadimplentes: number;
  totalDevido: number;
  totalAtletasAtivos: number;
}

export default function Dashboard() {
  const [mesAtual, setMesAtual] = useState(format(new Date(), 'yyyy-MM'));
  const [resumo, setResumo] = useState<ResumoMensal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mostrarModalAjuste, setMostrarModalAjuste] = useState(false);
  const [valorAjuste, setValorAjuste] = useState('');
  const [observacaoAjuste, setObservacaoAjuste] = useState('Ajuste de Saldo Inicial');
  const [movimentacaoEditando, setMovimentacaoEditando] = useState<Movimentacao | null>(null);
  const [formDataEdicao, setFormDataEdicao] = useState({
    valor: '',
    descricao: '',
    categoria: '',
    data: '',
  });
  const [inadimplentes, setInadimplentes] = useState<InadimplentesResponse | null>(null);

  useEffect(() => {
    carregarResumo();
    carregarInadimplentes();
  }, [mesAtual]);

  const carregarResumo = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get(`/caixa/resumo?mes=${mesAtual}`);
      setResumo(response.data);
    } catch (err) {
      setError('Erro ao carregar resumo do caixa');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const carregarInadimplentes = async () => {
    try {
      const response = await api.get(`/atletas/inadimplentes?mes=${mesAtual}`);
      setInadimplentes(response.data);
    } catch (err) {
      console.error('Erro ao carregar inadimplentes:', err);
    }
  };

  const formatarMoeda = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  };

  const formatarCategoria = (categoria: string) => {
    const categorias: Record<string, string> = {
      'mensalidade': 'Mensalidade',
      'avulso': 'Avulso',
      'churrasco': 'Churrasco',
      'outros': 'Outros',
      'ajuste': 'Ajuste',
      'outros': 'Outros',
      'material': 'Material',
      'uniforme': 'Uniforme',
      'campo': 'Campo',
      'transport': 'Transporte',
      'goleiro_aluguel': 'Goleiro de Aluguel',
    };
    return categorias[categoria] || categoria;
  };

  const handleAjustarSaldo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const novoSaldo = parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.'));
      if (isNaN(novoSaldo)) {
        alert('Por favor, insira um valor válido');
        return;
      }

      // Calcular a diferença necessária para chegar ao novo saldo
      const diferenca = novoSaldo - resumo.saldoInicial;

      if (diferenca === 0) {
        alert('O valor inserido é igual ao saldo atual. Nenhum ajuste necessário.');
        return;
      }

      await api.post('/caixa/ajuste-saldo-inicial', {
        valor: diferenca, // Enviar a diferença para o backend
        observacao: observacaoAjuste || `Ajuste de Saldo Inicial (de ${formatarMoeda(resumo.saldoInicial)} para ${formatarMoeda(novoSaldo)})`,
      });

      setMostrarModalAjuste(false);
      setValorAjuste('');
      setObservacaoAjuste('Ajuste de Saldo Inicial');
      carregarResumo();
      carregarInadimplentes();
      alert(`Saldo inicial ajustado de ${formatarMoeda(resumo.saldoInicial)} para ${formatarMoeda(novoSaldo)}!`);
    } catch (err: any) {
      console.error('Erro ao ajustar saldo:', err);
      alert(err.response?.data?.error || 'Erro ao ajustar saldo inicial');
    }
  };

  const handleEditarMovimentacao = (mov: Movimentacao) => {
    const dataFormatada = format(new Date(mov.data), 'yyyy-MM-dd');
    setMovimentacaoEditando(mov);
    setFormDataEdicao({
      valor: mov.valor.toString(),
      descricao: mov.descricao,
      categoria: mov.categoria,
      data: dataFormatada,
    });
  };

  const handleSalvarMovimentacao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movimentacaoEditando) return;

    try {
      const dadosParaEnviar: any = {};
      
      if (formDataEdicao.valor && parseFloat(formDataEdicao.valor) !== movimentacaoEditando.valor) {
        dadosParaEnviar.valor = parseFloat(formDataEdicao.valor);
      }
      
      if (formDataEdicao.descricao !== movimentacaoEditando.descricao) {
        dadosParaEnviar.descricao = formDataEdicao.descricao;
      }
      
      if (formDataEdicao.categoria !== movimentacaoEditando.categoria) {
        dadosParaEnviar.categoria = formDataEdicao.categoria;
      }
      
      if (formDataEdicao.data) {
        const dataAtualFormatada = format(new Date(movimentacaoEditando.data), 'yyyy-MM-dd');
        if (formDataEdicao.data !== dataAtualFormatada) {
          dadosParaEnviar.data = formDataEdicao.data;
        }
      }

      if (Object.keys(dadosParaEnviar).length === 0) {
        alert('Nenhuma alteração foi feita.');
        return;
      }

      await api.put(`/movimentacoes/${movimentacaoEditando.id}`, dadosParaEnviar);

      setMovimentacaoEditando(null);
      setFormDataEdicao({
        valor: '',
        descricao: '',
        categoria: '',
        data: '',
      });
      carregarResumo();
      carregarInadimplentes();
      alert('Movimentação atualizada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao atualizar movimentação:', err);
      alert(err.response?.data?.error || 'Erro ao atualizar movimentação');
    }
  };

  if (loading) {
    return (
      <div className="container">
        <p>Carregando...</p>
      </div>
    );
  }

  if (error || !resumo) {
    return (
      <div className="container">
        <p style={{ color: 'red' }}>{error || 'Erro ao carregar dados'}</p>
      </div>
    );
  }

  return (
    <div className="container">
      <NavegacaoMes mesAtual={mesAtual} onMesChange={setMesAtual} />

      <div className="resumo-financeiro">
        <div className="resumo-item saldo-inicial" style={{ position: 'relative' }}>
          <h3>Saldo Inicial</h3>
          <div className="valor">{formatarMoeda(resumo.saldoInicial)}</div>
          <button
            onClick={() => setMostrarModalAjuste(true)}
            className="btn btn-secondary"
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              padding: '5px 10px',
              fontSize: '12px',
            }}
            title="Ajustar saldo inicial"
          >
            ⚙️ Ajustar
          </button>
        </div>
        <div className="resumo-item entradas">
          <h3>Total de Entradas</h3>
          <div className="valor">{formatarMoeda(resumo.entradas)}</div>
        </div>
        <div className="resumo-item saidas">
          <h3>Total de Saídas</h3>
          <div className="valor">{formatarMoeda(resumo.saidas)}</div>
        </div>
        <div className="resumo-item saldo-final">
          <h3>Saldo Final</h3>
          <div className="valor">{formatarMoeda(resumo.saldoFinal)}</div>
        </div>
      </div>

      {inadimplentes && inadimplentes.totalInadimplentes > 0 && (
        <div className="card" style={{ 
          border: '2px solid #dc3545',
          backgroundColor: '#fff5f5',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ color: '#dc3545', margin: 0 }}>
              ⚠️ Atletas Inadimplentes - {format(new Date(mesAtual + '-01'), 'MMMM yyyy', { locale: ptBR })}
            </h3>
            <div style={{ 
              backgroundColor: '#dc3545', 
              color: 'white', 
              padding: '5px 15px', 
              borderRadius: '20px',
              fontWeight: 'bold',
            }}>
              {inadimplentes.totalInadimplentes} {inadimplentes.totalInadimplentes === 1 ? 'atleta' : 'atletas'}
            </div>
          </div>
          <div style={{ marginBottom: '15px', display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <div>
              <strong style={{ color: '#666' }}>Total em aberto:</strong>{' '}
              <span style={{ color: '#dc3545', fontWeight: 'bold', fontSize: '16px' }}>
                {formatarMoeda(inadimplentes.totalDevido)}
              </span>
            </div>
            <div>
              <strong style={{ color: '#666' }}>Atletas ativos:</strong>{' '}
              <span style={{ color: '#007bff', fontWeight: 'bold' }}>
                {inadimplentes.totalAtletasAtivos}
              </span>
            </div>
            <div>
              <strong style={{ color: '#666' }}>Em dia:</strong>{' '}
              <span style={{ color: '#28a745', fontWeight: 'bold' }}>
                {inadimplentes.totalAtletasAtivos - inadimplentes.totalInadimplentes}
              </span>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Mensalidade</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {inadimplentes.inadimplentes.map((atleta) => (
                <tr key={atleta.id}>
                  <td><strong>{atleta.nome}</strong></td>
                  <td style={{ color: '#dc3545', fontWeight: 'bold' }}>
                    {formatarMoeda(atleta.mensalidade)}
                  </td>
                  <td>
                    <Link
                      to="/pagamentos"
                      className="btn btn-primary"
                      style={{ 
                        padding: '5px 15px', 
                        fontSize: '12px',
                        textDecoration: 'none',
                        display: 'inline-block',
                      }}
                      onClick={() => {
                        // Salvar informações para pré-preencher o formulário na página de pagamentos
                        sessionStorage.setItem('pagamentoRapido', JSON.stringify({
                          atletaId: atleta.id,
                          mesReferencia: mesAtual,
                          valor: atleta.mensalidade,
                        }));
                      }}
                    >
                      💰 Registrar Pagamento
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {inadimplentes && inadimplentes.totalInadimplentes === 0 && (
        <div className="card" style={{ 
          border: '2px solid #28a745',
          backgroundColor: '#f0fff4',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3 style={{ color: '#28a745', margin: 0 }}>
              ✅ Todos os atletas estão em dia!
            </h3>
            <div style={{ 
              backgroundColor: '#28a745', 
              color: 'white', 
              padding: '5px 15px', 
              borderRadius: '20px',
              fontWeight: 'bold',
            }}>
              {inadimplentes.totalAtletasAtivos} {inadimplentes.totalAtletasAtivos === 1 ? 'atleta' : 'atletas'} ativos
            </div>
          </div>
          <p style={{ marginTop: '10px', color: '#666' }}>
            Todos os <strong>{inadimplentes.totalAtletasAtivos}</strong> atletas ativos pagaram a mensalidade de {format(new Date(mesAtual + '-01'), 'MMMM yyyy', { locale: ptBR })}.
          </p>
        </div>
      )}

      <div className="card">
        <h3>Entradas por Categoria</h3>
        <table>
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(resumo.entradasPorCategoria).map(([categoria, valor]) => (
              <tr key={categoria}>
                <td>{formatarCategoria(categoria)}</td>
                <td className="entrada">{formatarMoeda(valor)}</td>
              </tr>
            ))}
            {Object.keys(resumo.entradasPorCategoria).length === 0 && (
              <tr>
                <td colSpan={2}>Nenhuma entrada neste mês</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Saídas por Categoria</h3>
        <table>
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(resumo.saidasPorCategoria).map(([categoria, valor]) => (
              <tr key={categoria}>
                <td>{formatarCategoria(categoria)}</td>
                <td className="saida">{formatarMoeda(valor)}</td>
              </tr>
            ))}
            {Object.keys(resumo.saidasPorCategoria).length === 0 && (
              <tr>
                <td colSpan={2}>Nenhuma saída neste mês</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Movimentações do Mês</h3>
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Tipo</th>
              <th>Categoria</th>
              <th>Descrição</th>
              <th>Valor</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {resumo.movimentacoes.map((mov) => (
              <tr key={mov.id}>
                <td>{format(new Date(mov.data), 'dd/MM/yyyy')}</td>
                <td>
                  <span className={mov.tipo === 'entrada' ? 'entrada' : 'saida'}>
                    {mov.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                  </span>
                </td>
                <td>{formatarCategoria(mov.categoria)}</td>
                <td>{mov.descricao}</td>
                <td className={mov.tipo === 'entrada' ? 'entrada' : 'saida'}>
                  {mov.tipo === 'entrada' ? '+' : '-'}
                  {formatarMoeda(mov.valor)}
                </td>
                <td>
                  <button
                    onClick={() => handleEditarMovimentacao(mov)}
                    className="btn btn-secondary"
                    style={{ padding: '5px 10px', fontSize: '12px' }}
                    title="Editar movimentação"
                  >
                    ✏️ Editar
                  </button>
                </td>
              </tr>
            ))}
            {resumo.movimentacoes.length === 0 && (
              <tr>
                <td colSpan={6}>Nenhuma movimentação neste mês</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {mostrarModalAjuste && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
          }}
          onClick={() => setMostrarModalAjuste(false)}
        >
          <div
            className="card"
            style={{
              maxWidth: '500px',
              width: '90%',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>⚙️ Ajustar Saldo Inicial</h3>
            <p style={{ marginBottom: '20px', color: '#666', fontSize: '14px', lineHeight: '1.5' }}>
              <strong>Como funciona:</strong> Insira o <strong>valor final</strong> que deseja para o saldo inicial.
              O sistema calculará automaticamente a diferença e criará uma movimentação de ajuste.
              <br /><br />
              <strong>Exemplo:</strong> Se o saldo atual é R$ 183,00 e você quer R$ 200,00, 
              insira 200. O sistema criará uma entrada de R$ 17,00 automaticamente.
            </p>
            <form onSubmit={handleAjustarSaldo}>
              <div className="form-group">
                <label>Saldo Atual</label>
                <input
                  type="text"
                  value={formatarMoeda(resumo.saldoInicial)}
                  disabled
                  style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                />
              </div>
              <div className="form-group">
                <label>Novo Valor do Saldo Inicial</label>
                <input
                  type="number"
                  step="0.01"
                  value={valorAjuste}
                  onChange={(e) => setValorAjuste(e.target.value)}
                  placeholder="Ex: 183.00"
                  required
                  autoFocus
                />
                {valorAjuste && !isNaN(parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.'))) && (
                  <div style={{ marginTop: '5px', fontSize: '12px' }}>
                    <span style={{ color: '#666' }}>Diferença: </span>
                    <span style={{ 
                      color: parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.')) - resumo.saldoInicial >= 0 ? '#28a745' : '#dc3545',
                      fontWeight: 'bold'
                    }}>
                      {parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.')) - resumo.saldoInicial >= 0 ? '+' : ''}
                      {formatarMoeda(parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.')) - resumo.saldoInicial)}
                    </span>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Observação (opcional)</label>
                <input
                  type="text"
                  value={observacaoAjuste}
                  onChange={(e) => setObservacaoAjuste(e.target.value)}
                  placeholder="Ex: Ajuste de Saldo Inicial"
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="submit" className="btn btn-primary">
                  Confirmar Ajuste
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setMostrarModalAjuste(false);
                    setValorAjuste('');
                    setObservacaoAjuste('Ajuste de Saldo Inicial');
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {movimentacaoEditando && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
          }}
          onClick={() => {
            setMovimentacaoEditando(null);
            setFormDataEdicao({
              valor: '',
              descricao: '',
              categoria: '',
              data: '',
            });
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: '500px',
              width: '90%',
              position: 'relative',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>✏️ Editar Movimentação</h3>
            <p style={{ marginBottom: '20px', color: '#666', fontSize: '14px' }}>
              <span className={movimentacaoEditando.tipo === 'entrada' ? 'entrada' : 'saida'}>
                {movimentacaoEditando.tipo === 'entrada' ? 'Entrada' : 'Saída'}
              </span>
            </p>
            <form onSubmit={handleSalvarMovimentacao}>
              <div className="form-group">
                <label>Valor (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formDataEdicao.valor}
                  onChange={(e) => setFormDataEdicao({ ...formDataEdicao, valor: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label>Descrição</label>
                <input
                  type="text"
                  value={formDataEdicao.descricao}
                  onChange={(e) => setFormDataEdicao({ ...formDataEdicao, descricao: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Categoria</label>
                <select
                  value={formDataEdicao.categoria}
                  onChange={(e) => setFormDataEdicao({ ...formDataEdicao, categoria: e.target.value })}
                  required
                >
                  {movimentacaoEditando.tipo === 'entrada' ? (
                    <>
                      <option value="mensalidade">Mensalidade</option>
                      <option value="avulso">Avulso</option>
                      <option value="churrasco">Churrasco</option>
                      <option value="outros">Outros</option>
                      <option value="ajuste">Ajuste</option>
                    </>
                  ) : (
                    <>
                      <option value="outros">Outros</option>
                      <option value="material">Material</option>
                      <option value="uniforme">Uniforme</option>
                      <option value="campo">Campo</option>
                      <option value="transport">Transporte</option>
                      <option value="goleiro_aluguel">Goleiro de Aluguel</option>
                    </>
                  )}
                </select>
              </div>

              <div className="form-group">
                <label>Data</label>
                <input
                  type="date"
                  value={formDataEdicao.data}
                  onChange={(e) => setFormDataEdicao({ ...formDataEdicao, data: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="submit" className="btn btn-primary">
                  Salvar
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setMovimentacaoEditando(null);
                    setFormDataEdicao({
                      valor: '',
                      descricao: '',
                      categoria: '',
                      data: '',
                    });
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
