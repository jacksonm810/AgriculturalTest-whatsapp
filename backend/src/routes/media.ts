import { Router, Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';
import { 
  uploadFile, 
  getSignedDownloadUrl, 
  deleteFile, 
  S3_FOLDERS 
} from '../services/storageService';
import { MediaTipo } from '@prisma/client';

const router = Router();

/**
 * GET /api/media
 * List all media for the authenticated user
 */
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { ensaioId, tipo, limit = '50', offset = '0' } = req.query;

    const where: any = {
      userId: req.user!.userId,
    };

    if (ensaioId) {
      where.ensaioId = ensaioId;
    }

    if (tipo) {
      where.tipo = tipo as MediaTipo;
    }

    const [media, total] = await Promise.all([
      prisma.media.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
        include: {
          ensaio: {
            select: { id: true, nome: true },
          },
        },
      }),
      prisma.media.count({ where }),
    ]);

    res.json({
      data: media,
      count: total,
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
    });
  } catch (error: any) {
    logger.error('Error fetching media:', error);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
});

/**
 * GET /api/media/:id
 * Get a single media item with signed download URL
 */
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const media = await prisma.media.findFirst({
      where: {
        id,
        userId: req.user!.userId,
      },
      include: {
        ensaio: {
          select: { id: true, nome: true },
        },
      },
    });

    if (!media) {
      res.status(404).json({ error: 'Media not found' });
      return;
    }

    // Generate signed URL for download
    const downloadUrl = await getSignedDownloadUrl(media.s3Key, 3600); // 1 hour

    res.json({
      data: {
        ...media,
        downloadUrl,
      },
    });
  } catch (error: any) {
    logger.error('Error fetching media:', error);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
});

/**
 * POST /api/media/upload
 * Upload a new media file
 */
router.post('/upload', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // For file uploads, we expect the file to be base64 encoded in the body
    // In production, you'd use multer or similar middleware
    const { file, filename, tipo, ensaioId, descricao } = req.body;

    if (!file || !filename || !tipo) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'file, filename, and tipo are required',
      });
      return;
    }

    // Validate tipo
    const validTipos: MediaTipo[] = ['IMAGEM', 'DOCUMENTO', 'VIDEO', 'AUDIO'];
    if (!validTipos.includes(tipo as MediaTipo)) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'tipo must be one of: IMAGEM, DOCUMENTO, VIDEO, AUDIO',
      });
      return;
    }

    // Verify ensaio ownership if provided
    if (ensaioId) {
      const ensaio = await prisma.ensaio.findFirst({
        where: {
          id: ensaioId,
          userId: req.user!.userId,
        },
      });

      if (!ensaio) {
        res.status(404).json({ error: 'Ensaio not found' });
        return;
      }
    }

    // Decode base64 file
    const buffer = Buffer.from(file, 'base64');

    // Determine folder based on type
    const folderMap: Record<MediaTipo, string> = {
      IMAGEM: S3_FOLDERS.ENSAIO_IMAGES,
      DOCUMENTO: S3_FOLDERS.ENSAIO_DOCUMENTS,
      VIDEO: S3_FOLDERS.ENSAIO_IMAGES, // Store videos with images
      AUDIO: S3_FOLDERS.ENSAIO_DOCUMENTS, // Store audio with documents
    };

    const uploadResult = await uploadFile(
      buffer,
      folderMap[tipo as MediaTipo],
      filename,
      { userId: req.user!.userId }
    );

    if (!uploadResult.success) {
      res.status(500).json({
        error: 'Upload failed',
        message: uploadResult.error,
      });
      return;
    }

    // Save to database
    const media = await prisma.media.create({
      data: {
        userId: req.user!.userId,
        ensaioId: ensaioId || null,
        tipo: tipo as MediaTipo,
        nome: filename,
        s3Key: uploadResult.key!,
        s3Url: uploadResult.url!,
        contentType: getContentType(tipo as MediaTipo),
        tamanho: buffer.length,
        descricao,
      },
    });

    // Create event if linked to ensaio
    if (ensaioId) {
      await prisma.ensaioEvento.create({
        data: {
          ensaioId,
          tipo: 'MIDIA_ADICIONADA',
          titulo: 'Mídia adicionada',
          descricao: `Arquivo "${filename}" adicionado ao ensaio`,
        },
      });
    }

    res.status(201).json({ data: media });
  } catch (error: any) {
    logger.error('Error uploading media:', error);
    res.status(500).json({ error: 'Failed to upload media' });
  }
});

/**
 * PUT /api/media/:id
 * Update media metadata (link to ensaio, description)
 */
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { ensaioId, descricao } = req.body;

    // Verify ownership
    const existingMedia = await prisma.media.findFirst({
      where: {
        id,
        userId: req.user!.userId,
      },
    });

    if (!existingMedia) {
      res.status(404).json({ error: 'Media not found' });
      return;
    }

    // Verify ensaio ownership if provided
    if (ensaioId) {
      const ensaio = await prisma.ensaio.findFirst({
        where: {
          id: ensaioId,
          userId: req.user!.userId,
        },
      });

      if (!ensaio) {
        res.status(404).json({ error: 'Ensaio not found' });
        return;
      }
    }

    const updateData: any = {};
    if (ensaioId !== undefined) updateData.ensaioId = ensaioId || null;
    if (descricao !== undefined) updateData.descricao = descricao;

    const media = await prisma.media.update({
      where: { id },
      data: updateData,
    });

    res.json({ data: media });
  } catch (error: any) {
    logger.error('Error updating media:', error);
    res.status(500).json({ error: 'Failed to update media' });
  }
});

/**
 * DELETE /api/media/:id
 * Delete a media file
 */
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Verify ownership
    const media = await prisma.media.findFirst({
      where: {
        id,
        userId: req.user!.userId,
      },
    });

    if (!media) {
      res.status(404).json({ error: 'Media not found' });
      return;
    }

    // Delete from S3
    await deleteFile(media.s3Key);

    // Delete from database
    await prisma.media.delete({
      where: { id },
    });

    res.json({ success: true, message: 'Media deleted successfully' });
  } catch (error: any) {
    logger.error('Error deleting media:', error);
    res.status(500).json({ error: 'Failed to delete media' });
  }
});

/**
 * GET /api/ensaios/:ensaioId/media
 * List all media for a specific ensaio
 */
router.get('/ensaio/:ensaioId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { ensaioId } = req.params;

    // Verify ownership
    const ensaio = await prisma.ensaio.findFirst({
      where: {
        id: ensaioId,
        userId: req.user!.userId,
      },
    });

    if (!ensaio) {
      res.status(404).json({ error: 'Ensaio not found' });
      return;
    }

    const media = await prisma.media.findMany({
      where: { ensaioId },
      orderBy: { createdAt: 'desc' },
    });

    // Generate signed URLs for all media
    const mediaWithUrls = await Promise.all(
      media.map(async (m) => ({
        ...m,
        downloadUrl: await getSignedDownloadUrl(m.s3Key, 3600),
      }))
    );

    res.json({ data: mediaWithUrls, count: media.length });
  } catch (error: any) {
    logger.error('Error fetching ensaio media:', error);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
});

// Helper function
function getContentType(tipo: MediaTipo): string {
  const map: Record<MediaTipo, string> = {
    IMAGEM: 'image/jpeg',
    DOCUMENTO: 'application/pdf',
    VIDEO: 'video/mp4',
    AUDIO: 'audio/mpeg',
  };
  return map[tipo];
}

export { router as mediaRoutes };

