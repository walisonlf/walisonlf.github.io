/**
 * Conteúdo da página Reforma Tributária.
 * Revisão editorial: 21/12/2026.
 * Legislação de referência: EC 132/2023, LC 214/2025 e LC 227/2026.
 * Regulamentação e cronograma devem ser conferidos nas fontes oficiais antes de decisões.
 */

export const revisaoReforma = '2026-12-21';

export type StatusInformacao = 'publicado' | 'regulamentacao' | 'projecao';

export const rotulosStatus: Record<StatusInformacao, string> = {
  publicado: 'Legislação publicada',
  regulamentacao: 'Regulamentação em evolução',
  projecao: 'Projeção / planejamento',
};

export const resumoReforma =
  'A reforma tributária do consumo substitui gradualmente ICMS, ISS, PIS e COFINS por IBS e CBS e cria o Imposto Seletivo. Em 21/12/2026, decisão individual do ministro Dias Toffoli homologou acordo com eficácia imediata, com eficácia imediata, para deslocar a cobrança efetiva de CBS, das novas alíquotas do IBS e do IS para 01/03/2027. Até 28/02/2027, permanece o regime tributário vigente em 31/12/2026. Em 21/12/2026, pedido de destaque do ministro Flávio Dino interrompeu a sessão virtual; o julgamento seguirá no Plenário presencial, sem data definida. A decisão individual continua eficaz enquanto não houver nova deliberação. Atos operacionais complementares ainda podem esclarecer obrigações acessórias. A preparação de cadastros, ERP, documentos, preços, margem e caixa continua necessária.';

export const tributosReforma = [
  {
    sigla: 'IBS',
    nome: 'Imposto sobre Bens e Serviços',
    substitui: 'ICMS e ISS',
    descricao:
      'Tributo de competência compartilhada entre estados, Distrito Federal e municípios, com administração pelo Comitê Gestor do IBS (CGIBS). A lógica é tributar no destino e adotar não cumulatividade ampla, com regras específicas e exceções previstas na legislação.',
    pontos: [
      'Substitui gradualmente o ICMS e o ISS.',
      'Administração compartilhada por meio do CGIBS.',
      'Regras de crédito, regimes específicos e transição definidos na LC 214/2025 e na regulamentação.',
    ],
    icone: 'building2',
  },
  {
    sigla: 'CBS',
    nome: 'Contribuição sobre Bens e Serviços',
    substitui: 'PIS e COFINS',
    descricao:
      'Contribuição federal que substitui o PIS e a COFINS. Em 2026 houve fase de teste, com CBS de 0,9% e IBS de 0,1% em destaque informativo. Decisão individual de 21/12/2026, com eficácia imediata, homologou acordo para postergar a cobrança efetiva da CBS para 01/03/2027. Até 28/02/2027, permanecem exigíveis PIS/Pasep e Cofins, além dos demais tributos do regime vigente em 31/12/2026. A alíquota-padrão de referência da CBS para 2027 foi fixada em 10,5%, com redutor legal de 0,1 ponto percentual; a aplicação prática deve observar a decisão judicial e os atos complementares. Para 2028, não se deve repetir automaticamente o percentual de 2027.',
    pontos: [
      'Substitui PIS e COFINS.',
      'Modelo de não cumulatividade com regras próprias de crédito.',
      'Impacta apuração federal, custo de aquisição e preço de venda.',
    ],
    icone: 'landmark',
  },
  {
    sigla: 'IS',
    nome: 'Imposto Seletivo',
    substitui: 'Novo tributo',
    descricao:
      'Tributo federal que incide sobre bens e serviços considerados prejudiciais à saúde ou ao meio ambiente, conforme a Constituição e a LC 214/2025. A Lei 15.588/2026, publicada no DOU em 16/12/2026 e retificada em 17/12/2026, incorporou o regime de implementação gradual do Imposto Seletivo para 2027, com normas complementares e regras de alíquotas. Nos termos do art. 40, III, da lei, o Capítulo IV produz efeitos a partir de 02/02/2027. A MP 1.399/2026 foi a origem da disciplina posteriormente incorporada à lei. O IS tem lógica distinta do IBS e da CBS e alcança produtos e serviços definidos na legislação.',
    pontos: [
      'Capítulo IV da Lei 15.588/2026: produção de efeitos a partir de 02/02/2027 (art. 40, III).',
      'Incidência sobre bens e serviços específicos, não sobre a economia inteira.',
      'Pode exigir destaque, controle e precificação específicos.',
    ],
    icone: 'alert',
  },
];

