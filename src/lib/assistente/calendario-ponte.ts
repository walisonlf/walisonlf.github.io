import { dataHojeSaoPaulo, type EventoCalendario } from '../calendario.ts';
import type { StatusFonte } from './tipos.ts';

/**
 * Converte o status editorial do calendário em status de fonte rastreável.
 * A data de referência é parâmetro para manter o resultado determinístico.
 */
export function statusDeCalendario(evento: EventoCalendario, hoje = dataHojeSaoPaulo()): StatusFonte {
  if (evento.status === 'projecao') return 'proposta';
  if (evento.data > hoje) return 'futura';
  return 'vigente';
}
