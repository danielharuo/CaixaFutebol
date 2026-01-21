import { Router } from 'express';
import { listarMovimentacoesPorMes, atualizarMovimentacao } from '../controllers/movimentacao.controller.js';

const router = Router();

router.get('/', listarMovimentacoesPorMes);
router.put('/:id', atualizarMovimentacao);

export { router as movimentacaoRoutes };
