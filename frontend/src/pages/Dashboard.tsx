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
    api.get('/caixa/ultimo-mes').then((response) => {
      const mes = (response.data as { mes?: string })?.mes;
      if (mes && /^\d{4}-\d{2}$/.test(mes)) {
        setMesAtual(mes);
      }
    }).catch(() => {
      /* no desktop, keep current month */
    });
  }, []);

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
    if (!resumo) return;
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
        <p className="state">Carregando caixa...</p>
      </div>
    );
  }

  if (error || !resumo) {
    return (
      <div className="container">
        <p className="state error">{error || 'Erro ao carregar dados'}</p>
      </div>
    );
  }

  return (
    <div className="container">
      <NavegacaoMes mesAtual={mesAtual} onMesChange={setMesAtual} />

      <div className="resumo-financeiro">
        <div className="resumo-item saldo-inicial">
          <h3>Saldo Inicial</h3>
          <div className="valor">{formatarMoeda(resumo.saldoInicial)}</div>
          <button
            onClick={() => setMostrarModalAjuste(true)}
            className="btn btn-secondary btn-sm card-action"
            title="Ajustar saldo inicial"
          >
            Ajustar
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
        <div className="card alert-card danger">
          <div className="alert-head">
            <h3 className="saida">
              Inadimplentes — {format(new Date(mesAtual + '-01'), 'MMMM yyyy', { locale: ptBR })}
            </h3>
            <span className="badge badge-out">
              {inadimplentes.totalInadimplentes} {inadimplentes.totalInadimplentes === 1 ? 'atleta' : 'atletas'}
            </span>
          </div>
          <div className="alert-stats">
            <div>Aberto: <span className="saida">{formatarMoeda(inadimplentes.totalDevido)}</span></div>
            <div>Ativos: <strong>{inadimplentes.totalAtletasAtivos}</strong></div>
            <div>Em dia: <span className="entrada">{inadimplentes.totalAtletasAtivos - inadimplentes.totalInadimplentes}</span></div>
          </div>
          <div className="table-wrap">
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
                    <td data-label="Nome"><strong>{atleta.nome}</strong></td>
                    <td data-label="Mensalidade" className="saida">
                      {formatarMoeda(atleta.mensalidade)}
                    </td>
                    <td data-label="Ações">
                      <Link
                        to="/pagamentos"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          sessionStorage.setItem('pagamentoRapido', JSON.stringify({
                            atletaId: atleta.id,
                            mesReferencia: mesAtual,
                            valor: atleta.mensalidade,
                          }));
                        }}
                      >
                        Registrar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {inadimplentes && inadimplentes.totalInadimplentes === 0 && (
        <div className="card alert-card ok">
          <div className="alert-head">
            <h3 className="entrada">Todos os atletas estão em dia</h3>
            <span className="badge badge-in">
              {inadimplentes.totalAtletasAtivos} {inadimplentes.totalAtletasAtivos === 1 ? 'atleta' : 'atletas'} ativos
            </span>
          </div>
          <p className="modal-hint" style={{ marginBottom: 0 }}>
            Os <strong>{inadimplentes.totalAtletasAtivos}</strong> atletas ativos pagaram a mensalidade de {format(new Date(mesAtual + '-01'), 'MMMM yyyy', { locale: ptBR })}.
          </p>
        </div>
      )}

      <div className="card">
        <h3>Entradas por categoria</h3>
        <div className="table-wrap">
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
                  <td data-label="Categoria">{formatarCategoria(categoria)}</td>
                  <td data-label="Valor" className="entrada">{formatarMoeda(valor)}</td>
                </tr>
              ))}
              {Object.keys(resumo.entradasPorCategoria).length === 0 && (
                <tr>
                  <td data-label="Categoria" colSpan={2}>Nenhuma entrada neste mês</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Saídas por categoria</h3>
        <div className="table-wrap">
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
                  <td data-label="Categoria">{formatarCategoria(categoria)}</td>
                  <td data-label="Valor" className="saida">{formatarMoeda(valor)}</td>
                </tr>
              ))}
              {Object.keys(resumo.saidasPorCategoria).length === 0 && (
                <tr>
                  <td data-label="Categoria" colSpan={2}>Nenhuma saída neste mês</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Movimentações do mês</h3>
        <div className="table-wrap">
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
                  <td data-label="Data">{format(new Date(mov.data), 'dd/MM/yyyy')}</td>
                  <td data-label="Tipo">
                    <span className={mov.tipo === 'entrada' ? 'badge badge-in' : 'badge badge-out'}>
                      {mov.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                    </span>
                  </td>
                  <td data-label="Categoria">{formatarCategoria(mov.categoria)}</td>
                  <td data-label="Descrição">{mov.descricao}</td>
                  <td data-label="Valor" className={mov.tipo === 'entrada' ? 'entrada' : 'saida'}>
                    {mov.tipo === 'entrada' ? '+' : '-'}
                    {formatarMoeda(mov.valor)}
                  </td>
                  <td data-label="Ações">
                    <button
                      onClick={() => handleEditarMovimentacao(mov)}
                      className="btn btn-secondary btn-sm"
                      title="Editar movimentação"
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
              {resumo.movimentacoes.length === 0 && (
                <tr>
                  <td data-label="Data" colSpan={6}>Nenhuma movimentação neste mês</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {mostrarModalAjuste && (
        <div className="modal-backdrop" onClick={() => setMostrarModalAjuste(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Ajustar saldo inicial</h3>
            <p className="modal-hint">
              Informe o <strong>valor desejado</strong> do saldo inicial. A diferença vira uma movimentação de ajuste.
            </p>
            <form onSubmit={handleAjustarSaldo}>
              <div className="form-group">
                <label>Saldo atual</label>
                <input type="text" value={formatarMoeda(resumo.saldoInicial)} disabled />
              </div>
              <div className="form-group">
                <label>Novo valor do saldo inicial</label>
                <input
                  type="text"
                  value={valorAjuste}
                  onChange={(e) => setValorAjuste(e.target.value)}
                  placeholder="Ex: 183,00"
                  required
                  autoFocus
                  inputMode="decimal"
                />
                {valorAjuste && !isNaN(parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.'))) && (
                  <div className="modal-hint" style={{ marginTop: 8, marginBottom: 0 }}>
                    Diferença:{' '}
                    <span className={parseFloat(valorAjuste.replace(/[^\d,-]/g, '').replace(',', '.')) - resumo.saldoInicial >= 0 ? 'entrada' : 'saida'}>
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
                  placeholder="Ex: Ajuste de saldo inicial"
                />
              </div>
              <div className="btn-row">
                <button type="submit" className="btn btn-primary">Confirmar</button>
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
          className="modal-backdrop"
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
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Editar movimentação</h3>
            <p className="modal-hint">
              <span className={movimentacaoEditando.tipo === 'entrada' ? 'badge badge-in' : 'badge badge-out'}>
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

              <div className="btn-row">
                <button type="submit" className="btn btn-primary">Salvar</button>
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
