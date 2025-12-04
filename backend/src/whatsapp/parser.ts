export interface ParsedCommand {
  command: string;
  ensaioId?: string;
  params: Record<string, any>;
}

/**
 * Enhanced structured command parser.
 * 
 * Supports commands like:
 *   /criar_ensaio nome | cultura | safra | [fazenda]
 *   /adicionar_tratamento <id> | produto | dose | unidade | data
 *   /adicionar_produtividade <id> | tratamento | controle | unidade
 *   /adicionar_solo <id> | ph=6.2 | mo=2.5 | p=15
 *   /status <id>
 *   /relatorio <id>
 *   /atualizar_ensaio <id> | campo=valor
 */
export function parseCommand(text: string): ParsedCommand | null {
  if (!text || typeof text !== 'string') return null;

  const trimmed = text.trim();
  if (!trimmed.startsWith('/')) {
    return null;
  }

  // Split command from rest
  const spaceIndex = trimmed.indexOf(' ');
  const command = (spaceIndex > 0 ? trimmed.slice(1, spaceIndex) : trimmed.slice(1)).toLowerCase();
  const rest = spaceIndex > 0 ? trimmed.slice(spaceIndex + 1).trim() : '';

  const parsed: ParsedCommand = {
    command,
    params: {}
  };

  // Parse based on command type
  switch (command) {
    case 'criar_ensaio': {
      // Format: /criar_ensaio nome | cultura | safra | [fazenda]
      const parts = rest.split('|').map(p => p.trim());
      if (parts.length >= 3) {
        parsed.params.nome = parts[0];
        parsed.params.cultura = parts[1];
        parsed.params.safra = parts[2];
        if (parts[3]) parsed.params.fazenda = parts[3];
      } else {
        parsed.params.raw = rest;
      }
      break;
    }
    
    case 'atualizar_ensaio': {
      // Format: /atualizar_ensaio <id> | campo=valor | campo2=valor2
      const parts = rest.split('|').map(p => p.trim());
      if (parts.length >= 1) {
        parsed.ensaioId = parts[0];
        // Parse key=value pairs
        for (let i = 1; i < parts.length; i++) {
          const [key, ...valueParts] = parts[i].split('=');
          if (key && valueParts.length > 0) {
            parsed.params[key.trim().toLowerCase()] = valueParts.join('=').trim();
          }
        }
      }
      break;
    }
    
    case 'adicionar_tratamento': {
      // Format: /adicionar_tratamento <id> | produto | dose | unidade | data
      const parts = rest.split('|').map(p => p.trim());
      if (parts.length >= 3) {
        parsed.ensaioId = parts[0];
        parsed.params.produto = parts[1];
        parsed.params.dose = parts[2];
        if (parts[3]) parsed.params.unidade = parts[3];
        if (parts[4]) parsed.params.dataAplicacao = parseDate(parts[4]);
      } else {
        parsed.params.raw = rest;
      }
      break;
    }
    
    case 'adicionar_produtividade': {
      // Format: /adicionar_produtividade <id> | tratamento | controle | unidade
      const parts = rest.split('|').map(p => p.trim());
      if (parts.length >= 3) {
        parsed.ensaioId = parts[0];
        parsed.params.tratamentoMedia = parseFloat(parts[1]) || 0;
        parsed.params.controleMedia = parseFloat(parts[2]) || 0;
        if (parts[3]) parsed.params.unidade = parts[3];
      } else {
        parsed.params.raw = rest;
      }
      break;
    }
    
    case 'adicionar_solo': {
      // Format: /adicionar_solo <id> | ph=6.2 | mo=2.5 | p=15 | k=80
      const parts = rest.split('|').map(p => p.trim());
      if (parts.length >= 1) {
        parsed.ensaioId = parts[0];
        // Parse key=value pairs for soil parameters
        for (let i = 1; i < parts.length; i++) {
          const [key, value] = parts[i].split('=').map(s => s.trim());
          if (key && value) {
            const keyLower = key.toLowerCase();
            const numValue = parseFloat(value);
            if (!isNaN(numValue)) {
              parsed.params[keyLower] = numValue;
            }
          }
        }
      }
      break;
    }
    
    case 'adicionar_localizacao': {
      // Format: /adicionar_localizacao <id> | area=10
      // Location comes from the message's location data
      const parts = rest.split('|').map(p => p.trim());
      if (parts.length >= 1) {
        parsed.ensaioId = parts[0];
        for (let i = 1; i < parts.length; i++) {
          const [key, value] = parts[i].split('=').map(s => s.trim());
          if (key === 'area' && value) {
            parsed.params.areaHectares = parseFloat(value);
          }
        }
      }
      break;
    }
    
    case 'status':
    case 'relatorio':
    case 'meus_ensaios':
    case 'ajuda':
    case 'help': {
      // Simple commands with optional ensaioId
      if (rest) {
        parsed.ensaioId = rest.split(/\s+/)[0];
      }
      break;
    }
    
    default: {
      // Unknown command - parse as id + raw params
      if (rest) {
        const [maybeId, ...other] = rest.split(/\s+/);
        parsed.ensaioId = maybeId;
        if (other.length > 0) {
          parsed.params.raw = other.join(' ');
        }
      }
    }
  }

  return parsed;
}

/**
 * Parse date string in various formats
 * Supports: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD
 */
function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  
  // Try DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  }
  
  // Try YYYY-MM-DD
  const ymdMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymdMatch) {
    const [, year, month, day] = ymdMatch;
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  }
  
  // Try native Date parsing
  const date = new Date(dateStr);
  return isNaN(date.getTime()) ? null : date;
}

/**
 * Placeholder for natural language parsing.
 * Could be extended with AI for more complex queries.
 */
export function parseNaturalLanguage(_text: string): ParsedCommand | null {
  return null;
}