export const cronogramaReforma = [
  {
    periodo: '2026',
    titulo: 'Ano de teste',
    status: 'regulamentacao' as StatusInformacao,
    descricao:
      'Destaque informativo de CBS (0,9%) e IBS (0,1%) nos documentos fiscais. A decisão individual de 21/12/2026 prorrogou o período de testes para janeiro e fevereiro de 2027, mantendo nesse bimestre o regime tributário vigente em 31/12/2026. A cobrança efetiva de CBS, novas alíquotas do IBS e IS foi deslocada para 01/03/2027, com julgamento presencial ainda sem data definida após pedido de destaque em 21/12/2026; a decisão individual continua eficaz.',
    marcos: [
      'Novos campos e alíquotas de teste nos documentos fiscais.',
      'Adaptação de ERP, emissores e integrações.',
      'Preparação de cadastro e classificação tributária.',
    ],
  },
  {
    periodo: '2027',
    titulo: 'Adaptação e início efetivo em março',
    status: 'regulamentacao' as StatusInformacao,
    descricao:
      'A decisão individual de 21/12/2026 do ministro Dias Toffoli homologou, com eficácia imediata e com julgamento presencial pendente após pedido de destaque, acordo que desloca para 01/03/2027 o início da cobrança efetiva da CBS, das novas alíquotas do IBS e do Imposto Seletivo. Em janeiro e fevereiro de 2027 permanece o regime tributário vigente em 31/12/2026: PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS; o período será usado para continuidade dos testes e adaptação. O julgamento foi levado ao Plenário presencial por pedido de destaque em 21/12/2026 e ainda não tem data definida; a decisão individual continua eficaz. Atos complementares podem esclarecer obrigações acessórias e os efeitos sobre regimes transitórios já publicados. O Capítulo IV da Lei 15.588/2026 tem produção de efeitos legais prevista para 02/02/2027, mas a cobrança do IS foi postergada para 01/03/2027 pela decisão. O split payment terá primeira etapa gradual a partir de 2027, opcional e restrita a operações entre empresas (B2B), com conclusão prevista para 2028, conforme comunicado conjunto RFB/CGIBS de 30/12/2026. O Ato Conjunto RFB/CGIBS nº 15/2026 foi publicado para períodos de apuração de janeiro a outubro de 2027; sua aplicação aos meses de janeiro e fevereiro deve ser conferida à luz da decisão e de atos complementares, sem presumir recolhimento de IBS/CBS nesse bimestre.',
    marcos: [
      'Cobrança efetiva da CBS, das novas alíquotas do IBS e do IS deslocada para 01/03/2027 por decisão individual de 21/12/2026, com eficácia imediata; a sessão virtual foi interrompida por pedido de destaque em 21/12/2026 e o julgamento presencial ainda não tem data definida.',
      'Até 28/02/2027, permanecem PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS, conforme decisão individual de 21/12/2026; a cobrança efetiva dos novos tributos está prevista para 01/03/2027, enquanto não houver nova deliberação do Plenário.',
      'Imposto Seletivo: o Capítulo IV da Lei 15.588/2026 produz efeitos a partir de 02/02/2027 (art. 40, III).',
      'NF-e/NFC-e: NT 2026.013 v1.00 prevê campos do IS em produção a partir de 02/02/2027 e regras de validação em produção a partir de 15/03/2027; cronograma técnico distinto da vigência legal.',

      'Split payment em primeira etapa gradual a partir de 2027, opcional e só B2B, com conclusão prevista para 2028 (comunicado conjunto RFB/CGIBS de 30/12/2026); cobrança de CBS/IBS mantida em 01/03/2027.',
      'Regime transitório do Ato Conjunto RFB/CGIBS nº 15/2026 para períodos de apuração de janeiro a outubro de 2027: recolhimento estimado no mês seguinte, com dispensa condicionada ao pagamento integral no prazo do ato; não se confunde com split payment e não alcança importação de bens materiais.',
    ],
  },
  {
    periodo: '2028',
    titulo: 'Ajustes e aprofundamento',
    status: 'projecao' as StatusInformacao,
    descricao:
      'Continuidade da convivência entre os sistemas e aprofundamento das regras operacionais. O redutor de 0,1 ponto percentual sobre a alíquota de referência da CBS também está previsto para 2028, mas a taxa nominal do exercício deve ser confirmada com a referência anual aplicável; o valor de 10,4% indicado para 2027 não deve ser automaticamente repetido para 2028.',
    marcos: [
      'Consolidação de rotinas e conciliações.',
      'Confirmação da alíquota de referência da CBS aplicável ao exercício de 2028 e do redutor legal de 0,1 p.p.',
      'Revisão de preços, contratos e créditos.',
      'Preparação para a redução do ICMS e do ISS.',
    ],
  },
  {
    periodo: '2029 a 2032',
    titulo: 'Transição do ICMS e do ISS para o IBS',
    status: 'publicado' as StatusInformacao,
    descricao:
      'Redução gradual das alíquotas de ICMS e ISS e aumento correspondente do IBS, ano a ano, até a substituição completa. Benefícios fiscais e saldos acumulados exigem acompanhamento específico.',
    marcos: [
      'Redução proporcional de ICMS e ISS.',
      'Crescimento gradual do IBS.',
      'Gestão de saldos, benefícios e contratos.',
    ],
  },
  {
    periodo: '2033',
    titulo: 'IBS integral',
    status: 'publicado' as StatusInformacao,
    descricao:
      'O IBS passa a vigorar integralmente, com a extinção do ICMS e do ISS. O novo desenho tributário do consumo está completo, com regras e sistemas consolidados.',
    marcos: [
      'IBS em vigor integral.',
      'ICMS e ISS extintos.',
      'Operação totalmente adaptada ao novo modelo.',
    ],
  },
];

