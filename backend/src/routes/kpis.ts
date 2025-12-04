import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getTrialKPIs } from '../services/kpiService';
import prisma from '../config/database';

const router = Router();

/**
 * GET /api/ensaios/:id/kpis
 * Get calculated KPIs for a trial
 */
router.get('/:id/kpis', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Verify ownership
    const ensaio = await prisma.ensaio.findFirst({
      where: {
        id,
        userId: req.user!.userId
      }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    const kpis = await getTrialKPIs(id);

    res.json({ data: kpis });
  } catch (error: any) {
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export { router as kpiRoutes };

