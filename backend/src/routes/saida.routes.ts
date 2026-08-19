import { Router } from 'express';
import {
  criarSaida,
  listarSaidas,
  obterSaida,
  atualizarSaida,
} from '../controllers/saida.controller.js';

const router = Router();

router.post('/', criarSaida);
router.get('/', listarSaidas);
router.get('/:id', obterSaida);
router.put('/:id', atualizarSaida);

export { router as saidaRoutes };
