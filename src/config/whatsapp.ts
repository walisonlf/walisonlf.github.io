/**
 * Mensagens de WhatsApp por contexto de origem do clique.
 * Todos os botões comerciais usam estas chaves (via src/lib/whatsapp.ts).
 */
export const mensagensWhatsApp = {
  geral:
    'Olá! Conheci a WLF Soluções Fiscais pelo site e gostaria de conversar.',
  diagnostico:
    'Olá! Conheci a WLF Soluções Fiscais pelo site e gostaria de entender melhor como funciona o diagnóstico fiscal da minha empresa.',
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
  impactoMargem:
    'Olá, WLF. Gostaria de entender o impacto da Reforma Tributária (IBS/CBS) na margem da minha empresa. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Completo.',
  impactoCaixa:
    'Olá, WLF. Quero entender como o Split Payment da Reforma Tributária pode afetar o caixa da minha empresa. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Completo.',
  impactoPreco:
    'Olá, WLF. Gostaria de entender como a Reforma Tributária afeta a formação de preços da minha empresa. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Essencial.',
  impactoContratos:
    'Olá, WLF. Preciso revisar como a Reforma Tributária (IBS/CBS) impacta meus contratos com clientes e fornecedores. Vi o módulo de impacto do site e quero conversar sobre os planos.',
  impactoSistemas:
    'Olá, WLF. Meu ERP precisa de ajustes para a Reforma Tributária (IBS/CBS). Vi o módulo de impacto do site e quero conversar sobre o plano Completo com Correção Assistida.',
  impactoDados:
    'Olá, WLF. Quero organizar meus documentos fiscais (NF-e, SPED, EFD) para me preparar para a Reforma Tributária. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Essencial.',
  impactoGovernanca:
    'Olá, WLF. Preciso estruturar a governança fiscal da minha empresa para a Reforma Tributária (IBS/CBS). Vi o módulo de impacto do site e quero conversar sobre o plano Completo com Correção Assistida.',
} as const;

export type ContextoWhatsApp = keyof typeof mensagensWhatsApp;

/** Mensagem contextual para ferramentas: inclui o nome da ferramenta utilizada. */
export function mensagemFerramenta(nomeFerramenta: string): string {
  return `Olá! Utilizei a ferramenta "${nomeFerramenta}" da WLF e gostaria de conversar sobre os resultados da minha empresa.`;
}
