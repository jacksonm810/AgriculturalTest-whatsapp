import prisma from '../config/database';
import { logger } from '../utils/logger';
import { ParsedCommand } from './parser';
import { calculateKPIs } from '../services/kpiService';
import { sendMessage } from './sender';

export class WhatsAppService {
  /**
   * Process a parsed command
   */
  async processCommand(
    parsed: ParsedCommand,
    profile: any,
    message: any
  ): Promise<void> {
    try {
      logger.info(`Processing command: ${parsed.command}`, {
        userId: profile.userId,
        ensaioId: parsed.ensaioId
      });

      let response: string;

      switch (parsed.command) {
        case 'criar_ensaio':
          response = await this.createEnsaio(parsed, profile);
          break;
        case 'atualizar_ensaio':
          response = await this.updateEnsaio(parsed, profile);
          break;
        case 'adicionar_tratamento':
          response = await this.addTratamento(parsed, profile);
          break;
        case 'adicionar_produtividade':
          response = await this.addProdutividade(parsed, profile);
          break;
        case 'adicionar_solo':
          response = await this.addSolo(parsed, profile);
          break;
        case 'adicionar_localizacao':
          response = await this.addLocalizacao(parsed, profile, message);
          break;
        case 'status':
          response = await this.getStatus(parsed, profile);
          break;
        case 'meus_ensaios':
          response = await this.listEnsaios(profile);
          break;
        case 'relatorio':
          response = await this.generateRelatorio(parsed, profile);
          break;
        case 'ajuda':
        case 'help':
          response = this.getHelp();
          break;
        default:
          response = '❌ Comando não reconhecido. Use /ajuda para ver os comandos disponíveis.';
      }

      // Send response
      await sendMessage(message.fromNumber, response);

      // Mark message as processed
      await prisma.whatsAppMessage.update({
        where: { id: message.id },
        data: {
          processed: true,
          processedAt: new Date()
        }
      });
    } catch (error: any) {
      logger.error('Error processing command:', error);
      await sendMessage(
        message.fromNumber,
        `❌ Erro: ${error.message}\nTente novamente ou use /ajuda.`
      );
    }
  }

  /**
   * Create a new trial
   */
  private async createEnsaio(parsed: ParsedCommand, profile: any): Promise<string> {
    const { nome, cultura, safra, fazenda } = parsed.params;

    if (!nome || !cultura || !safra) {
      return '❌ Formato incorreto. Use: /criar_ensaio nome | cultura | safra | [fazenda]';
    }

    // Find fazenda if provided
    let fazendaId: string | null = null;
    if (fazenda) {
      const fazendaRecord = await prisma.fazenda.findFirst({
        where: {
          userId: profile.userId,
          nome: { contains: fazenda }
        }
      });
      if (fazendaRecord) {
        fazendaId = fazendaRecord.id;
      }
    }

    const ensaio = await prisma.ensaio.create({
      data: {
        userId: profile.userId,
        fazendaId,
        nome,
        cultura,
        safra,
        status: 'RASCUNHO'
      }
    });

    // Create event
    await prisma.ensaioEvento.create({
      data: {
        ensaioId: ensaio.id,
        tipo: 'CRIADO',
        titulo: 'Ensaio criado',
        descricao: `Ensaio "${nome}" criado via WhatsApp`
      }
    });

    return `✅ Ensaio criado com sucesso!\n\n` +
           `ID: ${ensaio.id.substring(0, 8)}\n` +
           `Nome: ${nome}\n` +
           `Cultura: ${cultura}\n` +
           `Safra: ${safra}\n\n` +
           `Use /adicionar_tratamento ${ensaio.id.substring(0, 8)} para adicionar o protocolo.`;
  }

  /**
   * Update trial
   */
  private async updateEnsaio(parsed: ParsedCommand, profile: any): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido. Use: /atualizar_ensaio <id> | campo=valor';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    const updates: any = {};
    if (parsed.params.status) {
      updates.status = parsed.params.status.toUpperCase();
    }
    if (parsed.params.responsavel) {
      updates.responsavel = parsed.params.responsavel;
    }
    if (parsed.params.nome) {
      updates.nome = parsed.params.nome;
    }

    await prisma.ensaio.update({
      where: { id: ensaio.id },
      data: updates
    });

