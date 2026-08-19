import { Router } from 'express';
import { obterResumoMensal, criarAjusteSaldoInicial, obterUltimoMes } from '../controllers/caixa.controller.js';

const router = Router();

router.get('/resumo', obterResumoMensal);
router.get('/ultimo-mes', obterUltimoMes);
router.post('/ajuste-saldo-inicial', criarAjusteSaldoInicial);

export { router as caixaRoutes };
