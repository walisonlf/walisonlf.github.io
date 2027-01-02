/**
 * Conteúdo da página Reforma Tributária.
 * Revisão editorial: 02/01/2027 (comunicados conjuntos RFB/CGIBS de 23/12/2026
 * e 30/12/2026; Atos Conjuntos RFB/CGIBS nº 28/2026 e nº 29/2026, de 29/12/2026).
 * Legislação de referência: EC 132/2023, LC 214/2025 e LC 227/2026.
 * Regulamentação e cronograma devem ser conferidos nas fontes oficiais antes de decisões.
 */

export const revisaoReforma = '2027-01-02';

export type StatusInformacao = 'publicado' | 'regulamentacao' | 'projecao';

export const rotulosStatus: Record<StatusInformacao, string> = {
  publicado: 'Legislação publicada',
  regulamentacao: 'Regulamentação em evolução',
  projecao: 'Projeção / planejamento',
};

export const resumoReforma =
  'A reforma tributária do consumo substitui gradualmente ICMS, ISS, PIS e COFINS por IBS e CBS e cria o Imposto Seletivo. Em janeiro e fevereiro de 2027, os documentos já destacam CBS de 10,4% e IBS de 0,1% em caráter de teste, sem recolhimento até 28/02/2027, e permanece o regime tributário vigente em 31/12/2026 (PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS), conforme o comunicado conjunto RFB/CGIBS de 23/12/2026. A incidência e a cobrança de CBS, IBS e Imposto Seletivo começam em 01/03/2027, data comunicada como definitiva e improrrogável; a decisão homologada em 21/12/2026 tem eficácia imediata e o referendo do Plenário do STF, ainda pendente, não suspende essa eficácia. O Ato Conjunto RFB/CGIBS nº 28/2026, de 29/12/2026, estende o Programa Nacional de Conformidade Tributária a janeiro e fevereiro de 2027, com retificação até 28/02/2027; o Ato Conjunto nº 29/2026, da mesma data, fixa as alíquotas de 2027 (CBS de referência de 10,5% e aplicável de 10,4% sem lei específica; IBS de 0,05% estadual e 0,05% municipal). O split payment será implementado de forma gradual a partir de 2027, com conclusão prevista para 2028: na 1ª etapa o uso é opcional e restrito a operações entre empresas (B2B), fora o consumidor final pessoa física, conforme o comunicado conjunto RFB/CGIBS de 30/12/2026. A preparação de cadastros, ERP, documentos, preços, margem e caixa continua necessária.';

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
      'Contribuição federal que substitui o PIS e a COFINS. Em 2026 houve fase de teste, com CBS de 0,9% e IBS de 0,1% em destaque informativo. Em janeiro e fevereiro de 2027, o destaque já usa a alíquota real de 10,4%, em caráter de teste e sem recolhimento até 28/02/2027; até lá permanecem exigíveis PIS/Pasep e Cofins, além dos demais tributos do regime vigente em 31/12/2026. A cobrança efetiva da CBS começa em 01/03/2027, data definitiva comunicada por Receita Federal e CGIBS em 23/12/2026. A alíquota de referência da CBS para 2027 é 10,5% (Resolução do Senado nº 61/2026), com redutor legal de 0,1 ponto percentual, resultando nos 10,4% aplicáveis sem lei específica, conforme o Ato Conjunto RFB/CGIBS nº 29/2026, de 29/12/2026. Para 2028, não se deve repetir automaticamente o percentual de 2027.',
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
      'Destaque informativo de CBS (0,9%) e IBS (0,1%) nos documentos fiscais. O período de testes foi estendido a janeiro e fevereiro de 2027, já com as alíquotas reais de CBS 10,4% e IBS 0,1% em destaque, sem recolhimento até 28/02/2027, mantido nesse bimestre o regime tributário vigente em 31/12/2026 (comunicado conjunto RFB/CGIBS de 23/12/2026). A incidência e a cobrança de CBS, IBS e Imposto Seletivo começam em 01/03/2027, data comunicada como definitiva e improrrogável; o referendo do Plenário do STF, ainda pendente, não suspende a eficácia imediata da decisão homologada em 21/12/2026.',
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
      'Em janeiro e fevereiro de 2027, os documentos já destacam CBS de 10,4% e IBS de 0,1% (0,05% estadual e 0,05% municipal) em caráter de teste, sem recolhimento até 28/02/2027, e permanece o regime tributário vigente em 31/12/2026: PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS; o optante pelo Simples Nacional puro, sem opção pelo regime regular, só entra no destaque em março. A incidência e a cobrança de CBS, IBS e Imposto Seletivo começam em 01/03/2027, data definitiva e improrrogável segundo o comunicado conjunto RFB/CGIBS de 23/12/2026; a decisão homologada em 21/12/2026 tem eficácia imediata e o referendo do Plenário do STF, ainda pendente, não suspende essa eficácia. O pedido de destaque de 21/12/2026 levou a análise ao Plenário presencial, ainda sem data definida, e a decisão individual continua eficaz enquanto não houver nova deliberação. O Ato Conjunto RFB/CGIBS nº 28/2026, de 29/12/2026, estende o Programa Nacional de Conformidade Tributária a janeiro e fevereiro de 2027, com retificação até 28/02/2027; o Ato Conjunto nº 29/2026, da mesma data, fixa as alíquotas de 2027 (CBS de referência de 10,5% e aplicável de 10,4% sem lei específica). O Capítulo IV da Lei 15.588/2026 tem produção de efeitos legais prevista para 02/02/2027, mas o destaque e a cobrança do IS só começam em 01/03/2027. O split payment entra de forma gradual a partir de 2027, com conclusão prevista para 2028: na 1ª etapa o uso é opcional e restrito a operações entre empresas (B2B), fora o consumidor final pessoa física, conforme o comunicado conjunto RFB/CGIBS de 30/12/2026, sem alterar o início da cobrança em 01/03/2027. O Ato Conjunto RFB/CGIBS nº 15/2026 foi publicado para períodos de apuração de janeiro a outubro de 2027; sua aplicação aos meses de janeiro e fevereiro deve ser conferida à luz dos atos posteriores, sem presumir recolhimento de IBS/CBS nesse bimestre.',
    marcos: [
      'Jan–fev/2027: destaque de CBS 10,4% + IBS 0,1% em teste, sem recolhimento até 28/02/2027; permanecem PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS. Simples Nacional puro só entra no destaque em março.',
      'Cobrança de CBS, IBS e Imposto Seletivo a partir de 01/03/2027, data definitiva e improrrogável (comunicado conjunto RFB/CGIBS de 23/12/2026); o referendo do Plenário do STF, pendente, não suspende a eficácia imediata da decisão homologada em 21/12/2026.',
      'Ato Conjunto RFB/CGIBS nº 28/2026, de 29/12/2026: conformidade (PNCT) estendida a jan–fev/2027, com retificação até 28/02/2027. Ato Conjunto nº 29/2026, de 29/12/2026: alíquotas de 2027 (CBS referência 10,5%, aplicável 10,4%; IBS 0,05% estadual + 0,05% municipal).',
      'Imposto Seletivo: o Capítulo IV da Lei 15.588/2026 produz efeitos a partir de 02/02/2027 (art. 40, III).',
      'NF-e/NFC-e: NT 2026.013 v1.00 prevê campos do IS em produção a partir de 02/02/2027 e regras de validação em produção a partir de 15/03/2027; cronograma técnico distinto da vigência legal.',

      'Split payment gradual a partir de 2027, com conclusão prevista para 2028: 1ª etapa opcional e só entre empresas (B2B), fora o consumidor final pessoa física (comunicado conjunto RFB/CGIBS de 30/12/2026).',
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
      '2026 foi o ano de teste, com destaque informativo de CBS e IBS. O teste foi estendido a janeiro e fevereiro de 2027, já com destaque de CBS 10,4% e IBS 0,1% sem recolhimento até 28/02/2027, mantido nesse bimestre o regime tributário vigente em 31/12/2026. A empresa deve aproveitar o prazo para adaptar sistemas, cadastros e documentos antes da cobrança, que começa em 01/03/2027.',
  },
  {
    pergunta: 'Quando começa a cobrança efetiva de CBS, IBS e Imposto Seletivo?',
    resposta:
      'A incidência e a cobrança de CBS, IBS e Imposto Seletivo começam em 01/03/2027, data comunicada como definitiva e improrrogável por Receita Federal e CGIBS em 23/12/2026. A decisão homologada em 21/12/2026 tem eficácia imediata e o referendo do Plenário do STF, ainda pendente, não suspende essa eficácia. Em janeiro e fevereiro de 2027, o destaque de CBS 10,4% e IBS 0,1% é em caráter de teste, sem recolhimento até 28/02/2027 (o Simples Nacional puro só entra no destaque em março), e permanece o regime tributário vigente em 31/12/2026, com PIS/Pasep, Cofins, IPI, IOF-Seguros, ICMS e ISS. O Ato Conjunto RFB/CGIBS nº 28/2026, de 29/12/2026, estende a conformidade a jan–fev/2027 com retificação até 28/02/2027, e o Ato Conjunto nº 29/2026, da mesma data, fixa as alíquotas de 2027.'
  },
  {
    pergunta: 'O split payment já está valendo?',
    resposta:
      'O split payment está previsto na LC 214/2025 e entra de forma gradual a partir de 2027, com conclusão prevista para 2028. Pelo comunicado conjunto RFB/CGIBS de 30/12/2026, na 1ª etapa o uso é opcional e restrito a operações entre empresas (B2B), fora o consumidor final pessoa física, com as principais instituições financeiras aptas a oferecer a funcionalidade no 2º semestre de 2027, segundo a expectativa oficial. A implementação gradual não altera o início da cobrança de CBS e IBS em 01/03/2027, e o aproveitamento de créditos não depende exclusivamente do split payment.',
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
    nome: 'Receita Federal e CGIBS — comunicado conjunto de 23/12/2026 (destaque e cobrança em 01/03/2027)',
    url: 'https://www.gov.br/fazenda/pt-br/canais_atendimento/imprensa/notas-conjuntas/comite-gestor-do-IBS-e-receita-federal-emitem-comunicado-conjunto-sobre-adiamento-da-reforma-tributaria',
    descricao: 'Destaque de CBS 10,4% e IBS 0,1% em teste até 28/02/2027, sem recolhimento; cobrança e destaque do IS a partir de 01/03/2027.',
  },
  {
    nome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 28/2026 (conformidade até 28/02/2027)',
    url: 'https://www.cgibs.gov.br/upload/arquivos/202612/29230731-ato-conjunto-rfb-cgibs-28-29-12-dou.pdf',
    descricao: 'Estende o Programa Nacional de Conformidade Tributária a jan–fev/2027, com retificação até 28/02/2027.',
  },
  {
    nome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 29/2026 (alíquotas de 2027)',
    url: 'https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf',
    descricao: 'CBS de referência 10,5% e aplicável 10,4% sem lei específica; IBS 0,05% estadual e 0,05% municipal, com reduções e regimes específicos.',
  },
  {
    nome: 'Receita Federal — comunicado conjunto RFB/CGIBS de 30/12/2026 (split payment gradual)',
    url: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/dezembro/comunicado-conjunto-rfb-cgibs',
    descricao: 'Split payment gradual, opcional e B2B na 1ª etapa, conclusão prevista para 2028, sem alterar a cobrança em 01/03/2027.',
  },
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
