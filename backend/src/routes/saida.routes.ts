import { Router } from 'express';
import {
  criarSaida,
  listarSaidas,
  obterSaida,
} from '../controllers/saida.controller.js';

const router = Router();

router.post('/', criarSaida);
router.get('/', listarSaidas);
router.get('/:id', obterSaida);

export { router as saidaRoutes };