export const impactosReforma = [
  {
    titulo: 'Cadastro de produtos',
    icone: 'database',
    descricao:
      'NCM, CST, cClassTrib, origem, unidade e descrição passam a sustentar a classificação tributária e o cálculo do IBS e da CBS.',
    acoes: [
      'Revisar os itens de maior representatividade.',
      'Definir responsável e rotina de atualização.',
      'Validar a relação entre produto, operação e código de classificação.',
    ],
  },
  {
    titulo: 'ERP e documentos fiscais',
    icone: 'layers',
    descricao:
      'Novos campos, layouts e regras exigem atualização de ERP, emissores, integrações e testes em homologação.',
    acoes: [
      'Confirmar cronograma de atualização com o fornecedor.',
      'Mapear integrações e emissores terceiros.',
      'Testar emissão, XML e rejeições antes da produção.',
    ],
  },
  {
    titulo: 'Formação de preços',
    icone: 'calculator',
    descricao:
      'A carga efetiva, os créditos e o momento do recolhimento mudam. Preço calculado apenas com alíquota nominal deixa de ser suficiente.',
    acoes: [
      'Separar preço, custo, tributos e margem.',
      'Simular cenários de repasse total, parcial e nenhum.',
      'Revisar contratos e condições comerciais.',
    ],
  },
  {
    titulo: 'Margem',
    icone: 'chart',
    descricao:
      'A margem por produto e por canal pode mudar de forma diferente. Sem visão granular, o impacto fica escondido no total.',
    acoes: [
      'Calcular margem por produto e por canal.',
      'Identificar itens mais sensíveis à mudança.',
      'Definir critérios de priorização comercial.',
    ],
  },
  {
    titulo: 'Fluxo de caixa',
    icone: 'wallet',
    descricao:
      'O split payment pode alterar o momento em que parte do tributo é segregada na liquidação do pagamento. Separadamente, o Ato Conjunto RFB/CGIBS nº 15/2026 criou regime transitório de recolhimento estimado para determinados períodos de apuração de 2027; os dois mecanismos não se confundem.',
    acoes: [
      'Simular o efeito por prazo de recebimento.',
      'Avaliar separadamente o recolhimento transitório de IBS/CBS dos períodos de apuração de janeiro a outubro de 2027, se aplicável.',
      'Revisar necessidade de capital de giro.',
      'Avaliar antecipação de recebíveis e prazos com clientes.',
    ],
  },
  {
    titulo: 'Processos internos',
    icone: 'users',
    descricao:
      'A convivência de regras e a maior granularidade de dados exigem rotinas, responsáveis e conciliações mais claras.',
    acoes: [
      'Documentar rotinas e responsabilidades.',
      'Definir conciliações e indicadores.',
      'Treinar equipe fiscal, contábil e de TI.',
    ],
  },
];

