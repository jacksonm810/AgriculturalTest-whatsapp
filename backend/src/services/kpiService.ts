import prisma from '../config/database';
import { logger } from '../utils/logger';

export interface TrialKPIs {
  produtividade: {
    tratamento: number;
    controle: number;
    delta: number;
    deltaPct: number;
    ic95?: {
      low: number;
      high: number;
    };
  };
  roi?: {
    precoSaca: number;
    custoTratamento: number;
    retornoBruto: number;
    lucroLiquido: number;
    roiPercentual: number;
  };
  solo?: {
    phVariacao: number;
    moVariacao: number;
    pVariacao: number;
    kVariacao: number;
    caVariacao: number;
    mgVariacao: number;
  };
}

/**
 * Calculate KPIs for a trial and persist ROI calculations.
 */
export async function calculateKPIs(ensaioId: string): Promise<void> {
  try {
    const ensaio = await prisma.ensaio.findUnique({
      where: { id: ensaioId },
      include: {
        produtividade: true
      }
    });

    if (!ensaio || !ensaio.produtividade) {
      return;
    }

    const produtividade = ensaio.produtividade;

    // Basic ROI calculation placeholder
    const precoSaca = 1; // You can replace with real price per sack
    const custoTratamento = 0; // Replace with real treatment cost

    const ganhoPorHa = produtividade.delta * precoSaca;
    const retornoBruto = ganhoPorHa;
    const lucroLiquido = retornoBruto - custoTratamento;
    const roiPercentual =
      custoTratamento > 0 ? (lucroLiquido / custoTratamento) * 100 : 0;

    const roiData = {
      precoSaca,
      custoTratamento,
      retornoBruto,
      lucroLiquido,
      roiPercentual
    };

    const existingROI = await prisma.roiCalculo.findUnique({
      where: { ensaioId }
    });

    if (existingROI) {
      await prisma.roiCalculo.update({
        where: { ensaioId },
        data: roiData
      });
    } else {
      await prisma.roiCalculo.create({
        data: {
          ensaioId,
          ...roiData
        }
      });
    }
  } catch (error) {
    logger.error(`Error calculating ROI for ensaio ${ensaioId}:`, error);
    throw error;
  }
}

/**
 * Get all KPIs for a trial.
 */
export async function getTrialKPIs(ensaioId: string): Promise<TrialKPIs> {
  const ensaio = await prisma.ensaio.findUnique({
    where: { id: ensaioId },
    include: {
      produtividade: true,
      analiseSolo: true
    }
  });

  if (!ensaio) {
    throw new Error('Ensaio not found');
  }

  const kpis: TrialKPIs = {
    produtividade: {
      tratamento: ensaio.produtividade?.tratamentoMedia || 0,
      controle: ensaio.produtividade?.controleMedia || 0,
      delta: ensaio.produtividade?.delta || 0,
      deltaPct: ensaio.produtividade?.deltaPct || 0,
      ic95:
        ensaio.produtividade?.ic95Low && ensaio.produtividade?.ic95High
          ? {
              low: ensaio.produtividade.ic95Low,
              high: ensaio.produtividade.ic95High
            }
          : undefined
    }
  };

  // Add ROI if calculated
  const roi = await prisma.roiCalculo.findUnique({
    where: { ensaioId }
  });

  if (roi) {
    kpis.roi = {
      precoSaca: roi.precoSaca,
      custoTratamento: roi.custoTratamento,
      retornoBruto: roi.retornoBruto,
      lucroLiquido: roi.lucroLiquido,
      roiPercentual: roi.roiPercentual
    };
  }

  // Add soil analysis variations if available
  if (ensaio.analiseSolo) {
    const solo = ensaio.analiseSolo;
    kpis.solo = {
      phVariacao:
        solo.phPos && solo.phBaseline
          ? ((solo.phPos - solo.phBaseline) / solo.phBaseline) * 100
          : 0,
      moVariacao:
        solo.moPos && solo.moBaseline
          ? ((solo.moPos - solo.moBaseline) / solo.moBaseline) * 100
          : 0,
      pVariacao:
        solo.pPos && solo.pBaseline
          ? ((solo.pPos - solo.pBaseline) / solo.pBaseline) * 100
          : 0,
      kVariacao:
        solo.kPos && solo.kBaseline
          ? ((solo.kPos - solo.kBaseline) / solo.kBaseline) * 100
          : 0,
      caVariacao:
        solo.caPos && solo.caBaseline
          ? ((solo.caPos - solo.caBaseline) / solo.caBaseline) * 100
          : 0,
      mgVariacao:
        solo.mgPos && solo.mgBaseline
          ? ((solo.mgPos - solo.mgBaseline) / solo.mgBaseline) * 100
          : 0
    };
  }

  return kpis;
}


