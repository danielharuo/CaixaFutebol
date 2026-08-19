import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import api from '../services/api';

interface Pagamento {
  id: number;
  atletaId: number | null;
  tipo: 'mensalidade' | 'avulso' | 'churrasco' | 'outros';
  valor: number;
  mesReferencia: string;
  nomePessoa: string | null;
  observacao: string | null;
  createdAt: string;
  atleta: {
    id: number;
    nome: string;
  } | null;
  movimentacao: {
    id: number;
    data: string;
  } | null;
}

interface Atleta {
  id: number;
  nome: string;
  ativo: boolean;
  mensalidade: number;
}

export default function Pagamentos() {
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    atletaId: null as number | null,
    tipo: 'mensalidade' as 'mensalidade' | 'avulso' | 'churrasco' | 'outros',
    valor: 0,
    mesReferencia: format(new Date(), 'yyyy-MM'),
    data: format(new Date(), 'yyyy-MM-dd'),
    nomePessoa: '', // Nome da pessoa avulsa para churrasco
    observacao: '',
  });

  useEffect(() => {
    carregarDados();
  }, []);

  useEffect(() => {
    // Verificar se há dados de pagamento rápido do Dashboard após carregar atletas
    if (atletas.length > 0) {
      const pagamentoRapido = sessionStorage.getItem('pagamentoRapido');
      if (pagamentoRapido) {
        try {
          const dados = JSON.parse(pagamentoRapido);
          const atleta = atletas.find(a => a.id === dados.atletaId);
          setFormData({
            atletaId: dados.atletaId,
            tipo: 'mensalidade',
            valor: atleta?.mensalidade || dados.valor || 0,
            mesReferencia: dados.mesReferencia || format(new Date(), 'yyyy-MM'),
            data: format(new Date(), 'yyyy-MM-dd'),
            nomePessoa: '',
            observacao: '',
          });
          setMostrarForm(true);
          sessionStorage.removeItem('pagamentoRapido');
        } catch (e) {
          console.error('Erro ao carregar pagamento rápido:', e);
        }
      }
    }
  }, [atletas]);

  const carregarDados = async () => {
    try {
      setLoading(true);
      const [pagamentosRes, atletasRes] = await Promise.all([
        api.get('/pagamentos'),
        api.get('/atletas?ativo=true'),
      ]);
      setPagamentos(pagamentosRes.data);
      setAtletas(atletasRes.data);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validação: para churrasco, deve ter atleta OU nomePessoa
    if (formData.tipo === 'churrasco' && !formData.atletaId && !formData.nomePessoa?.trim()) {
      alert('Para arrecadação de churrasco, selecione um atleta ou digite o nome da pessoa.');
      return;
    }
    
    try {
      const dadosParaEnviar = {
        ...formData,
        atletaId: formData.tipo === 'mensalidade' ? formData.atletaId : (formData.tipo === 'churrasco' || formData.tipo === 'outros' ? formData.atletaId : null),
        nomePessoa: formData.tipo === 'churrasco' && !formData.atletaId && formData.nomePessoa?.trim() ? formData.nomePessoa.trim() : undefined,
        observacao: formData.observacao || undefined,
        data: formData.data || undefined,
      };
      
      if (editandoId) {
        // Atualizar pagamento existente
        await api.put(`/pagamentos/${editandoId}`, dadosParaEnviar);
        alert('Pagamento atualizado com sucesso!');
      } else {
        // Criar novo pagamento
        await api.post('/pagamentos', dadosParaEnviar);
        alert('Pagamento registrado com sucesso!');
      }
      
      carregarDados();
      setMostrarForm(false);
      setEditandoId(null);
      setFormData({
        atletaId: null,
        tipo: 'mensalidade',
        valor: 0,
        mesReferencia: format(new Date(), 'yyyy-MM'),
        data: format(new Date(), 'yyyy-MM-dd'),
        nomePessoa: '',
        observacao: '',
      });
    } catch (error: any) {
      console.error('Erro ao salvar pagamento:', error);
      alert(error.response?.data?.error || 'Erro ao salvar pagamento');
    }
  };
  
  const handleEditar = (pagamento: Pagamento) => {
    const dataMovimentacao = pagamento.movimentacao?.data 
      ? format(new Date(pagamento.movimentacao.data), 'yyyy-MM-dd')
      : format(new Date(pagamento.createdAt), 'yyyy-MM-dd');
    
    setFormData({
      atletaId: pagamento.atletaId,
      tipo: pagamento.tipo,
      valor: pagamento.valor,
      mesReferencia: pagamento.mesReferencia,
      data: dataMovimentacao,
      nomePessoa: pagamento.nomePessoa || '',
      observacao: pagamento.observacao || '',
    });
    setEditandoId(pagamento.id);
    setMostrarForm(true);
  };
  
  const handleCancelar = () => {
    setMostrarForm(false);
    setEditandoId(null);
    setFormData({
      atletaId: null,
      tipo: 'mensalidade',
      valor: 0,
      mesReferencia: format(new Date(), 'yyyy-MM'),
      data: format(new Date(), 'yyyy-MM-dd'),
      nomePessoa: '',
      observacao: '',
    });
  };

  const handleTipoChange = (tipo: 'mensalidade' | 'avulso' | 'churrasco' | 'outros') => {
    setFormData({
      ...formData,
      tipo,
      atletaId: tipo === 'mensalidade' ? formData.atletaId : (tipo === 'churrasco' || tipo === 'outros' ? formData.atletaId : null),
      nomePessoa: tipo === 'churrasco' ? formData.nomePessoa : '',
      valor: tipo === 'mensalidade' && formData.atletaId
        ? atletas.find(a => a.id === formData.atletaId)?.mensalidade || formData.valor
        : formData.valor,
    });
  };

  const handleAtletaChange = (atletaId: number | null) => {
    const atleta = atletas.find(a => a.id === atletaId);
    setFormData({
      ...formData,
      atletaId,
      valor: atleta?.mensalidade || 0,
    });
  };

  const formatarMoeda = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h2>Pagamentos</h2>
          <p>Mensalidades, avulsos e arrecadações</p>
        </div>
        <button 
          className="btn btn-primary" 
          onClick={() => {
            setEditandoId(null);
            setFormData({
              atletaId: null,
              tipo: 'mensalidade',
              valor: 0,
              mesReferencia: format(new Date(), 'yyyy-MM'),
              data: format(new Date(), 'yyyy-MM-dd'),
              nomePessoa: '',
              observacao: '',
            });
            setMostrarForm(true);
          }}
        >
          Novo pagamento
        </button>
      </div>

      {mostrarForm && (
        <div className="card">
          <h3>{editandoId ? 'Editar Pagamento' : 'Novo Pagamento'}</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Tipo</label>
              <select
                value={formData.tipo}
                onChange={(e) => handleTipoChange(e.target.value as 'mensalidade' | 'avulso' | 'churrasco' | 'outros')}
                required
              >
                <option value="mensalidade">Mensalidade</option>
                <option value="avulso">Pagamento Avulso</option>
                <option value="churrasco">Arrecadação de Churrasco</option>
                <option value="outros">Outros</option>
              </select>
            </div>

            {formData.tipo === 'mensalidade' && (
              <div className="form-group">
                <label>Atleta</label>
                <select
                  value={formData.atletaId || ''}
                  onChange={(e) => handleAtletaChange(e.target.value ? parseInt(e.target.value) : null)}
                  required
                >
                  <option value="">Selecione um atleta</option>
                  {atletas.map((atleta) => (
                    <option key={atleta.id} value={atleta.id}>
                      {atleta.nome} - {formatarMoeda(atleta.mensalidade)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {formData.tipo === 'churrasco' && (
              <>
                <div className="form-group">
                  <label>Atleta (opcional)</label>
                  <select
                    value={formData.atletaId || ''}
                    onChange={(e) => {
                      const atletaId = e.target.value ? parseInt(e.target.value) : null;
                      setFormData({
                        ...formData,
                        atletaId,
                        nomePessoa: atletaId ? '' : formData.nomePessoa, // Limpar nomePessoa se selecionar atleta
                      });
                    }}
                  >
                    <option value="">Selecione um atleta (ou deixe em branco para pessoa avulsa)</option>
                    {atletas.map((atleta) => (
                      <option key={atleta.id} value={atleta.id}>
                        {atleta.nome}
                      </option>
                    ))}
                  </select>
                </div>

                {!formData.atletaId && (
                  <div className="form-group">
                    <label>Nome da Pessoa (se não for atleta) *</label>
                    <input
                      type="text"
                      value={formData.nomePessoa}
                      onChange={(e) => setFormData({ ...formData, nomePessoa: e.target.value })}
                      placeholder="Digite o nome da pessoa"
                      required
                    />
                  </div>
                )}
              </>
            )}

            {formData.tipo === 'outros' && (
              <div className="form-group">
                <label>Atleta (opcional)</label>
                <select
                  value={formData.atletaId || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    atletaId: e.target.value ? parseInt(e.target.value) : null,
                  })}
                >
                  <option value="">Nenhum</option>
                  {atletas.map((atleta) => (
                    <option key={atleta.id} value={atleta.id}>
                      {atleta.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label>Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.valor}
                onChange={(e) => setFormData({ ...formData, valor: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>

            <div className="form-group">
              <label>Data do Pagamento</label>
              <input
                type="date"
                value={formData.data}
                onChange={(e) => setFormData({ ...formData, data: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Mês de Referência</label>
              <input
                type="month"
                value={formData.mesReferencia}
                onChange={(e) => setFormData({ ...formData, mesReferencia: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Observação (opcional)</label>
              <textarea
                value={formData.observacao}
                onChange={(e) => setFormData({ ...formData, observacao: e.target.value })}
              />
            </div>

            <div className="btn-row">
              <button type="submit" className="btn btn-primary">
                {editandoId ? 'Atualizar pagamento' : 'Registrar pagamento'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancelar}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <p className="state">Carregando...</p>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Atleta</th>
                  <th>Mês referência</th>
                  <th>Valor</th>
                  <th>Observação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {pagamentos.map((pagamento) => (
                  <tr key={pagamento.id}>
                    <td data-label="Data">
                      {pagamento.movimentacao?.data 
                        ? format(new Date(pagamento.movimentacao.data), 'dd/MM/yyyy')
                        : format(new Date(pagamento.createdAt), 'dd/MM/yyyy')}
                    </td>
                    <td data-label="Tipo">
                      {pagamento.tipo === 'mensalidade' && 'Mensalidade'}
                      {pagamento.tipo === 'avulso' && 'Avulso'}
                      {pagamento.tipo === 'churrasco' && 'Churrasco'}
                      {pagamento.tipo === 'outros' && 'Outros'}
                    </td>
                    <td data-label="Atleta">{pagamento.atleta?.nome || pagamento.nomePessoa || '-'}</td>
                    <td data-label="Mês">{pagamento.mesReferencia}</td>
                    <td data-label="Valor" className="entrada">{formatarMoeda(pagamento.valor)}</td>
                    <td data-label="Obs.">{pagamento.observacao || '-'}</td>
                    <td data-label="Ações">
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleEditar(pagamento)}
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
                {pagamentos.length === 0 && (
                  <tr>
                    <td data-label="Data" colSpan={7}>Nenhum pagamento registrado</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
