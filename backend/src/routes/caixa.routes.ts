import { Router } from 'express';
import { obterResumoMensal, criarAjusteSaldoInicial } from '../controllers/caixa.controller.js';

const router = Router();

router.get('/resumo', obterResumoMensal);
router.post('/ajuste-saldo-inicial', criarAjusteSaldoInicial);

export { router as caixaRoutes };
