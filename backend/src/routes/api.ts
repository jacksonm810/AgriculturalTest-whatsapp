import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { ensaioRoutes } from './ensaios';
import { kpiRoutes } from './kpis';
import { relatorioRoutes } from './relatorios';
import { fazendaRoutes } from './fazendas';

const router = Router();

// All API routes require authentication
router.use(authenticate);

// Trials routes
router.use('/ensaios', ensaioRoutes);
router.use('/ensaios', kpiRoutes);
router.use('/ensaios', relatorioRoutes);

// Farms routes
router.use('/fazendas', fazendaRoutes);

export { router as apiRoutes };


