import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { generatePDFReport } from '../services/pdfService';
import prisma from '../config/database';

const router = Router();

/**
 * GET /api/ensaios/:id/relatorio
 * Generate and download PDF report
 */
router.get('/:id/relatorio', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Verify ownership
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
        localizacao: true
      }
    });

    if (!ensaio) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Ensaio not found'
      });
      return;
    }

    // Generate PDF
    const pdfBuffer = await generatePDFReport(ensaio, req.user!.userId);

    // Set headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ensaio-${ensaio.nome.replace(/[^a-z0-9]/gi, '_')}-${new Date().toISOString().split('T')[0]}.pdf"`
    );

    // Send PDF
    res.send(pdfBuffer);
  } catch (error: any) {
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
    return;
  }
});

export { router as relatorioRoutes };

