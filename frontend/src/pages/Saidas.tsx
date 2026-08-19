import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import api from '../services/api';

interface Saida {
  id: number;
  descricao: string;
  valor: number;
  categoria: string;
  observacao: string | null;
  createdAt: string;
  movimentacao: {
    id: number;
    data: string;
  } | null;
}

const formVazio = () => ({
  descricao: '',
  valor: 0,
  categoria: 'outros',
  data: format(new Date(), 'yyyy-MM-dd'),
  observacao: '',
});

export default function Saidas() {
  const [saidas, setSaidas] = useState<Saida[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [formData, setFormData] = useState(formVazio());

  useEffect(() => {
    carregarSaidas();
  }, []);

  const carregarSaidas = async () => {
    try {
      setLoading(true);
      const response = await api.get('/saidas');
      setSaidas(response.data);
    } catch (error) {
      console.error('Erro ao carregar saídas:', error);
    } finally {
      setLoading(false);
    }
  };

  const fecharFormulario = () => {
    setMostrarForm(false);
    setEditandoId(null);
    setFormData(formVazio());
  };

  const handleEditar = (saida: Saida) => {
    const dataMovimentacao = saida.movimentacao?.data
      ? format(new Date(saida.movimentacao.data), 'yyyy-MM-dd')
      : format(new Date(saida.createdAt), 'yyyy-MM-dd');

    setFormData({
      descricao: saida.descricao,
      valor: saida.valor,
      categoria: saida.categoria,
      data: dataMovimentacao,
      observacao: saida.observacao || '',
    });
    setEditandoId(saida.id);
    setMostrarForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const dadosParaEnviar = {
        ...formData,
        observacao: formData.observacao || undefined,
        data: formData.data || undefined,
      };

      if (editandoId) {
        await api.put(`/saidas/${editandoId}`, dadosParaEnviar);
      } else {
        await api.post('/saidas', dadosParaEnviar);
      }

      await carregarSaidas();
      fecharFormulario();
    } catch (error) {
      console.error('Erro ao salvar saída:', error);
      alert(editandoId ? 'Erro ao atualizar saída' : 'Erro ao registrar saída');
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
      'outros': 'Outros',
      'material': 'Material',
      'uniforme': 'Uniforme',
      'campo': 'Campo',
      'transport': 'Transporte',
      'goleiro_aluguel': 'Goleiro de Aluguel',
    };
    return categorias[categoria] || categoria;
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h2>Saídas</h2>
          <p>Despesas do time</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditandoId(null);
            setFormData(formVazio());
            setMostrarForm(true);
          }}
        >
          Nova saída
        </button>
      </div>

      {mostrarForm && (
        <div className="card">
          <h3>{editandoId ? 'Editar saída' : 'Nova saída'}</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Descrição</label>
              <input
                type="text"
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Data da Saída</label>
              <input
                type="date"
                value={formData.data}
                onChange={(e) => setFormData({ ...formData, data: e.target.value })}
                required
              />
            </div>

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
              <label>Categoria</label>
              <select
                value={formData.categoria}
                onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                required
              >
                <option value="outros">Outros</option>
                <option value="material">Material</option>
                <option value="uniforme">Uniforme</option>
                <option value="campo">Campo</option>
                <option value="transport">Transporte</option>
                <option value="goleiro_aluguel">Goleiro de Aluguel</option>
              </select>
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
                {editandoId ? 'Salvar alterações' : 'Registrar saída'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={fecharFormulario}>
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
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Valor</th>
                  <th>Observação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {saidas.map((saida) => (
                  <tr key={saida.id}>
                    <td data-label="Data">
                      {saida.movimentacao?.data 
                        ? format(new Date(saida.movimentacao.data), 'dd/MM/yyyy')
                        : format(new Date(saida.createdAt), 'dd/MM/yyyy')}
                    </td>
                    <td data-label="Descrição">{saida.descricao}</td>
                    <td data-label="Categoria">{formatarCategoria(saida.categoria)}</td>
                    <td data-label="Valor" className="saida">{formatarMoeda(saida.valor)}</td>
                    <td data-label="Obs.">{saida.observacao || '-'}</td>
                    <td data-label="Ações">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleEditar(saida)}
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
                {saidas.length === 0 && (
                  <tr>
                    <td data-label="Data" colSpan={6}>Nenhuma saída registrada</td>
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