export const publicoReforma = [
  {
    titulo: 'Lucro Real e Lucro Presumido',
    porque:
      'Mudança na lógica de PIS/COFINS para CBS e maior importância do crédito e da classificação fiscal.',
  },
  {
    titulo: 'Distribuidoras e atacadistas',
    porque:
      'ICMS-ST, créditos, prazos comerciais e grande volume de documentos e SKUs.',
  },
  {
    titulo: 'Indústrias',
    porque:
      'Compra de insumos, industrialização, crédito e formação de preço com maior exposição.',
  },
  {
    titulo: 'Varejistas e e-commerces',
    porque:
      'DIFAL, vendas interestaduais, NFC-e, marketplaces e recebimento com prazo.',
  },
  {
    titulo: 'Empresas com operações interestaduais',
    porque:
      'Regras por UF, benefícios fiscais e transição do ICMS para o IBS no destino.',
  },
  {
    titulo: 'Empresas com muitos SKUs',
    porque:
      'Classificação fiscal em escala, manutenção de cadastro e risco de inconsistência.',
  },
];

export const avaliacoesReforma = [
  {
    grupo: 'Cadastro e documentos',
    itens: [
      'Quais produtos concentram faturamento e ainda têm classificação fiscal frágil?',
      'O cadastro tem NCM, CST, CEST, origem e unidade preenchidos de forma consistente?',
      'A empresa já sabe quais campos de IBS/CBS e cClassTrib serão exigidos?',
    ],
  },
  {
    grupo: 'Sistemas e dados',
    itens: [
      'O fornecedor do ERP confirmou versão, data e escopo das atualizações?',
      'Existem integrações, emissores terceiros ou marketplaces que podem ficar de fora?',
      'A empresa consegue testar layouts e validar XML em homologação?',
    ],
  },
  {
    grupo: 'Preço, margem e caixa',
    itens: [
      'A precificação usa carga efetiva ou apenas alíquota nominal?',
      'A margem é conhecida por produto e por canal?',
      'O fluxo de caixa já simula retenção de tributos e prazos de recebimento?',
    ],
  },
  {
    grupo: 'Processos e pessoas',
    itens: [
      'Quem é o responsável por cada etapa da adequação?',
      'A contabilidade participa do planejamento e das conciliações?',
      'Existe treinamento e documentação das rotinas fiscais?',
    ],
  },
];

