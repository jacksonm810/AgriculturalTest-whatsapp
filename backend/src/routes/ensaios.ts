import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { logger } from '../utils/logger';
import { EnsaioStatus } from '@prisma/client';

const router = Router();

// Valid status values for validation
const VALID_STATUSES: EnsaioStatus[] = ['EM_ANDAMENTO', 'CONCLUIDO', 'CANCELADO', 'RASCUNHO'];

/**
 * GET /api/ensaios
 * List all trials for authenticated user
 */
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { status, cultura, safra, search } = req.query;

    const where: any = {
      userId: req.user!.userId
    };

    if (status) {
      // Normalize status: convert spaces to underscores, remove accents, uppercase
      const normalizedStatus = (status as string)
        .toUpperCase()
        .replace(/\s+/g, '_')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      
      // Validate against enum values
      const validStatuses = ['EM_ANDAMENTO', 'CONCLUIDO', 'CANCELADO', 'RASCUNHO'];
      if (validStatuses.includes(normalizedStatus)) {
        where.status = normalizedStatus as any;
      } else {
        logger.warn(`Invalid status value received: ${status}, normalized to: ${normalizedStatus}`);
        // Don't filter by status if invalid
      }
    }
    if (cultura) {
      where.cultura = { contains: cultura as string, mode: 'insensitive' };
    }
    if (safra) {
      where.safra = safra;
    }
    if (search) {
      where.OR = [
        { nome: { contains: search as string, mode: 'insensitive' } },
        { cultura: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const ensaios = await prisma.ensaio.findMany({
      where,
      include: {
        fazenda: {
          select: {
            id: true,
            nome: true
          }
        },
        tratamento: {
          select: {
            produto: true,
            dose: true
          }
        },
        produtividade: {
          select: {
            tratamentoMedia: true,
            controleMedia: true,
            delta: true,
            deltaPct: true
          }
        }
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    res.json({
      data: ensaios,
      count: ensaios.length
    });
  } catch (error: any) {
    logger.error('Error fetching ensaios:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/ensaios/:id
 * Get trial details
 */
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const ensaio = await prisma.ensaio.findFirst({
      where: {
        id,
        userId: req.user!.userId
      },
      include: {
        fazenda: true,
        tratamento: true,
        produtividade: true,
        analiseSolo: true,
        localizacao: true,
        parcelas: true,
        eventos: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 50
        }
      }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    res.json({ data: ensaio });
  } catch (error: any) {
    logger.error('Error fetching ensaio:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/ensaios/:id/eventos
 * Get trial events/history
 */
router.get('/:id/eventos', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { limit = 50, offset = 0 } = req.query;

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

    const eventos = await prisma.ensaioEvento.findMany({
      where: { ensaioId: id },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
      skip: parseInt(offset as string)
    });

    res.json({
      data: eventos,
      count: eventos.length
    });
  } catch (error: any) {
    logger.error('Error fetching eventos:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/ensaios
 * Create a new trial
 */
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { nome, cultura, safra, fazendaId, responsavel, status } = req.body;

    // Validate required fields
    if (!nome || !cultura || !safra) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Nome, cultura, and safra are required fields'
      });
      return;
    }

    // Validate status if provided
    let ensaioStatus: EnsaioStatus = 'RASCUNHO';
    if (status) {
      const normalizedStatus = (status as string)
        .toUpperCase()
        .replace(/\s+/g, '_')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') as EnsaioStatus;
      
      if (VALID_STATUSES.includes(normalizedStatus)) {
        ensaioStatus = normalizedStatus;
      }
    }

    // Verify fazenda ownership if provided
    if (fazendaId) {
      const fazenda = await prisma.fazenda.findFirst({
        where: {
          id: fazendaId,
          userId: req.user!.userId
        }
      });
      if (!fazenda) {
        res.status(404).json({
          error: 'Not Found',
          message: 'Fazenda not found or does not belong to user'
        });
        return;
      }
    }

    const ensaio = await prisma.ensaio.create({
      data: {
        userId: req.user!.userId,
        nome,
        cultura,
        safra,
        fazendaId: fazendaId || null,
        responsavel: responsavel || null,
        status: ensaioStatus
      },
      include: {
        fazenda: {
          select: { id: true, nome: true }
        }
      }
    });

    // Create event
    await prisma.ensaioEvento.create({
      data: {
        ensaioId: ensaio.id,
        tipo: 'CRIADO',
        titulo: 'Ensaio criado',
        descricao: `Ensaio "${nome}" criado via aplicação web`
      }
    });

    logger.info(`Ensaio created: ${ensaio.id} by user ${req.user!.userId}`);

    res.status(201).json({ data: ensaio });
  } catch (error: any) {
    logger.error('Error creating ensaio:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * PUT /api/ensaios/:id
 * Update a trial
 */
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { nome, cultura, safra, fazendaId, responsavel, status } = req.body;

    // Verify ownership
    const existingEnsaio = await prisma.ensaio.findFirst({
      where: {
        id,
        userId: req.user!.userId
      }
    });

    if (!existingEnsaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    // Build update data
    const updateData: any = {};
    if (nome !== undefined) updateData.nome = nome;
    if (cultura !== undefined) updateData.cultura = cultura;
    if (safra !== undefined) updateData.safra = safra;
    if (responsavel !== undefined) updateData.responsavel = responsavel;
    if (fazendaId !== undefined) {
      // Verify fazenda ownership if provided
      if (fazendaId) {
        const fazenda = await prisma.fazenda.findFirst({
          where: {
            id: fazendaId,
            userId: req.user!.userId
          }
        });
        if (!fazenda) {
          res.status(404).json({
            error: 'Not Found',
            message: 'Fazenda not found or does not belong to user'
          });
          return;
        }
      }
      updateData.fazendaId = fazendaId || null;
    }

    if (status !== undefined) {
      const normalizedStatus = (status as string)
        .toUpperCase()
        .replace(/\s+/g, '_')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') as EnsaioStatus;
      
      if (VALID_STATUSES.includes(normalizedStatus)) {
        updateData.status = normalizedStatus;
      }
    }

    const ensaio = await prisma.ensaio.update({
      where: { id },
      data: updateData,
      include: {
        fazenda: { select: { id: true, nome: true } },
        tratamento: true,
        produtividade: true,
        analiseSolo: true,
        localizacao: true
      }
    });

    // Create update event
    await prisma.ensaioEvento.create({
      data: {
        ensaioId: ensaio.id,
        tipo: 'ATUALIZADO',
        titulo: 'Ensaio atualizado',
        descricao: `Campos atualizados: ${Object.keys(updateData).join(', ')}`
      }
    });

    logger.info(`Ensaio updated: ${ensaio.id} by user ${req.user!.userId}`);

    res.json({ data: ensaio });
  } catch (error: any) {
    logger.error('Error updating ensaio:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * DELETE /api/ensaios/:id
 * Delete a trial
 */
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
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

    // Delete ensaio (cascades to related records due to schema)
    await prisma.ensaio.delete({
      where: { id }
    });

    logger.info(`Ensaio deleted: ${id} by user ${req.user!.userId}`);

    res.json({ success: true, message: 'Ensaio deleted successfully' });
  } catch (error: any) {
    logger.error('Error deleting ensaio:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/ensaios/:id/tratamento
 * Add or update treatment protocol
 */
router.post('/:id/tratamento', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { produto, lote, dose, unidade, metodo, equipamento, dataAplicacao, observacoes } = req.body;

    // Verify ownership
    const ensaio = await prisma.ensaio.findFirst({
      where: { id, userId: req.user!.userId }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    if (!produto || dose === undefined) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Produto and dose are required'
      });
      return;
    }

    const tratamento = await prisma.tratamento.upsert({
      where: { ensaioId: id },
      create: {
        ensaioId: id,
        produto,
        lote,
        dose: parseFloat(dose),
        unidade: unidade || 'L/ha',
        metodo,
        equipamento,
        dataAplicacao: dataAplicacao ? new Date(dataAplicacao) : new Date(),
        observacoes
      },
      update: {
        produto,
        lote,
        dose: parseFloat(dose),
        unidade: unidade || 'L/ha',
        metodo,
        equipamento,
        dataAplicacao: dataAplicacao ? new Date(dataAplicacao) : undefined,
        observacoes
      }
    });

    // Update ensaio status if still in draft
    if (ensaio.status === 'RASCUNHO') {
      await prisma.ensaio.update({
        where: { id },
        data: { status: 'EM_ANDAMENTO' }
      });
    }

    // Create event
    await prisma.ensaioEvento.create({
      data: {
        ensaioId: id,
        tipo: 'TRATAMENTO_ADICIONADO',
        titulo: 'Tratamento registrado',
        descricao: `Produto: ${produto}, Dose: ${dose} ${unidade || 'L/ha'}`
      }
    });

    res.json({ data: tratamento });
  } catch (error: any) {
    logger.error('Error adding tratamento:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/ensaios/:id/produtividade
 * Add or update productivity data
 */
router.post('/:id/produtividade', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { tratamentoMedia, controleMedia, unidade, ic95Low, ic95High, fonte, dataColeta, observacoes } = req.body;

    // Verify ownership
    const ensaio = await prisma.ensaio.findFirst({
      where: { id, userId: req.user!.userId }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    if (tratamentoMedia === undefined || controleMedia === undefined) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'tratamentoMedia and controleMedia are required'
      });
      return;
    }

    const tratMedia = parseFloat(tratamentoMedia);
    const contMedia = parseFloat(controleMedia);
    const delta = tratMedia - contMedia;
    const deltaPct = contMedia > 0 ? (delta / contMedia) * 100 : 0;

    const produtividade = await prisma.produtividade.upsert({
      where: { ensaioId: id },
      create: {
        ensaioId: id,
        tratamentoMedia: tratMedia,
        controleMedia: contMedia,
        unidade: unidade || 'kg/ha',
        delta,
        deltaPct,
        ic95Low: ic95Low ? parseFloat(ic95Low) : null,
        ic95High: ic95High ? parseFloat(ic95High) : null,
        fonte,
        dataColeta: dataColeta ? new Date(dataColeta) : new Date(),
        observacoes
      },
      update: {
        tratamentoMedia: tratMedia,
        controleMedia: contMedia,
        unidade: unidade || 'kg/ha',
        delta,
        deltaPct,
        ic95Low: ic95Low ? parseFloat(ic95Low) : null,
        ic95High: ic95High ? parseFloat(ic95High) : null,
        fonte,
        dataColeta: dataColeta ? new Date(dataColeta) : undefined,
        observacoes
      }
    });

    // Create event
    await prisma.ensaioEvento.create({
      data: {
        ensaioId: id,
        tipo: 'PRODUTIVIDADE_REGISTRADA',
        titulo: 'Produtividade registrada',
        descricao: `Ganho: +${delta.toFixed(1)} ${unidade || 'kg/ha'} (${deltaPct.toFixed(1)}%)`
      }
    });

    res.json({ data: produtividade });
  } catch (error: any) {
    logger.error('Error adding produtividade:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/ensaios/:id/analise-solo
 * Add or update soil analysis
 */
router.post('/:id/analise-solo', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { 
      phBaseline, phPos, moBaseline, moPos, 
      pBaseline, pPos, kBaseline, kPos,
      caBaseline, caPos, mgBaseline, mgPos,
      dataAnalise, laboratorio, observacoes 
    } = req.body;

    // Verify ownership
    const ensaio = await prisma.ensaio.findFirst({
      where: { id, userId: req.user!.userId }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    const analiseSolo = await prisma.analiseSolo.upsert({
      where: { ensaioId: id },
      create: {
        ensaioId: id,
        phBaseline: phBaseline ? parseFloat(phBaseline) : null,
        phPos: phPos ? parseFloat(phPos) : null,
        moBaseline: moBaseline ? parseFloat(moBaseline) : null,
        moPos: moPos ? parseFloat(moPos) : null,
        pBaseline: pBaseline ? parseFloat(pBaseline) : null,
        pPos: pPos ? parseFloat(pPos) : null,
        kBaseline: kBaseline ? parseFloat(kBaseline) : null,
        kPos: kPos ? parseFloat(kPos) : null,
        caBaseline: caBaseline ? parseFloat(caBaseline) : null,
        caPos: caPos ? parseFloat(caPos) : null,
        mgBaseline: mgBaseline ? parseFloat(mgBaseline) : null,
        mgPos: mgPos ? parseFloat(mgPos) : null,
        dataAnalise: dataAnalise ? new Date(dataAnalise) : new Date(),
        laboratorio,
        observacoes
      },
      update: {
        phBaseline: phBaseline !== undefined ? (phBaseline ? parseFloat(phBaseline) : null) : undefined,
        phPos: phPos !== undefined ? (phPos ? parseFloat(phPos) : null) : undefined,
        moBaseline: moBaseline !== undefined ? (moBaseline ? parseFloat(moBaseline) : null) : undefined,
        moPos: moPos !== undefined ? (moPos ? parseFloat(moPos) : null) : undefined,
        pBaseline: pBaseline !== undefined ? (pBaseline ? parseFloat(pBaseline) : null) : undefined,
        pPos: pPos !== undefined ? (pPos ? parseFloat(pPos) : null) : undefined,
        kBaseline: kBaseline !== undefined ? (kBaseline ? parseFloat(kBaseline) : null) : undefined,
        kPos: kPos !== undefined ? (kPos ? parseFloat(kPos) : null) : undefined,
        caBaseline: caBaseline !== undefined ? (caBaseline ? parseFloat(caBaseline) : null) : undefined,
        caPos: caPos !== undefined ? (caPos ? parseFloat(caPos) : null) : undefined,
        mgBaseline: mgBaseline !== undefined ? (mgBaseline ? parseFloat(mgBaseline) : null) : undefined,
        mgPos: mgPos !== undefined ? (mgPos ? parseFloat(mgPos) : null) : undefined,
        dataAnalise: dataAnalise ? new Date(dataAnalise) : undefined,
        laboratorio,
        observacoes
      }
    });

    // Create event
    await prisma.ensaioEvento.create({
      data: {
        ensaioId: id,
        tipo: 'SOLO_ANALISADO',
        titulo: 'Análise de solo registrada',
        descricao: laboratorio ? `Laboratório: ${laboratorio}` : 'Dados de solo atualizados'
      }
    });

    res.json({ data: analiseSolo });
  } catch (error: any) {
    logger.error('Error adding analise solo:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/ensaios/:id/localizacao
 * Add or update location
 */
router.post('/:id/localizacao', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { latitude, longitude, areaHectares, altitude, tipoSolo, coordenadas } = req.body;

    // Verify ownership
    const ensaio = await prisma.ensaio.findFirst({
      where: { id, userId: req.user!.userId }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    if (latitude === undefined || longitude === undefined) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'latitude and longitude are required'
      });
      return;
    }

    const localizacao = await prisma.localizacao.upsert({
      where: { ensaioId: id },
      create: {
        ensaioId: id,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        areaHectares: areaHectares ? parseFloat(areaHectares) : 0,
        altitude: altitude ? parseFloat(altitude) : null,
        tipoSolo,
        coordenadas
      },
      update: {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        areaHectares: areaHectares ? parseFloat(areaHectares) : undefined,
        altitude: altitude ? parseFloat(altitude) : null,
        tipoSolo,
        coordenadas
      }
    });

    res.json({ data: localizacao });
  } catch (error: any) {
    logger.error('Error adding localizacao:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export { router as ensaioRoutes };

