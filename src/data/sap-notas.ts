/**
 * Índice de SAP Notes explicitamente citadas em páginas públicas do SAP Help Portal.
 * Consulta editorial: 29/12/2026. O índice não reproduz o conteúdo restrito das Notes
 * nem confirma que alguma Note esteja instalada no landscape do leitor.
 */
export type FamiliaProdutoSap = 's4' | 'ecc' | 'especializado';
export type RegraAplicabilidadeSap = 'release' | 'cenario' | 'produto';

export type NotaSap = {
  ids: string[];
  titulo: string;
  produto: string;
  familia: FamiliaProdutoSap;
  modulos: string[];
  processo: string;
  objetos: string[];
  resumo: string;
  releases: string[];
  aplicabilidade: RegraAplicabilidadeSap;
  orientacao: string;
  ressalva: string;
  documentacao: string;
  documentacaoTitulo: string;
};

export const revisaoCatalogoNotas = '2026-12-29';

export const notasSap: NotaSap[] = [
  {
    ids: ['3556404'],
    titulo: 'CBS e IBS no procedimento de pricing RVABRA',
    produto: 'SAP S/4HANA On-Premise / Cloud Private Edition',
    familia: 's4',
    modulos: ['SD', 'FI-LOC-LO-BR'],
    processo: 'Vendas, faturamento e cálculo de impostos',
    objetos: ['RVABRA', 'J_1BNFTXCONDV', 'V/05', 'V/06', 'V/08', 'VK11', 'OBCN', 'FS00', 'SM34'],
    resumo: 'A documentação SAP descreve a inclusão do cálculo e do mapeamento de CBS/IBS para campos da Nota Fiscal no procedimento de pricing RVABRA.',
    releases: ['2023 SPS04', '2022 SPS06', '2021 SPS08', '2020 SPS10'],
    aplicabilidade: 'release',
    orientacao: 'Compare o release instalado com as versões listadas no SAP Help. A própria página informa que, em uma versão listada ou superior, não é necessário implementar a Note para obter a inovação descrita.',
    ressalva: 'Aplicável ao procedimento RVABRA e à localização Brasil documentada. Não presumir que altere RVXBRE, RVXBRF ou TAXBRA.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/faa6590511054ff4a6a054879957a7c3.html?locale=en-US',
    documentacaoTitulo: 'Inclusion of Taxes in RVABRA Pricing Procedure',
  },
  {
    ids: ['3609635', '3619306', '3624057', '3618181'],
    titulo: 'Situação tributária CBS/IBS em vendas — conjunto de Notes relacionado',
    produto: 'SAP S/4HANA On-Premise / Cloud Private Edition',
    familia: 's4',
    modulos: ['SD', 'FI-LOC-LO-BR'],
    processo: 'Cadastro de situação tributária em pedidos, remessas e faturamento',
    objetos: ['VBAP', 'LIPS', 'VBRP', 'J_1BSDICA', 'VF01', 'J_1BTAX_SITN', 'S_ERX_29000564'],
    resumo: 'A página SAP sobre situação tributária CBS/IBS em vendas lista estas quatro SAP Notes no contexto da funcionalidade. A situação é determinada a partir da categoria de item de vendas e segue para pedido, entrega, faturamento e Nota Fiscal.',
    releases: ['2022 SPS07', '2021 SPS09', '2020 SPS11', '1909 SPS13', '1809 SPS15', '1709 SPS17'],
    aplicabilidade: 'release',
    orientacao: 'O SAP Help lista o conjunto de Notes para as versões indicadas e superiores. Consulte cada ID individualmente no SAP for Me para identificar o conteúdo, pré-requisitos e correções já incorporadas ao seu Support Package.',
    ressalva: 'O portal público agrupa os quatro IDs na página da funcionalidade; este registro não atribui uma correção específica a cada Note. Confirme também o nome da atividade/transação exibida na sua edição e idioma.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/be49e84fe7ea4ff6956386a7b6e77f40.html',
    documentacaoTitulo: 'CBS and IBS Tax Situation for Sales',
  },
  {
    ids: ['3694434'],
    titulo: 'Determinação tributária com situação CBS/IBS para MM',
    produto: 'SAP S/4HANA On-Premise / Cloud Private Edition',
    familia: 's4',
    modulos: ['MM', 'FI-LOC-MM-BR'],
    processo: 'Compras, recebimento e movimentações de mercadorias',
    objetos: ['J_1B_TAXCOM', 'J_1B_TAX_SITUATION', 'CL_J_1B_NF_IV_TAX_CALC', 'J_1B_GET_TAX_FIELDS'],
    resumo: 'O SAP Help descreve a ampliação da determinação de impostos em compras e movimentos de mercadorias, incluindo situação tributária CBS/IBS na estrutura brasileira KOM* e regras para determinar alíquotas por código de situação.',
    releases: ['2025 FPS02', '2023 SPS06', '2022 SPS08', '2021 SPS10', '2020 SPS12', '1909 SPS14', '1809 SPS16', '1709 SPS18'],
    aplicabilidade: 'release',
    orientacao: 'A página SAP direciona à Note 3694434 para o guia de implementação das regras de determinação de alíquota por situação tributária em compras e movimentos de mercadorias. Leia o anexo e os passos manuais antes de configurar.',
    ressalva: 'A determinação deve ser validada por cenário de compra, tipo de movimento, material, código de imposto e versão do componente FI-LOC-MM-BR.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/5e47978db37444c180bd7a6575f28621.html?locale=en-US&version=LATEST',
    documentacaoTitulo: 'Enhanced Tax Determination with Tax Situation for CBS and IBS for Materials Management',
  },
  {
    ids: ['3776373'],
    titulo: 'CBS/IBS em RVXBRE e RVXBRF para vendas com entrega futura',
    produto: 'SAP S/4HANA On-Premise / Cloud Private Edition',
    familia: 's4',
    modulos: ['SD', 'FI-LOC-SD-BR'],
    processo: 'Vendas com entrega futura',
    objetos: ['RVXBRE', 'RVXBRF', 'J_1BNFTXCONDV'],
    resumo: 'O SAP Help descreve a inclusão de tipos de condição CBS/IBS nos procedimentos RVXBRE e RVXBRF e o mapeamento para os campos tributários da Nota Fiscal.',
    releases: ['2025 FPS02', '2023 SPS07', '2022 SPS09', '2021 SPS11', '2020 SPS13', '1909 SPS15', '1809 SPS17', '1709 SPS19'],
    aplicabilidade: 'cenario',
    orientacao: 'A página determina aplicar a Note 3776373 e executar as etapas manuais para ativar as condições CBS/IBS nos procedimentos RVXBRE/RVXBRF e mapear os campos em J_1BNFTXCONDV.',
    ressalva: 'Somente para cenários de venda com entrega futura que utilizem esses procedimentos. Não aplicar automaticamente ao RVABRA nem a todo fluxo SD.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/402dd1b6478948d3904e1e35fc3a14d9.html',
    documentacaoTitulo: 'Inclusion of CBS and IBS Taxes in RVXBRE and RVXBRF Pricing Procedures for Future Delivery Sales Scenarios',
  },
  {
    ids: ['3792741', '3804101'],
    titulo: 'CBS/IBS como valores não estatísticos na Nota Fiscal',
    produto: 'SAP S/4HANA On-Premise / Cloud Private Edition',
    familia: 's4',
    modulos: ['FI', 'SD', 'MM', 'FI-LOC-LO-BR'],
    processo: 'Compras, vendas, total da Nota Fiscal e contabilização',
    objetos: ['J_1B_NF_VALUE_DETERMINATION', 'NF_TOT_WO_TXRFRM_TX'],
    resumo: 'O SAP Help informa que, a partir de 2027, CBS/IBS passam a compor os totais da Nota Fiscal e gerar lançamentos contábeis nos processos de compras e vendas. Também descreve o campo NF_TOT_WO_TXRFRM_TX para apresentar o total sem os tributos da Reforma.',
    releases: ['2025 FPS03', '2023 SPS07', '2022 SPS09', '2021 SPS11', '2020 SPS13', '1909 SPS15', '1809 SPS17', '1709 SPS19'],
    aplicabilidade: 'release',
    orientacao: 'O portal SAP lista as Notes 3792741 e 3804101 para essa funcionalidade e informa que versões listadas ou superiores não precisam implementar a Note para obtê-la. Confirmar qual entrega e pré-requisito corresponde ao seu release no SAP for Me.',
    ressalva: 'Avaliar os efeitos sobre totais da Nota Fiscal, valores estatísticos/não estatísticos, FI e documentos de devolução/cancelamento que referenciem documentos de 2026.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/ba014e247804481aaab61ae5206e0c9b.html?ai=true',
    documentacaoTitulo: 'CBS and IBS Taxes as Nonstatistical Values in Nota Fiscal',
  },
  {
    ids: ['3676569'],
    titulo: 'Ajustes de base no leiaute nacional da NFS-e',
    produto: 'SAP S/4HANA — localização Brasil / NFS-e nacional',
    familia: 's4',
    modulos: ['NFS-e', 'FI-LOC-LO-BR'],
    processo: 'Serviços, NFS-e e grupos vAjusteBC/docAjusteBC',
    objetos: ['vAjusteBCIBSCBSComExt', 'vAjusteBC', 'docAjusteBC', 'NFS-e Nacional'],
    resumo: 'A documentação SAP do leiaute nacional da NFS-e determina seguir as instruções da Note 3676569 quando o cenário de negócio utiliza os grupos vAjusteBC ou docAjusteBC.',
    releases: ['A página pública consultada não informa uma matriz de releases para esta Note.'],
    aplicabilidade: 'cenario',
    orientacao: 'Só considerar quando a empresa efetivamente utiliza os grupos de ajuste da base indicados na documentação. A equipe deve validar o leiaute, a Technical Note 009 e a Note no SAP for Me.',
    ressalva: 'Não generalizar para toda emissão de NFS-e. Confirmar componente, release, provedor/mensageria e cenário de negócio.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/538afcbe2607467d80d849c6885920e2.html',
    documentacaoTitulo: 'National NFS-e Layout Enhancements',
  },
  {
    ids: ['3644470'],
    titulo: 'CBS/IBS no procedimento TAXBRJ — IS-Utilities',
    produto: 'SAP S/4HANA / SAP S/4HANA Cloud Private Edition — Utilities',
    familia: 'especializado',
    modulos: ['IS-U', 'FI-LOC-UT-BR'],
    processo: 'Utilities / cálculo tributário TAXBRJ',
    objetos: ['TAXBRJ', 'J_1BNFTXCONDMMV', 'BADI_ISU_BR_TAXES_HANDLER', 'J1BTAX', 'J1BATX', 'FV11', 'TE011BR'],
    resumo: 'A documentação SAP descreve inclusão de cálculo e mapeamento de CBS/IBS no procedimento TAXBRJ para cenários do setor de Utilities (IS-U).',
    releases: ['2025 FPS01', '2023 SPS05', '2022 SPS07', '2021 SPS09', '2020 SPS11', '1909 SPS13', '1809 SPS15', '1709 SPS17'],
    aplicabilidade: 'produto',
    orientacao: 'Consultar somente quando o landscape utilizar a solução SAP Utilities e o procedimento TAXBRJ. A documentação relaciona atividades de customizing e BAdI específicas do setor.',
    ressalva: 'Escopo especializado. Não aplicar os objetos IS-U a uma instalação SAP S/4HANA Finance/SD/MM comum.',
    documentacao: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/3e7d847ab6184b5db2a22b34770d8a2e.html?ai=true',
    documentacaoTitulo: 'IS-Utilities: Inclusion of Taxes in TAXBRJ Tax Procedure',
  },
  {
    ids: ['3810005'],
    titulo: 'CBS/IBS monofásicos no procedimento TAXBRA — SAP ERP (ECC)',
    produto: 'SAP ERP 6.0 (ECC) — não é referência automática para S/4HANA',
    familia: 'ecc',
    modulos: ['MM', 'FI-LOC-MM-BR'],
    processo: 'Compras / tributação monofásica no TAXBRA',
    objetos: ['TAXBRA', 'J_1BNFTXCONDMMV', 'M/03', 'OBQ1', 'FV11', 'OBQ3', 'OBQ2'],
    resumo: 'O SAP Help do produto SAP ERP descreve a inclusão de cálculo e mapeamento de CBS/IBS monofásicos no procedimento TAXBRA para compras e lista a Note 3810005.',
    releases: ['6.0 EHP8 SP27', '6.0 EHP7 SP34', '6.0 EHP6 SP39'],
    aplicabilidade: 'produto',
    orientacao: 'Este registro está separado para evitar confusão: a página de origem é do SAP ERP. Não usar a Note como instrução para S/4HANA sem uma referência SAP específica para a edição instalada.',
    ressalva: 'ECC / SAP ERP. Escopo monofásico em compras; não é a referência geral para o TAXBRA de qualquer landscape S/4HANA.',
    documentacao: 'https://help.sap.com/docs/SAP_ERP/063e7e5f4d7f4fc0be08565793a9b941/d09fe9381292477a853af716cf1ea2e2.html',
    documentacaoTitulo: 'Inclusion of Taxes in TAXBRA Pricing Procedure for Monophasic Taxation',
  },
];

export const modulosFiltroNotas = [
  { value: 'all', label: 'Todos os módulos' },
  { value: 'SD', label: 'SD / Vendas' },
  { value: 'MM', label: 'MM / Compras' },
  { value: 'FI', label: 'FI / Contabilidade' },
  { value: 'NFS-e', label: 'NFS-e / Serviços' },
  { value: 'IS-U', label: 'IS-U / Utilities' },
];
