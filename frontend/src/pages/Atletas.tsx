import { useState, useEffect } from 'react';
import api from '../services/api';

interface Atleta {
  id: number;
  nome: string;
  ativo: boolean;
  mensalidade: number;
}

export default function Atletas() {
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [formData, setFormData] = useState({
    nome: '',
    mensalidade: 0,
    ativo: true,
  });
  const [editando, setEditando] = useState<number | null>(null);

  useEffect(() => {
    carregarAtletas();
  }, []);

  const carregarAtletas = async () => {
    try {
      setLoading(true);
      const response = await api.get('/atletas');
      setAtletas(response.data);
    } catch (error) {
      console.error('Erro ao carregar atletas:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editando) {
        await api.put(`/atletas/${editando}`, formData);
      } else {
        await api.post('/atletas', formData);
      }
      carregarAtletas();
      setMostrarForm(false);
      setEditando(null);
      setFormData({ nome: '', mensalidade: 0, ativo: true });
    } catch (error) {
      console.error('Erro ao salvar atleta:', error);
      alert('Erro ao salvar atleta');
    }
  };

  const handleEditar = (atleta: Atleta) => {
    setEditando(atleta.id);
    setFormData({
      nome: atleta.nome,
      mensalidade: atleta.mensalidade,
      ativo: atleta.ativo,
    });
    setMostrarForm(true);
  };

  const handleDesativar = async (id: number) => {
    if (confirm('Deseja desativar este atleta?')) {
      try {
        await api.patch(`/atletas/${id}/desativar`);
        carregarAtletas();
      } catch (error) {
        console.error('Erro ao desativar atleta:', error);
      }
    }
  };

  const handleAtivar = async (id: number) => {
    try {
      await api.patch(`/atletas/${id}/ativar`);
      carregarAtletas();
    } catch (error) {
      console.error('Erro ao ativar atleta:', error);
    }
  };

  const formatarMoeda = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  };

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>Atletas</h2>
        <button className="btn btn-primary" onClick={() => {
          setMostrarForm(true);
          setEditando(null);
          setFormData({ nome: '', mensalidade: 0, ativo: true });
        }}>
          + Novo Atleta
        </button>
      </div>

      {mostrarForm && (
        <div className="card">
          <h3>{editando ? 'Editar Atleta' : 'Novo Atleta'}</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Nome</label>
              <input
                type="text"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Mensalidade (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.mensalidade}
                onChange={(e) => setFormData({ ...formData, mensalidade: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>
            {editando && (
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.ativo}
                    onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  />
                  {' '}Ativo
                </label>
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary">
                Salvar
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setMostrarForm(false);
                  setEditando(null);
                  setFormData({ nome: '', mensalidade: 0, ativo: true });
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <p>Carregando...</p>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Mensalidade</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {atletas.map((atleta) => (
                <tr key={atleta.id}>
                  <td>{atleta.nome}</td>
                  <td>{formatarMoeda(atleta.mensalidade)}</td>
                  <td>
                    <span style={{ color: atleta.ativo ? '#28a745' : '#dc3545' }}>
                      {atleta.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        className="btn btn-secondary"
                        onClick={() => handleEditar(atleta)}
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                      >
                        Editar
                      </button>
                      {atleta.ativo ? (
                        <button
                          className="btn btn-danger"
                          onClick={() => handleDesativar(atleta.id)}
                          style={{ padding: '5px 10px', fontSize: '12px' }}
                        >
                          Desativar
                        </button>
                      ) : (
                        <button
                          className="btn btn-success"
                          onClick={() => handleAtivar(atleta.id)}
                          style={{ padding: '5px 10px', fontSize: '12px' }}
                        >
                          Ativar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {atletas.length === 0 && (
                <tr>
                  <td colSpan={4}>Nenhum atleta cadastrado</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
