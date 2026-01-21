import { Router } from 'express';
import {
  criarPagamento,
  listarPagamentos,
  obterPagamento,
  atualizarPagamento,
} from '../controllers/pagamento.controller.js';

const router = Router();

router.post('/', criarPagamento);
router.get('/', listarPagamentos);
router.get('/:id', obterPagamento);
router.put('/:id', atualizarPagamento);

export { router as pagamentoRoutes };
