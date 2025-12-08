import PDFDocument from 'pdfkit';
import prisma from '../config/database';
import { getTrialKPIs } from './kpiService';
import { uploadReport, getSignedDownloadUrl } from './storageService';
import { logger } from '../utils/logger';

interface EnsaioData {
  id: string;
  nome: string;
  cultura: string;
  safra: string;
  responsavel: string | null;
  status: string;
  fazenda?: any;
  tratamento?: any;
  produtividade?: any;
  analiseSolo?: any;
  localizacao?: any;
}

/**
 * Generate PDF report for a trial
 */
export async function generatePDFReport(
  ensaio: EnsaioData,
  userId: string
): Promise<Buffer> {
  return new Promise(async (resolve, reject) => {
    try {
      // Get report configuration
      const config = await prisma.configuracaoRelatorio.findFirst({
        where: {
          userId,
          fazendaId: ensaio.fazenda?.id || null
        },
        include: {
          fazenda: true
        }
      });

      // Get KPIs
      const kpis = await getTrialKPIs(ensaio.id);

      // Create PDF document
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 50, bottom: 50, left: 50, right: 50 }
      });

      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(buffers);
        resolve(pdfBuffer);
      });
      doc.on('error', reject);

      // Header
      await addHeader(doc, config);

      // Title
      doc.fontSize(20).font('Helvetica-Bold');
      doc.text(ensaio.nome, { align: 'center' });
      doc.moveDown();

      // Basic Information
      doc.fontSize(12).font('Helvetica');
      doc.text(`Cultura: ${ensaio.cultura} | Safra: ${ensaio.safra}`);
      if (ensaio.fazenda) {
        doc.text(`Fazenda: ${ensaio.fazenda.nome}`);
      }
      if (ensaio.responsavel) {
        doc.text(`Responsável: ${ensaio.responsavel}`);
      }
      doc.text(`Status: ${ensaio.status}`);
      doc.text(`Data do Relatório: ${new Date().toLocaleDateString('pt-BR')}`);
      doc.moveDown();

      // Treatment Protocol
      if (ensaio.tratamento) {
        doc.fontSize(16).font('Helvetica-Bold');
        doc.text('Protocolo de Tratamento');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(`Produto: ${ensaio.tratamento.produto}`);
        if (ensaio.tratamento.lote) {
          doc.text(`Lote: ${ensaio.tratamento.lote}`);
        }
        doc.text(`Dose: ${ensaio.tratamento.dose} ${ensaio.tratamento.unidade}`);
        if (ensaio.tratamento.metodo) {
          doc.text(`Método: ${ensaio.tratamento.metodo}`);
        }
        if (ensaio.tratamento.equipamento) {
          doc.text(`Equipamento: ${ensaio.tratamento.equipamento}`);
        }
        doc.text(
          `Data de Aplicação: ${new Date(ensaio.tratamento.dataAplicacao).toLocaleDateString('pt-BR')}`
        );
        doc.moveDown();
      }

      // Productivity Comparison
      if (ensaio.produtividade) {
        doc.fontSize(16).font('Helvetica-Bold');
        doc.text('Comparação de Produtividade');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(
          `Tratamento: ${ensaio.produtividade.tratamentoMedia.toFixed(1)} ${ensaio.produtividade.unidade}`
        );
        doc.text(
          `Controle: ${ensaio.produtividade.controleMedia.toFixed(1)} ${ensaio.produtividade.unidade}`
        );
        doc.font('Helvetica-Bold');
        doc.text(
          `Ganho: +${ensaio.produtividade.delta.toFixed(1)} ${ensaio.produtividade.unidade} (${ensaio.produtividade.deltaPct.toFixed(1)}%)`
        );
        doc.font('Helvetica');

        if (ensaio.produtividade.ic95Low && ensaio.produtividade.ic95High) {
          doc.text(
            `Intervalo de Confiança (95%): ${ensaio.produtividade.ic95Low} - ${ensaio.produtividade.ic95High} ${ensaio.produtividade.unidade}`
          );
        }
        if (ensaio.produtividade.fonte) {
          doc.text(`Fonte: ${ensaio.produtividade.fonte}`);
        }
        doc.moveDown();
      }

      // ROI Analysis
      if (kpis.roi) {
        doc.fontSize(16).font('Helvetica-Bold');
        doc.text('Análise Financeira e ROI');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(`Preço da Saca: R$ ${kpis.roi.precoSaca.toFixed(2)}`);
        doc.text(`Custo do Tratamento: R$ ${kpis.roi.custoTratamento.toFixed(2)}`);
        doc.text(`Retorno Bruto: R$ ${kpis.roi.retornoBruto.toFixed(2)}`);
        doc.font('Helvetica-Bold');
        doc.text(`Lucro Líquido: R$ ${kpis.roi.lucroLiquido.toFixed(2)}`);
        doc.text(`ROI: ${kpis.roi.roiPercentual.toFixed(1)}%`);
        doc.font('Helvetica');
        doc.moveDown();
      }

      // Soil Analysis
      if (ensaio.analiseSolo) {
        doc.fontSize(16).font('Helvetica-Bold');
        doc.text('Análise Química do Solo');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        const solo = ensaio.analiseSolo;

        if (solo.phBaseline && solo.phPos) {
          doc.text(`pH: ${solo.phBaseline} → ${solo.phPos}`);
        }
        if (solo.moBaseline && solo.moPos) {
          doc.text(`Matéria Orgânica: ${solo.moBaseline}% → ${solo.moPos}%`);
        }
        if (solo.pBaseline && solo.pPos) {
          doc.text(`Fósforo: ${solo.pBaseline} → ${solo.pPos} mg/dm³`);
        }
        if (solo.kBaseline && solo.kPos) {
          doc.text(`Potássio: ${solo.kBaseline} → ${solo.kPos} mg/dm³`);
        }
        if (solo.caBaseline && solo.caPos) {
          doc.text(`Cálcio: ${solo.caBaseline} → ${solo.caPos} cmolc/dm³`);
        }
        if (solo.mgBaseline && solo.mgPos) {
          doc.text(`Magnésio: ${solo.mgBaseline} → ${solo.mgPos} cmolc/dm³`);
        }
        doc.moveDown();
      }

      // Location
      if (ensaio.localizacao) {
        doc.fontSize(16).font('Helvetica-Bold');
        doc.text('Localização');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(
          `Coordenadas: ${ensaio.localizacao.latitude}, ${ensaio.localizacao.longitude}`
        );
        doc.text(`Área: ${ensaio.localizacao.areaHectares} hectares`);
        if (ensaio.localizacao.altitude) {
          doc.text(`Altitude: ${ensaio.localizacao.altitude} metros`);
        }
        if (ensaio.localizacao.tipoSolo) {
          doc.text(`Tipo de Solo: ${ensaio.localizacao.tipoSolo}`);
        }
        doc.moveDown();
      }

      // Footer
      addFooter(doc, config);

      // Finalize PDF
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Add header to PDF
 */
