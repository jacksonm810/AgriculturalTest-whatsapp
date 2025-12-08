import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { ensaioRoutes } from './ensaios';
import { kpiRoutes } from './kpis';
import { relatorioRoutes } from './relatorios';
import { fazendaRoutes } from './fazendas';
import { profileRoutes } from './profile';
import { mediaRoutes } from './media';

const router = Router();

// All API routes require authentication
router.use(authenticate);

// Profile routes
router.use('/profile', profileRoutes);

// Trials routes
router.use('/ensaios', ensaioRoutes);
router.use('/ensaios', kpiRoutes);
router.use('/ensaios', relatorioRoutes);

// Farms routes
router.use('/fazendas', fazendaRoutes);

// Media routes
router.use('/media', mediaRoutes);

export { router as apiRoutes };