export const perguntasReforma = [
  {
    pergunta: 'A reforma acaba com o ICMS e o ISS de uma vez?',
    resposta:
      'Não. A substituição é gradual: o ICMS e o ISS continuam sendo cobrados durante a transição e são reduzidos ano a ano a partir de 2029, até a extinção em 2033, quando o IBS passa a vigorar integralmente.',
  },
  {
    pergunta: 'O que muda para a minha empresa em 2026?',
    resposta:
      '2026 foi o ano de teste, com destaque informativo de CBS e IBS. A decisão individual de 21/12/2026 estendeu o período de testes a janeiro e fevereiro de 2027 e manteve nesse bimestre o regime tributário vigente em 31/12/2026. A empresa deve aproveitar o prazo adicional para adaptar sistemas, cadastros e documentos, acompanhando o julgamento presencial, ainda sem data definida, e as orientações complementares.',
  },
  {
    pergunta: 'Quando começa a cobrança efetiva de CBS, IBS e Imposto Seletivo?',
    resposta:
      'Em 21/12/2026, o ministro Dias Toffoli homologou acordo que desloca para 01/03/2027 o início da cobrança efetiva da CBS, das novas alíquotas do IBS e do Imposto Seletivo. A decisão individual tem eficácia imediata. Em 21/12/2026, pedido de destaque interrompeu a sessão virtual e levou o tema ao Plenário presencial, ainda sem data definida; a decisão individual continua eficaz. Até 28/02/2027, permanece o regime tributário vigente em 31/12/2026, com PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS. Acompanhe eventual nova deliberação do Plenário e os atos complementares antes de parametrizar a operação.'
  },
  {
    pergunta: 'O split payment já está valendo?',
    resposta:
      'O split payment está previsto na LC 214/2025. Pelo comunicado conjunto RFB/CGIBS de 30/12/2026, a primeira etapa será gradual a partir de 2027, opcional e restrita às operações entre empresas (B2B), sem aplicação às vendas para consumidores finais pessoas físicas, com conclusão prevista para 2028. A expectativa oficial é que as principais instituições financeiras ofereçam a funcionalidade no segundo semestre de 2027. Isso não altera a cobrança de CBS e IBS em 01/03/2027, e o aproveitamento de créditos não depende exclusivamente do split payment.',
  },
  {
    pergunta: 'O regime transitório de recolhimento de 2027 é o split payment?',
    resposta:
      'Não. O Ato Conjunto RFB/CGIBS nº 15/2026 disciplina o recolhimento transitório de CBS e IBS para períodos de apuração de janeiro a outubro de 2027. Ele prevê valores estimados e prazos próprios para o saldo definitivo, com dispensa do recolhimento estimado quando o saldo integral do tributo for pago no prazo previsto. Esse regime não é a segregação do tributo no momento da liquidação do pagamento (split payment), não se aplica aos débitos incidentes sobre importação de bens materiais e não é calculado pelos simuladores atuais da WLF.',
  },
  {
    pergunta: 'Minha empresa do Simples Nacional será afetada?',
    resposta:
      'Sim, ainda que com regras próprias. Optantes pelo Simples têm tratamento específico na reforma, com impacto no DAS, nos créditos e na competitividade. As condições devem ser acompanhadas na legislação e na regulamentação.',
  },
  {
    pergunta: 'Preciso mudar o NCM dos meus produtos?',
    resposta:
      'Não necessariamente. O NCM continua existindo, mas passa a conviver com a classificação tributária do IBS/CBS (cClassTrib) e com novas regras de operação. O ponto de partida é revisar a coerência do cadastro, não trocar códigos sem análise técnica.',
  },
  {
    pergunta: 'A reforma garante redução de carga tributária?',
    resposta:
      'Não há garantia. A reforma muda a estrutura dos tributos, a não cumulatividade, os créditos e a distribuição da arrecadação. O efeito varia por setor, cadeia, regime e operação. Por isso, simulações com premissas explícitas são mais úteis do que promessas genéricas.',
  },
  {
    pergunta: 'O que a WLF faz na prática?',
    resposta:
      'A WLF lê documentos e cadastros, identifica riscos e inconsistências, organiza prioridades e entrega um plano de ação. Também orienta a adequação de cadastro e ERP e valida correções dentro do escopo contratado. A execução nos sistemas é da empresa, do contador ou do fornecedor do ERP.',
  },
  {
    pergunta: 'Quando devo começar?',
    resposta:
      'Antes de a mudança chegar ao seu documento fiscal. Revisar cadastro, testar ERP e simular preços e caixa leva tempo e depende de outras áreas. Começar com antecedência reduz o risco de decisões apressadas.',
  },
];

