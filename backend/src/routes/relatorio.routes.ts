import { Router } from 'express';
import { gerarRelatorioMensal } from '../controllers/relatorio.controller.js';

const router = Router();

router.get('/mensal', gerarRelatorioMensal);

export { router as relatorioRoutes };
