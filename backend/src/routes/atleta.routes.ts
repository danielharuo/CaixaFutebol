import { Router } from 'express';
import {
  criarAtleta,
  listarAtletas,
  obterAtleta,
  atualizarAtleta,
  desativarAtleta,
  ativarAtleta,
  listarInadimplentes,
} from '../controllers/atleta.controller.js';

const router = Router();

router.post('/', criarAtleta);
router.get('/inadimplentes', listarInadimplentes);
router.get('/', listarAtletas);
router.get('/:id', obterAtleta);
router.put('/:id', atualizarAtleta);
router.patch('/:id/desativar', desativarAtleta);
router.patch('/:id/ativar', ativarAtleta);

export { router as atletaRoutes };
