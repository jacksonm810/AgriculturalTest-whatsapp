import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { logger } from '../utils/logger';

const router = Router();

/**
 * GET /api/fazendas
 * List all farms for authenticated user
 */
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const fazendas = await prisma.fazenda.findMany({
      where: {
        userId: req.user!.userId
      },
      select: {
        id: true,
        nome: true,
        cidade: true,
        estado: true,
        logoUrl: true,
        endereco: true,
        telefone: true,
        email: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        nome: 'asc'
      }
    });

    res.json({
      data: fazendas,
      count: fazendas.length
    });
  } catch (error: any) {
    logger.error('Error fetching fazendas:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/fazendas/:id
 * Get farm details
 */
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const fazenda = await prisma.fazenda.findFirst({
      where: {
        id,
        userId: req.user!.userId
      }
    });

    if (!fazenda) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Fazenda not found'
      });
      return;
    }

    res.json({ data: fazenda });
  } catch (error: any) {
    logger.error('Error fetching fazenda:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/fazendas
 * Create a new farm
 */
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { nome, logoUrl, endereco, cidade, estado, telefone, email } = req.body;

    if (!nome) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Nome is required'
      });
      return;
    }

    const fazenda = await prisma.fazenda.create({
      data: {
        userId: req.user!.userId,
        nome,
        logoUrl,
        endereco,
        cidade,
        estado,
        telefone,
        email
      }
    });

    logger.info(`Fazenda created: ${fazenda.id} by user ${req.user!.userId}`);

    res.status(201).json({ data: fazenda });
  } catch (error: any) {
    logger.error('Error creating fazenda:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * PUT /api/fazendas/:id
 * Update a farm
 */
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { nome, logoUrl, endereco, cidade, estado, telefone, email } = req.body;

    // Verify ownership
    const existingFazenda = await prisma.fazenda.findFirst({
      where: {
        id,
        userId: req.user!.userId
      }
    });

    if (!existingFazenda) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Fazenda not found'
      });
      return;
    }

    const fazenda = await prisma.fazenda.update({
      where: { id },
      data: {
        nome,
        logoUrl,
        endereco,
        cidade,
        estado,
        telefone,
        email
      }
    });

    logger.info(`Fazenda updated: ${fazenda.id} by user ${req.user!.userId}`);

    res.json({ data: fazenda });
  } catch (error: any) {
    logger.error('Error updating fazenda:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * DELETE /api/fazendas/:id
 * Delete a farm
 */
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Verify ownership
    const fazenda = await prisma.fazenda.findFirst({
      where: {
        id,
        userId: req.user!.userId
      }
    });

    if (!fazenda) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Fazenda not found'
      });
      return;
    }

    await prisma.fazenda.delete({
      where: { id }
    });

    logger.info(`Fazenda deleted: ${id} by user ${req.user!.userId}`);

    res.json({ success: true, message: 'Fazenda deleted successfully' });
  } catch (error: any) {
    logger.error('Error deleting fazenda:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export { router as fazendaRoutes };

