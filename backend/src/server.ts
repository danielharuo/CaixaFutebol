import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { atletaRoutes } from './routes/atleta.routes.js';
import { pagamentoRoutes } from './routes/pagamento.routes.js';
import { saidaRoutes } from './routes/saida.routes.js';
import { caixaRoutes } from './routes/caixa.routes.js';
import { movimentacaoRoutes } from './routes/movimentacao.routes.js';
import { relatorioRoutes } from './routes/relatorio.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Configurar CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api/atletas', atletaRoutes);
app.use('/api/pagamentos', pagamentoRoutes);
app.use('/api/saidas', saidaRoutes);
app.use('/api/caixa', caixaRoutes);
app.use('/api/movimentacoes', movimentacaoRoutes);
app.use('/api/relatorios', relatorioRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Caixa do Futebol API' });
});

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
