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
  // Contextos exclusivos do recomendador: distinguem o clique que parte do resultado do quiz
  // dos cliques nos cards de preço, sem identificar a pessoa nem guardar as respostas.
  quizPlanoEssencial:
    'Olá! Respondi ao recomendador de planos da WLF e a indicação foi o Diagnóstico Essencial (R$ 990). Gostaria de conversar sobre esse caminho.',
  quizPlanoCompleto:
    'Olá! Respondi ao recomendador de planos da WLF e a indicação foi o Diagnóstico Completo Reforma 2027 (R$ 2.200). Gostaria de conversar sobre esse caminho.',
  quizPlanoCorrecao:
    'Olá! Respondi ao recomendador de planos da WLF e a indicação foi Completo + Correção Assistida (a partir de R$ 3.900). Gostaria de conversar sobre esse caminho.',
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
  // Agendamento da conversa inicial: a mensagem real é montada pelo
  // formulário (regime, faixa, ERP e janela) e viaja no fragmento (#t=);
  // esta é a mensagem padrão de quem chega sem o formulário.
  agendamentoDiagnostico:
    'Olá! Quero agendar a conversa inicial sobre o Diagnóstico Reforma 2027 da WLF. Podem me passar as janelas disponíveis em dias úteis?',
  parceiroComercial:
    'Olá! Vi a página de parceria comercial da WLF e gostaria de conversar sobre o teste de 90 dias como parceiro comercial (30% dos contratos que eu trouxer).',
  // Teste A/B do CTA do diagnóstico: mesma conversa e mesma mensagem nas
  // duas variantes; muda só o rótulo do botão. Contextos separados para a
  // medição /ir/whatsapp/ contar cada variante sem cookie nem identificador.
  ctaDiagnosticoA:
    'Olá! Tenho interesse no Plano Diagnóstico Completo Reforma 2027 (R$ 2.200) e gostaria de saber como iniciar.',
  ctaDiagnosticoB:
    'Olá! Tenho interesse no Plano Diagnóstico Completo Reforma 2027 (R$ 2.200) e gostaria de saber como iniciar.',
} as const;

export type ContextoWhatsApp = keyof typeof mensagensWhatsApp;

/**
 * Mensagens contextuais por ferramenta (slug).
 * Cada texto cita a finalidade da ferramenta sem prometer economia ou resultado.
 */
export const mensagensPorFerramenta: Record<string, string> = {
  'checklist-reforma-2027':
    'Olá! Usei o Checklist de Prontidão para a Reforma 2027 da WLF e gostaria de conversar sobre as pendências e prioridades da minha empresa.',
  'diagnostico-guiado':
    'Olá! Concluí o Diagnóstico Guiado da WLF e gostaria de conversar sobre o mapa de exposição e o próximo passo para a minha empresa.',
  'checklist-saude-fiscal':
    'Olá! Usei o Checklist de Saúde Fiscal da WLF e gostaria de entender como aprofundar os pontos de atenção da minha empresa.',
  'calculadora-split-payment':
    'Olá! Usei a Calculadora de Impacto do Split Payment da WLF e gostaria de conversar sobre caixa e capital de giro na minha empresa.',
  'simulador-cbs-ibs-margem':
    'Olá! Usei o Simulador CBS/IBS e Margem da WLF e gostaria de conversar sobre preço e margem na minha empresa.',
  'calculadora-retrabalho-fiscal':
    'Olá! Usei a Calculadora de Retrabalho Fiscal da WLF e gostaria de conversar sobre retrabalho e controles internos da minha empresa.',
  'organizador-documentos':
    'Olá! Usei o Organizador de Documentos da WLF e gostaria de conversar sobre a preparação dos arquivos para um diagnóstico.',
  'dossie-pesquisa':
    'Olá! Reuni referências públicas no Dossiê de Pesquisa Fiscal da WLF e gostaria de conversar sobre a conferência técnica dessas fontes para minha empresa.',
  'radar-complexidade-operacional':
    'Olá! Usei o Radar de Complexidade Operacional da WLF e gostaria de conversar sobre os fatores de complexidade da minha operação.',
  glossario:
    'Olá! Consultei o Glossário da Reforma da WLF e gostaria de conversar sobre como os termos se aplicam à minha empresa.',
  'checklist-erp-cadastro':
    'Olá! Usei o Checklist de Adequação de ERP e Cadastro da WLF e gostaria de conversar sobre cadastro e sistemas para a Reforma 2027.',
  'plano-preparacao-reforma':
    'Olá! Montei meu Plano de Preparação para a Reforma Tributária na WLF e gostaria de conversar sobre as etapas e prioridades da minha empresa.',
  'analisador-fiscal':
    'Olá! Usei o Analisador Fiscal Local da WLF e gostaria de conversar sobre os achados estruturais encontrados nos meus arquivos.',
  'gerador-relatorio':
    'Olá! Gerei um Relatório Executivo Educativo na WLF e gostaria de conversar sobre os próximos passos para a minha empresa.',
  'consulta-cnae-ibge':
    'Olá! Consultei o CNAE no IBGE pela ferramenta da WLF e gostaria de conversar sobre a conferência da atividade econômica e do cadastro da minha empresa.',
  'consulta-iss':
    'Olá! Consultei a alíquota de ISS do meu município na ferramenta da WLF e gostaria de conversar sobre o impacto da Reforma no preço e no caixa da minha empresa.',
  'checklist-imposto-seletivo':
    'Olá! Usei o Checklist de Preparação para o Imposto Seletivo 2027 da WLF e gostaria de conversar sobre as evidências, cadastros e testes da minha empresa.',
  'assistente-fiscal':
    'Olá! Usei o Assistente Fiscal da WLF e gostaria de validar como o tema consultado se aplica à minha empresa.',
  'calendario-obrigacoes-fiscais':
    'Olá! Consultei o Calendário de Obrigações Fiscais da WLF e gostaria de conversar sobre a organização dos prazos fiscais da minha empresa.',
  'busca-ncm-cclasstrib':
    'Olá! Usei a Busca de NCM e cClassTrib da WLF e gostaria de conversar sobre a conferência do cadastro de produtos da minha empresa.',
};

/** Mensagem contextual para ferramentas: usa o texto do slug quando houver, ou inclui o nome. */
export function mensagemFerramenta(nomeFerramenta: string, slug?: string): string {
  if (slug && mensagensPorFerramenta[slug]) return mensagensPorFerramenta[slug];
  return `Olá! Utilizei a ferramenta "${nomeFerramenta}" da WLF e gostaria de conversar sobre os resultados da minha empresa.`;
}

/** Mensagem contextual para um material da Central de Inteligência Fiscal. */
export function mensagemCentral(nomeDepartamento: string, ferramentaRotulo?: string): string {
  const complemento = ferramentaRotulo
    ? ` Usei também a ferramenta ${ferramentaRotulo} como ponto de partida.`
    : '';
  return `Olá! Li o material da Central de Inteligência Fiscal da WLF sobre ${nomeDepartamento} e gostaria de conversar sobre a aplicação na minha empresa.${complemento}`;
}

/** Mensagem contextual para um caso demonstrativo fictício. */
export function mensagemCasoPratico(tema: string): string {
  return `Olá! Li o caso demonstrativo fictício sobre ${tema} na WLF e gostaria de conversar sobre como esse tipo de situação pode ser avaliada na minha empresa.`;
}

/** Mensagem contextual para um guia aberto. */
export function mensagemGuia(tituloGuia: string): string {
  return `Olá! Li o guia "${tituloGuia}" da WLF e gostaria de conversar sobre como aplicar o conteúdo à minha empresa.`;
}
