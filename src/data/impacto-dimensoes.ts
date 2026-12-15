/**
 * WLF — Módulo de impacto da Reforma Tributária.
 *
 * Sete dimensões de gestão para ajudar o visitante a entender o que muda
 * na operação com IBS, CBS, IS e as regras de transição. Conteúdo educativo,
 * sem promessa de alíquota definitiva nem classificação fiscal oficial.
 */

import type { ContextoWhatsApp } from '../config/whatsapp';

export type DimensaoImpacto = {
  id: string;
  titulo: string;
  subtitulo: string;
  impacto: string;
  observar: string[];
  ferramenta: { rotulo: string; href: string };
  plano: { rotulo: string; href: string };
  whatsappContexto: ContextoWhatsApp;
  whatsappMensagem: string;
};

export const dimensoesImpacto: DimensaoImpacto[] = [
  {
    id: 'margem',
    titulo: 'Margem',
    subtitulo: 'O que sobra após os tributos.',
    impacto:
      'Com IBS e CBS não cumulativos, a forma como você apura e comprova créditos muda diretamente a margem de cada operação. Produtos com alta carga de ICMS-ST ou DIFAL hoje podem sair mais caros — ou mais baratos — dependendo da classificação e da apuração.',
    observar: [
      'Nem todo crédito declarado é realmente aproveitável sem documento fiscal correto.',
      'A transição de 2026 a 2033 convive com tributos antigos — o impacto não é imediato para tudo.',
      'Revise a precificação antes de 2027 para não operar no prejuízo.',
    ],
    ferramenta: {
      rotulo: 'Simulador CBS/IBS e Margem',
      href: '/ferramentas/simulador-cbs-ibs-margem',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoMargem',
    whatsappMensagem:
      'Olá, WLF. Gostaria de entender o impacto da Reforma Tributária (IBS/CBS) na margem da minha empresa. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Completo.',
  },
  {
    id: 'caixa',
    titulo: 'Caixa',
    subtitulo: 'Quando o dinheiro entra e sai.',
    impacto:
      'O Split Payment pode reter parte do pagamento na fonte, afetando o capital de giro. Empresas que trabalham com margens apertadas precisam planejar o fluxo de caixa com a nova regra de retenção e restituição de créditos.',
    observar: [
      'O valor retido não é perda definitiva, mas trava dinheiro até a apuração e compensação.',
      'O prazo de restituição de créditos influencia a necessidade de capital de giro.',
      'Mapear quais operações estarão sujeitas ao split payment é o primeiro passo.',
    ],
    ferramenta: {
      rotulo: 'Calculadora Split Payment no Caixa',
      href: '/ferramentas/calculadora-split-payment',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoCaixa',
    whatsappMensagem:
      'Olá, WLF. Quero entender como o Split Payment da Reforma Tributária pode afetar o caixa da minha empresa. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Completo.',
  },
  {
    id: 'preco',
    titulo: 'Preço',
    subtitulo: 'O que o cliente paga e o que fica para você.',
    impacto:
      'A Reforma muda a base de cálculo e quem recolhe o tributo. Isso pode exigir reajuste na tabela de preços, renegociação de contratos e revisão de comissões. O impacto varia por setor: indústria, comércio e serviços sentem de forma diferente.',
    observar: [
      'Contratos de longa duração podem precisar de cláusula de revisão por mudança tributária.',
      'O preço final ao consumidor reflete a cadeia de créditos, não apenas o seu.',
      'Simule cenários antes de repassar ou absorver a nova carga.',
    ],
    ferramenta: {
      rotulo: 'Simulador CBS/IBS e Margem',
      href: '/ferramentas/simulador-cbs-ibs-margem',
    },
    plano: { rotulo: 'Diagnóstico Essencial', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoPreco',
    whatsappMensagem:
      'Olá, WLF. Gostaria de entender como a Reforma Tributária afeta a formação de preços da minha empresa. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Essencial.',
  },
  {
    id: 'contratos',
    titulo: 'Contratos',
    subtitulo: 'O que está assinado e o que precisa mudar.',
    impacto:
      'Cláusulas de preço, pagamento e responsabilidade tributária podem ficar desatualizadas com IBS, CBS e IS. Fornecedores e clientes também estarão em transição, o que afeta acordos de longo prazo.',
    observar: [
      'Verifique se contratos preveem reajuste por mudança na legislação tributária.',
      'A responsabilidade por retenção e recolhimento pode mudar de parte.',
      'Contratos com entes públicos têm regras próprias de transição.',
    ],
    ferramenta: {
      rotulo: 'Checklist ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoContratos',
    whatsappMensagem:
      'Olá, WLF. Preciso revisar como a Reforma Tributária (IBS/CBS) impacta meus contratos com clientes e fornecedores. Vi o módulo de impacto do site e quero conversar sobre os planos.',
  },
  {
    id: 'sistemas',
    titulo: 'Sistemas',
    subtitulo: 'ERP, emissão de notas e cadastro de produtos.',
    impacto:
      'NCM, CEST, CFOP e cClassTrib precisam ser revisados. O ERP precisa de novas tabelas de tributação, campos de classificação e campos de apuração de IBS e CBS. A parametrização é ponto crítico da transição.',
    observar: [
      'Nem todo ERP está pronto para IBS e CBS — verifique com o fornecedor.',
      'O cadastro de produtos precisa de classificação tributária atualizada.',
      'Emissão de notas fiscais e SPED precisam de ajustes antes de 2027.',
    ],
    ferramenta: {
      rotulo: 'Checklist ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
    plano: { rotulo: 'Completo + Correção Assistida', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoSistemas',
    whatsappMensagem:
      'Olá, WLF. Meu ERP precisa de ajustes para a Reforma Tributária (IBS/CBS). Vi o módulo de impacto do site e quero conversar sobre o plano Completo com Correção Assistida.',
  },
  {
    id: 'dados',
    titulo: 'Dados',
    subtitulo: 'O que o sistema registra e o que a decisão usa.',
    impacto:
      'A apuração de IBS e CBS depende de dados limpos: NF-e, SPED, EFD Contribuições e cadastro de produtos. Dados inconsistentes geram erro na apuração, multa e crédito perdido.',
    observar: [
      'NF-e e SPED precisam estar em dia antes de qualquer simulação.',
      'O cClassTrib e a classificação de produtos precisam ser revisados item a item.',
      'Backup e histórico de dados fiscais são essenciais para a transição.',
    ],
    ferramenta: {
      rotulo: 'Organizador de Documentos',
      href: '/ferramentas/organizador-documentos',
    },
    plano: { rotulo: 'Diagnóstico Essencial', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoDados',
    whatsappMensagem:
      'Olá, WLF. Quero organizar meus documentos fiscais (NF-e, SPED, EFD) para me preparar para a Reforma Tributária. Vi o módulo de impacto do site e quero conversar sobre o Diagnóstico Essencial.',
  },
  {
    id: 'governanca',
    titulo: 'Governança',
    subtitulo: 'Quem decide, quem valida e quem responde.',
    impacto:
      'A Reforma exige clareza de papéis: quem classifica o produto, quem apura o tributo, quem assina a obrigação acessória. Sem governança fiscal, erros de cadastro viram passivo e multa.',
    observar: [
      'Defina quem é responsável por validar a classificação tributária de cada produto.',
      'Crie rotina de revisão periódica de cadastros e apurações.',
      'O Radar Tributário ajuda a acompanhar mudanças normativas que afetam a operação.',
    ],
    ferramenta: {
      rotulo: 'Radar de Complexidade Operacional',
      href: '/ferramentas/radar-complexidade-operacional',
    },
    plano: { rotulo: 'Completo + Correção Assistida', href: '/servicos-e-planos' },
    whatsappContexto: 'impactoGovernanca',
    whatsappMensagem:
      'Olá, WLF. Preciso estruturar a governança fiscal da minha empresa para a Reforma Tributária (IBS/CBS). Vi o módulo de impacto do site e quero conversar sobre o plano Completo com Correção Assistida.',
  },
];