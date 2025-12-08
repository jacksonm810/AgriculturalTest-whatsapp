import { Router, Response } from 'express';
import prisma from '../config/database';
import { AuthRequest, authenticate } from '../middleware/auth';
import { logger } from '../utils/logger';
import { z } from 'zod';

const router = Router();

// Validation schemas
const updateProfileSchema = z.object({
  nome: z.string().min(2).max(100).optional(),
  telefone: z.string().min(10).max(20).optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

/**
 * GET /api/profile
 * Get current user's profile
 */
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const profile = await prisma.profile.findUnique({
      where: { id: req.user.id },
      include: {
        userRoles: true,
      }
    });

    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    res.json({
      data: {
        id: profile.id,
        userId: profile.userId,
        nome: profile.nome,
        email: profile.email,
        telefone: profile.telefone,
        telefoneVerificado: profile.telefoneVerificado,
        avatarUrl: profile.avatarUrl,
        roles: profile.userRoles.map(r => r.role),
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      }
    });
  } catch (error: any) {
    logger.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

/**
 * PUT /api/profile
 * Update current user's profile
 */
router.put('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const validation = updateProfileSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({ 
        error: 'Validation error', 
        details: validation.error.errors 
      });
      return;
    }

    const { nome, telefone, avatarUrl } = validation.data;

    // Normalize phone number if provided
    let normalizedPhone = telefone;
    if (telefone) {
      // Remove all non-digit characters
      normalizedPhone = telefone.replace(/[^\d]/g, '');
      
      // Add country code if not present (assume Brazil +55)
      if (normalizedPhone.length === 11) {
        normalizedPhone = `55${normalizedPhone}`;
      } else if (normalizedPhone.length === 10) {
        normalizedPhone = `55${normalizedPhone}`;
      }
      
      // Check if phone is already registered to another user
      const existingProfile = await prisma.profile.findFirst({
        where: {
          telefone: normalizedPhone,
          id: { not: req.user.id }
        }
      });

      if (existingProfile) {
        res.status(400).json({ 
          error: 'Phone number already registered',
          message: 'Este número de telefone já está cadastrado para outro usuário.'
        });
        return;
      }
    }

    const updateData: any = {};
    if (nome !== undefined) updateData.nome = nome;
    if (normalizedPhone !== undefined) {
      updateData.telefone = normalizedPhone;
      // Reset verification when phone changes
      if (normalizedPhone) {
        updateData.telefoneVerificado = false;
      }
    }
    if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;

    const updatedProfile = await prisma.profile.update({
      where: { id: req.user.id },
      data: updateData,
    });

    logger.info(`Profile updated for user ${req.user.userId}`, { 
      fields: Object.keys(updateData) 
    });

    res.json({
      data: {
        id: updatedProfile.id,
        userId: updatedProfile.userId,
        nome: updatedProfile.nome,
        email: updatedProfile.email,
        telefone: updatedProfile.telefone,
        telefoneVerificado: updatedProfile.telefoneVerificado,
        avatarUrl: updatedProfile.avatarUrl,
        updatedAt: updatedProfile.updatedAt,
      },
      message: 'Profile updated successfully'
    });
  } catch (error: any) {
    logger.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

/**
 * POST /api/profile/verify-phone
 * Send verification code to phone (placeholder for actual SMS/WhatsApp verification)
 */
router.post('/verify-phone', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const profile = await prisma.profile.findUnique({
      where: { id: req.user.id }
    });

    if (!profile?.telefone) {
      res.status(400).json({ 
        error: 'No phone number',
        message: 'Adicione um número de telefone primeiro.' 
      });
      return;
    }

    // In a real implementation, you would:
    // 1. Generate a verification code
    // 2. Send it via SMS or WhatsApp
    // 3. Store the code for verification
    
    // For now, we'll auto-verify (development mode)
    if (process.env.NODE_ENV !== 'production') {
      await prisma.profile.update({
        where: { id: req.user.id },
        data: { telefoneVerificado: true }
      });

      res.json({
        message: 'Phone verified (development mode)',
        verified: true
      });
      return;
    }

    // TODO: Implement actual verification
    res.json({
      message: 'Verification code sent to your phone',
      verified: false
    });
  } catch (error: any) {
    logger.error('Error verifying phone:', error);
    res.status(500).json({ error: 'Failed to send verification' });
  }
});

/**
 * GET /api/profile/whatsapp-messages
 * Get user's WhatsApp message history
 */
router.get('/whatsapp-messages', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const offset = parseInt(req.query.offset as string) || 0;

    const [messages, total] = await Promise.all([
      prisma.whatsAppMessage.findMany({
        where: { userId: req.user.userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
        include: {
          ensaio: {
            select: { id: true, nome: true }
          }
        }
      }),
      prisma.whatsAppMessage.count({
        where: { userId: req.user.userId }
      })
    ]);

    res.json({
      data: messages.map(m => ({
        id: m.id,
        fromNumber: m.fromNumber,
        messageType: m.messageType,
        text: m.text,
        command: m.command,
        processed: m.processed,
        ensaio: m.ensaio,
        createdAt: m.createdAt,
      })),
      count: total,
      limit,
      offset
    });
  } catch (error: any) {
    logger.error('Error fetching WhatsApp messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

export { router as profileRoutes };