    return `✅ Ensaio atualizado com sucesso!`;
  }

  /**
   * Add treatment protocol
   */
  private async addTratamento(parsed: ParsedCommand, profile: any): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido.';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    const { produto, dose, unidade, dataAplicacao } = parsed.params;

    if (!produto || !dose) {
      return '❌ Formato incorreto. Use: /adicionar_tratamento <id> | produto | dose | unidade | data';
    }

    await prisma.tratamento.upsert({
      where: { ensaioId: ensaio.id },
      create: {
        ensaioId: ensaio.id,
        produto,
        dose: parseFloat(dose),
        unidade: unidade || 'L/ha',
        dataAplicacao: dataAplicacao || new Date()
      },
      update: {
        produto,
        dose: parseFloat(dose),
        unidade: unidade || 'L/ha',
        dataAplicacao: dataAplicacao || new Date()
      }
    });

    // Update trial status
    await prisma.ensaio.update({
      where: { id: ensaio.id },
      data: { status: 'EM_ANDAMENTO' }
    });

    return `✅ Tratamento adicionado!\n\n` +
           `Produto: ${produto}\n` +
           `Dose: ${dose} ${unidade || 'L/ha'}`;
  }

  /**
   * Add productivity data
   */
  private async addProdutividade(parsed: ParsedCommand, profile: any): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido.';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    const { tratamentoMedia, controleMedia, unidade } = parsed.params;

    if (!tratamentoMedia || !controleMedia) {
      return '❌ Formato incorreto. Use: /adicionar_produtividade <id> | tratamento | controle | unidade';
    }

    const delta = tratamentoMedia - controleMedia;
    const deltaPct = (delta / controleMedia) * 100;

    await prisma.produtividade.upsert({
      where: { ensaioId: ensaio.id },
      create: {
        ensaioId: ensaio.id,
        tratamentoMedia: parseFloat(tratamentoMedia),
        controleMedia: parseFloat(controleMedia),
        unidade: unidade || 'kg/ha',
        delta,
        deltaPct,
        dataColeta: new Date()
      },
      update: {
        tratamentoMedia: parseFloat(tratamentoMedia),
        controleMedia: parseFloat(controleMedia),
        unidade: unidade || 'kg/ha',
        delta,
        deltaPct,
        dataColeta: new Date()
      }
    });

    // Calculate and update KPIs
    await calculateKPIs(ensaio.id);

    return `✅ Produtividade registrada!\n\n` +
           `Tratamento: ${tratamentoMedia} ${unidade || 'kg/ha'}\n` +
           `Controle: ${controleMedia} ${unidade || 'kg/ha'}\n` +
           `Ganho: +${delta.toFixed(1)} ${unidade || 'kg/ha'} (${deltaPct.toFixed(1)}%)`;
  }

  /**
   * Add soil analysis
   */
  private async addSolo(parsed: ParsedCommand, profile: any): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido.';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    const updates: any = {
      dataAnalise: new Date()
    };

    // Map parameters to database fields
    if (parsed.params.ph) updates.phPos = parsed.params.ph;
    if (parsed.params.mo) updates.moPos = parsed.params.mo;
    if (parsed.params.p) updates.pPos = parsed.params.p;
    if (parsed.params.k) updates.kPos = parsed.params.k;
    if (parsed.params.ca) updates.caPos = parsed.params.ca;
    if (parsed.params.mg) updates.mgPos = parsed.params.mg;

    await prisma.analiseSolo.upsert({
      where: { ensaioId: ensaio.id },
      create: {
        ensaioId: ensaio.id,
        ...updates
      },
      update: updates
    });

    return `✅ Análise de solo atualizada!`;
  }

  /**
   * Add location
   */
  private async addLocalizacao(
    parsed: ParsedCommand,
    profile: any,
    message: any
  ): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido.';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    // Get location from message
    const lat = message.locationLat;
    const lng = message.locationLng;
    const areaHectares = parsed.params.areaHectares;

    if (!lat || !lng) {
      return '❌ Localização não encontrada. Envie a localização via WhatsApp primeiro.';
    }

    await prisma.localizacao.upsert({
      where: { ensaioId: ensaio.id },
      create: {
        ensaioId: ensaio.id,
        latitude: lat,
        longitude: lng,
        areaHectares: areaHectares || 0
      },
      update: {
        latitude: lat,
        longitude: lng,
        areaHectares: areaHectares || 0
      }
    });

    return `✅ Localização adicionada!\n\n` +
           `Coordenadas: ${lat}, ${lng}\n` +
           `Área: ${areaHectares || 'N/A'} hectares`;
  }

  /**
   * Get trial status
   */
  private async getStatus(parsed: ParsedCommand, profile: any): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido. Use: /status <id>';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    const [tratamento, produtividade, analiseSolo] = await Promise.all([
      prisma.tratamento.findUnique({ where: { ensaioId: ensaio.id } }),
      prisma.produtividade.findUnique({ where: { ensaioId: ensaio.id } }),
      prisma.analiseSolo.findUnique({ where: { ensaioId: ensaio.id } })
    ]);

    let status = `📊 Status do Ensaio: ${ensaio.nome}\n\n`;
    status += `Status: ${ensaio.status}\n`;
    status += `Cultura: ${ensaio.cultura} | Safra: ${ensaio.safra}\n\n`;

    status += tratamento ? '✅ Tratamento: Completo\n' : '⏳ Tratamento: Pendente\n';
    status += produtividade ? '✅ Produtividade: Registrada\n' : '⏳ Produtividade: Pendente\n';
    status += analiseSolo ? '✅ Solo: Analisado\n' : '⏳ Solo: Pendente\n';

    if (produtividade) {
      status += `\n📈 Ganho: +${produtividade.delta.toFixed(1)} ${produtividade.unidade} (${produtividade.deltaPct.toFixed(1)}%)`;
    }

    return status;
  }

  /**
   * List user's trials
   */
  private async listEnsaios(profile: any): Promise<string> {
    const ensaios = await prisma.ensaio.findMany({
      where: { userId: profile.userId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    if (ensaios.length === 0) {
      return '📋 Você ainda não tem ensaios cadastrados.\nUse /criar_ensaio para criar um novo.';
    }

    let response = `📋 Seus Ensaios (${ensaios.length}):\n\n`;
    ensaios.forEach((ensaio, index) => {
      response += `${index + 1}. ${ensaio.nome}\n`;
      response += `   ID: ${ensaio.id.substring(0, 8)} | ${ensaio.status}\n\n`;
    });

    return response;
  }

  /**
   * Generate PDF report
   */
  private async generateRelatorio(parsed: ParsedCommand, profile: any): Promise<string> {
    if (!parsed.ensaioId) {
      return '❌ ID do ensaio não fornecido. Use: /relatorio <id>';
    }

    const ensaio = await this.findEnsaio(parsed.ensaioId, profile.userId);
    if (!ensaio) {
      return '❌ Ensaio não encontrado.';
    }

    // Generate PDF (implementation in PDF service)
    const pdfUrl = await this.generatePDF(ensaio.id);

    return `📄 Relatório gerado!\n\n` +
           `Link: ${pdfUrl}\n\n` +
           `O relatório PDF está pronto para download.`;
  }

  /**
   * Get help message
   */
  private getHelp(): string {
    return `📚 Comandos Disponíveis:\n\n` +
           `/criar_ensaio - Criar novo ensaio\n` +
           `/atualizar_ensaio - Atualizar ensaio\n` +
           `/adicionar_tratamento - Adicionar protocolo\n` +
           `/adicionar_produtividade - Registrar produtividade\n` +
           `/adicionar_solo - Adicionar análise de solo\n` +
           `/adicionar_localizacao - Adicionar localização\n` +
           `/status - Ver status do ensaio\n` +
           `/meus_ensaios - Listar seus ensaios\n` +
           `/relatorio - Gerar PDF\n` +
           `/ajuda - Ver esta ajuda\n\n` +
           `Use /ajuda <comando> para ver detalhes de um comando específico.`;
  }

  /**
   * Find ensaio by ID or short ID
   */
  private async findEnsaio(ensaioId: string, userId: string): Promise<any> {
    // Try full UUID
    let ensaio = await prisma.ensaio.findFirst({
      where: {
        id: ensaioId,
        userId
      }
    });

    // If not found, try short ID (first 8 characters)
    if (!ensaio) {
      const ensaios = await prisma.ensaio.findMany({
        where: { userId }
      });
      ensaio =
        ensaios.find(
          e => e.id.substring(0, 8) === ensaioId.substring(0, 8)
        ) || null;
    }

    return ensaio;
  }

  /**
   * Generate PDF report
   */
  private async generatePDF(ensaioId: string): Promise<string> {
    // This will be implemented in PDF service
    // For now, return placeholder
    return `https://api.solovivo.com/api/ensaios/${ensaioId}/relatorio`;
  }
}

