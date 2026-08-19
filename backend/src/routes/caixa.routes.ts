import { Router } from 'express';
import { obterResumoMensal, criarAjusteSaldoInicial, obterUltimoMes, exportarSqlite } from '../controllers/caixa.controller.js';

const router = Router();

router.get('/resumo', obterResumoMensal);
router.get('/ultimo-mes', obterUltimoMes);
router.get('/export-db', exportarSqlite);
router.post('/ajuste-saldo-inicial', criarAjusteSaldoInicial);

export { router as caixaRoutes };
