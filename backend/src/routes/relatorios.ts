import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { 
  generatePDFReport, 
  generateAndStoreReport,
  getEnsaioReports,
  deleteReport 
} from '../services/pdfService';
import prisma from '../config/database';
import { logger } from '../utils/logger';

const router = Router();

/**
 * GET /api/ensaios/:id/relatorio
 * Generate and download PDF report directly (stream)
 */
router.get('/:id/relatorio', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { store } = req.query; // If ?store=true, save to S3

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

    // If store=true, generate and save to S3, return URL
    if (store === 'true') {
      const result = await generateAndStoreReport(id, req.user!.userId);
      
      if (!result) {
        res.status(500).json({
          error: 'Failed to generate report',
          message: 'Could not generate and store PDF report'
        });
        return;
      }

      res.json({
        data: {
          reportId: result.reportId,
          url: result.url,
          downloadUrl: result.signedUrl,
        },
        message: 'Report generated and stored successfully'
      });
      return;
    }

    // Generate PDF for direct download
    const pdfBuffer = await generatePDFReport(ensaio, req.user!.userId);

    // Set headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ensaio-${ensaio.nome.replace(/[^a-z0-9]/gi, '_')}-${new Date().toISOString().split('T')[0]}.pdf"`
    );
    res.setHeader('Content-Length', pdfBuffer.length);

    // Send PDF
    res.send(pdfBuffer);
  } catch (error: any) {
    logger.error('Error generating report:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * POST /api/ensaios/:id/relatorio
 * Generate PDF and store in S3
 */
router.post('/:id/relatorio', async (req: AuthRequest, res: Response): Promise<void> => {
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

    // Generate and store report
    const result = await generateAndStoreReport(id, req.user!.userId);

    if (!result) {
      res.status(500).json({
        error: 'Failed to generate report',
        message: 'Could not generate and store PDF report'
      });
      return;
    }

    res.status(201).json({
      data: {
        reportId: result.reportId,
        url: result.url,
        downloadUrl: result.signedUrl,
      },
      message: 'Report generated and stored successfully'
    });
  } catch (error: any) {
    logger.error('Error generating report:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/ensaios/:id/relatorios
 * List all stored reports for an ensaio
 */
router.get('/:id/relatorios', async (req: AuthRequest, res: Response): Promise<void> => {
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

    const reports = await getEnsaioReports(id, req.user!.userId);

    res.json({
      data: reports,
      count: reports.length
    });
  } catch (error: any) {
    logger.error('Error fetching reports:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * DELETE /api/ensaios/:id/relatorios/:reportId
 * Delete a stored report
 */
router.delete('/:id/relatorios/:reportId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id, reportId } = req.params;

    // Verify ensaio ownership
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

    const success = await deleteReport(reportId, req.user!.userId);

    if (!success) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Report not found'
      });
      return;
    }

    res.json({
      success: true,
      message: 'Report deleted successfully'
    });
  } catch (error: any) {
    logger.error('Error deleting report:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export { router as relatorioRoutes };
