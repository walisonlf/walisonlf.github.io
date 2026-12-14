/**
 * Mensagens de WhatsApp por contexto de origem do clique.
 * Todos os botões comerciais usam estas chaves (via src/lib/whatsapp.ts).
 */
export const mensagensWhatsApp = {
  geral:
    'Olá! Conheci a WLF Inteligência Fiscal pelo site e gostaria de conversar.',
  diagnostico:
    'Olá! Conheci a WLF Inteligência Fiscal pelo site e gostaria de entender melhor como funciona o diagnóstico fiscal da minha empresa.',
  reforma:
    'Olá! Gostaria de conversar sobre os impactos da Reforma Tributária na operação da minha empresa.',
  consultoria:
    'Olá! Gostaria de entender como funciona a consultoria fiscal e tributária da WLF para a minha empresa.',
  servicos:
    'Olá! Conheci os planos da WLF pelo site e gostaria de ajuda para escolher o mais adequado para a minha empresa.',
  planoEssencial:
    'Olá! Tenho interesse no Plano Diagnóstico Essencial (R$ 990) e gostaria de saber como iniciar.',
  planoCompleto:
    'Olá! Tenho interesse no Plano Diagnóstico Completo Reforma 2027 (R$ 2.200) e gostaria de saber como iniciar.',
  planoCorrecao:
    'Olá! Tenho interesse no Plano Completo + Correção Assistida (a partir de R$ 3.900) e gostaria de saber como iniciar.',
  ferramentas:
    'Olá! Utilizei as ferramentas gratuitas da WLF e gostaria de entender como aplicar os resultados na minha empresa.',
  radar:
    'Olá! Acompanhei o Radar Tributário da WLF e gostaria de conversar sobre os impactos na minha empresa.',
  organizarCadastro:
    'Olá! Preciso organizar o cadastro fiscal de produtos da minha empresa e gostaria de orientação da WLF.',
  contato:
    'Olá! Vim pela página de contato da WLF e gostaria de conversar com um especialista.',
  sobre:
    'Olá! Conheci a WLF pelo site e gostaria de conversar sobre a minha operação fiscal.',
  metodo:
    'Olá! Conheci o Método WLF e gostaria de entender como ele poderia ser aplicado na minha empresa.',
} as const;

export type ContextoWhatsApp = keyof typeof mensagensWhatsApp;

/** Mensagem contextual para ferramentas: inclui o nome da ferramenta utilizada. */
export function mensagemFerramenta(nomeFerramenta: string): string {
  return `Olá! Utilizei a ferramenta "${nomeFerramenta}" da WLF e gostaria de conversar sobre os resultados da minha empresa.`;
}