async function addHeader(doc: any, config: any): Promise<void> {
  // Header background
  doc.rect(0, 0, doc.page.width, 80).fill('#2F8B55'); // Green color

  // Logo if configured
  if (config?.incluirLogo && config?.fazenda?.logoUrl) {
    try {
      // In production, you'd fetch and add the logo image
      // For now, we'll just add text
    } catch (error) {
      // Logo loading failed, continue without it
    }
  }

  // Title
  doc.fillColor('white');
  doc.fontSize(24).font('Helvetica-Bold');
  doc.text('Solo Vivo', 50, 20);
  doc.fontSize(10).font('Helvetica');
  doc.text('Relatório de Ensaio Agronômico', 50, 50);

  // Reset color
  doc.fillColor('black');
  doc.moveDown(3);
}

/**
 * Add footer to PDF
 */
function addFooter(doc: any, config: any): void {
  const pageCount = doc.bufferedPageRange().count;

  for (let i = 0; i < pageCount; i++) {
    doc.switchToPage(i);

    const footerText = config?.incluirRodapeCustomizado && config?.textoRodape
      ? config.textoRodape
      : 'Solo Vivo - Plataforma de Gestão de Ensaios Agronômicos';

    doc.fontSize(8).font('Helvetica');
    doc.text(footerText, doc.page.width / 2, doc.page.height - 30, {
      align: 'center'
    });
    doc.text(
      `Página ${i + 1} de ${pageCount}`,
      doc.page.width - 50,
      doc.page.height - 30,
      { align: 'right' }
    );
  }
}

/**
 * Generate PDF report and upload to S3
 * Returns the URL to the stored report
 */
export async function generateAndStoreReport(
  ensaioId: string,
  userId: string
): Promise<{ url: string; signedUrl: string; reportId: string } | null> {
  try {
    // Fetch complete ensaio data
    const ensaio = await prisma.ensaio.findFirst({
      where: {
        id: ensaioId,
        userId,
      },
      include: {
        fazenda: true,
        tratamento: true,
        produtividade: true,
        analiseSolo: true,
        localizacao: true,
      },
    });

    if (!ensaio) {
      logger.error('Ensaio not found for PDF generation', { ensaioId });
      return null;
    }

    // Generate PDF buffer
    const pdfBuffer = await generatePDFReport(ensaio, userId);

    // Upload to S3
    const uploadResult = await uploadReport(pdfBuffer, ensaioId, ensaio.nome);

    if (!uploadResult.success || !uploadResult.key || !uploadResult.url) {
      logger.error('Failed to upload PDF to S3', { error: uploadResult.error });
      return null;
    }

    // Save report record to database
    const report = await prisma.relatorio.create({
      data: {
        ensaioId,
        userId,
        nome: `Relatório - ${ensaio.nome}`,
        s3Key: uploadResult.key,
        s3Url: uploadResult.url,
        tamanho: pdfBuffer.length,
      },
    });

    // Generate signed URL for download
    const signedUrl = await getSignedDownloadUrl(uploadResult.key, 86400); // 24 hours

    logger.info('PDF report generated and stored', {
      reportId: report.id,
      ensaioId,
      s3Key: uploadResult.key,
    });

    return {
      url: uploadResult.url,
      signedUrl: signedUrl || uploadResult.url,
      reportId: report.id,
    };
  } catch (error: any) {
    logger.error('Error generating and storing report:', error);
    return null;
  }
}

/**
 * Get all reports for an ensaio
 */
export async function getEnsaioReports(
  ensaioId: string,
  userId: string
): Promise<any[]> {
  const reports = await prisma.relatorio.findMany({
    where: {
      ensaioId,
      userId,
    },
    orderBy: { createdAt: 'desc' },
  });

  // Generate signed URLs
  return Promise.all(
    reports.map(async (report) => ({
      ...report,
      downloadUrl: await getSignedDownloadUrl(report.s3Key, 3600),
    }))
  );
}

/**
 * Delete a report
 */
export async function deleteReport(
  reportId: string,
  userId: string
): Promise<boolean> {
  const report = await prisma.relatorio.findFirst({
    where: {
      id: reportId,
      userId,
    },
  });

  if (!report) {
    return false;
  }

  // Import deleteFile here to avoid circular dependency
  const { deleteFile } = await import('./storageService');
  await deleteFile(report.s3Key);

  await prisma.relatorio.delete({
    where: { id: reportId },
  });

  return true;
}