export const fontesOficiais = [
  {
    nome: 'Receita Federal — Reforma Tributária do Consumo',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    descricao: 'Materiais oficiais, perguntas e respostas e orientações da RFB.',
  },
  {
    nome: 'Ministério da Fazenda',
    url: 'https://www.gov.br/fazenda/pt-br',
    descricao: 'Notícias, atos e informações sobre a política tributária federal.',
  },
  {
    nome: 'Comitê Gestor do IBS (CGIBS)',
    url: 'https://www.cgibs.gov.br/',
    descricao: 'Regulamentação, atos e informações sobre a administração do IBS.',
  },
  {
    nome: 'Planalto — EC 132/2023',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
    descricao: 'Texto constitucional da reforma tributária.',
  },
  {
    nome: 'Planalto — LC 214/2025',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    descricao: 'Regulamentação do IBS, da CBS e do Imposto Seletivo.',
  },
  {
    nome: 'Planalto — LC 227/2026',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
    descricao: 'Instituição do CGIBS e normas gerais complementares.',
  },
  {
    nome: 'Planalto — Lei 15.588/2026',
    url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15588.htm',
    descricao: 'Regime de implementação gradual do Imposto Seletivo para 2027. O Capítulo IV produz efeitos a partir de 02/02/2027, conforme art. 40, III.',
  },
  {
    nome: 'Senado — PL 6.155/2026',
    url: 'https://www25.senado.leg.br/web/atividade/materias/-/materia/176914',
    descricao: 'Histórico legislativo do projeto que originou a Lei 15.588/2026, sancionada em 15/12/2026.',
  },
  {
    nome: 'Planalto — MP 1.399/2026 (texto original)',
    url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/mpv/mpv1399.htm',
    descricao: 'Medida provisória que deu origem ao regime gradual do Imposto Seletivo posteriormente incorporado à Lei 15.588/2026.',
  },
  {
    nome: 'Senado Federal — Resolução nº 61/2026',
    url: 'https://legis.senado.leg.br/norma/44612226/publicacao/44616287',
    descricao: 'Fixa a alíquota de referência da CBS em 10,5% para o exercício de 2027 e o redutor para determinadas operações com a administração pública.',
  },
  {
    nome: 'Ato Conjunto RFB/CGIBS nº 15/2026',
    url: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=155141',
    descricao: 'Regime transitório de recolhimento da CBS e do IBS para períodos de apuração de janeiro a outubro de 2027.',
  },
  {
    nome: 'Agência Brasil — homologação de acordo no STF sobre a Reforma (21/12/2026)',
    url: 'https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/toffoli-homologa-acordo-que-adia-reforma-tributaria-em-dois-meses',
    descricao: 'Notícia sobre a homologação individual, com eficácia imediata, do acordo que desloca a cobrança efetiva de CBS, IBS e IS para 01/03/2027; acompanhar o julgamento presencial, ainda sem data definida, e atos complementares.',
  },
  {
    nome: 'Folha de S.Paulo — pedido de destaque leva julgamento da Reforma ao Plenário presencial (21/12/2026)',
    url: 'https://www1.folha.uol.com.br/mercado/2026/12/fux-segue-toffoli-e-vota-por-adiar-reforma-tributaria-para-marco.shtml',
    descricao: 'Notícia sobre o pedido de destaque do ministro Flávio Dino, a interrupção da sessão virtual e a manutenção da eficácia da decisão individual de Dias Toffoli enquanto o julgamento presencial aguarda data.',
  },
  {
    nome: 'NF-e — Informe Técnico 2026.004 v1.00 (tabelas do Imposto Seletivo)',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=7%2FpL4JcNqWM%3D',
    descricao: 'Tabelas cClassTribIS (cClassIS e CSTIS) e NCMIS (NCM × EXTIPI), publicadas em 18/12/2026.',
  },
  {
    nome: 'NF-e/NFC-e — Nota Técnica 2026.013 v1.00 (Imposto Seletivo)',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=BEIigWk%2BJUg%3D',
    descricao: 'Leiaute e regras de validação do IS. Campos em produção previstos para 02/02/2027 e regras de validação para 15/03/2027.',
  },
  {
    nome: 'Portal Nacional da NF-e',
    url: 'https://www.nfe.fazenda.gov.br/',
    descricao: 'Notas técnicas, layouts e informações dos documentos fiscais eletrônicos.',
  },
  {
    nome: 'Portal Nacional da NFS-e',
    url: 'https://www.gov.br/nfse/pt-br',
    descricao: 'Padrão nacional da nota fiscal de serviço eletrônica.',
  },
  {
    nome: 'CONFAZ',
    url: 'https://www.confaz.fazenda.gov.br/',
    descricao: 'Convênios, ajustes e legislação estadual.',
  },
];
