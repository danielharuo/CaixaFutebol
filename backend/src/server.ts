import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { atletaRoutes } from './routes/atleta.routes.js';
import { pagamentoRoutes } from './routes/pagamento.routes.js';
import { saidaRoutes } from './routes/saida.routes.js';
import { caixaRoutes } from './routes/caixa.routes.js';
import { movimentacaoRoutes } from './routes/movimentacao.routes.js';
import { relatorioRoutes } from './routes/relatorio.routes.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));
app.use(express.json());

app.use('/api/atletas', atletaRoutes);
app.use('/api/pagamentos', pagamentoRoutes);
app.use('/api/saidas', saidaRoutes);
app.use('/api/caixa', caixaRoutes);
app.use('/api/movimentacoes', movimentacaoRoutes);
app.use('/api/relatorios', relatorioRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Caixa do Futebol API' });
});

const frontendDist = process.env.FRONTEND_DIST
  || path.resolve(__dirname, '../../frontend/dist');

if (fs.existsSync(path.join(frontendDist, 'index.html'))) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Servidor em http://${HOST}:${PORT}`);
});
