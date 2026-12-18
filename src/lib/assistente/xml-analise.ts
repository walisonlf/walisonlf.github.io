import { extrairResumoNFe, type DocumentoNFeIA, type GrupoTributarioNFe } from '../nfe-xml.ts';
import { formatarMoeda } from '../format.ts';
import { analisarCest, analisarCfop } from './codigos-fiscais.ts';
import { criarAchado, consolidarRiscos, resumoRiscos, type ResumoRiscos } from './riscos.ts';
import {
  consultarCClassTribOficial,
  consultarCstIbsCbsOficial,
  consultarNcmOficial,
  normalizarCodigoFiscal,
  resumoClassificacaoOficial,
  resumoNcmOficial,
  versaoClassificacaoOficial,
} from './tabelas-oficiais.ts';
import type { Achado } from './tipos.ts';

export type GrupoXmlAnalisado = {
  indice: number;
  grupo: GrupoTributarioNFe;
  achados: Achado[];
};

export type AnaliseXml = {
  documento: DocumentoNFeIA;
  grupos: GrupoXmlAnalisado[];
  achados: Achado[];
  resumoRiscos: ResumoRiscos;
  interestadual: boolean;
  temIbsCbs: boolean;
  resumoTexto: string;
  limitacoes: string[];
};

const ROTULO_OPERACAO: Record<DocumentoNFeIA['tipoOperacao'], string> = {
  entrada: 'entrada',
  saida: 'saída',
  indefinida: 'indefinida',
};

function textoMoeda(valor: number | null): string {
  return valor === null ? 'não informado' : formatarMoeda(valor);
}

export function resumoXmlDocumento(documento: DocumentoNFeIA): string {
  const partes = [
    'NF-e modelo 55',
    documento.emissao ? 'Emissão: ' + documento.emissao : '',
    'Operação: ' + ROTULO_OPERACAO[documento.tipoOperacao],
    'UF: ' + (documento.ufOrigem ?? '-') + ' → ' + (documento.ufDestino ?? '-'),
    documento.quantidadeItens + ' item(ns)',
    documento.gruposTributarios.length + ' grupo(s) tributário(s)',
    'Valor da NF-e: ' + textoMoeda(documento.totais.valorDocumento),
  ];
  return partes.filter(Boolean).join(' · ');
}

type ContextoXml = {
  tipoOperacao: DocumentoNFeIA['tipoOperacao'];
  ufOrigem: string | null;
  ufDestino: string | null;
};

function analisarGrupo(grupo: GrupoTributarioNFe, indice: number, contexto: ContextoXml): Achado[] {
  const achados: Achado[] = [];
  const campo = (nome: string) => 'grupo ' + (indice + 1) + ' · ' + nome;
  const prefixo = 'xml-g' + (indice + 1);

  if (!grupo.ncm) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · identificação', severidade: 'inconsistencia',
      tipoAchado: 'erro-estrutural',
      campo: campo('NCM'), motivo: 'NCM não foi localizado neste grupo tributário.',
      consequencia: 'Sem NCM não é possível conferir a classificação do item nem o tratamento por NCM.',
      providencia: 'Confirmar o NCM no cadastro e no XML original antes de escriturar.',
      evidencia: 'Campo NCM ausente no grupo lido.',
      baseNormativa: 'Conferir obrigatoriedade e formato no layout vigente da NF-e.',
    }));
  } else {
    const ncm = consultarNcmOficial(grupo.ncm);
    if (ncm.codigo.length !== 8) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · NCM', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campo('NCM'), valor: grupo.ncm,
        motivo: 'NCM fora do formato de 8 dígitos (' + ncm.codigo.length + ' encontrado(s)).',
        consequencia: 'O código inválido pode gerar rejeição no documento e impede a conferência oficial da classificação.',
        providencia: 'Revisar o NCM no XML e confirmar o código de 8 dígitos na tabela oficial do Portal Único Siscomex.',
        evidencia: 'Campo NCM presente no grupo tributário.',
        baseNormativa: 'Tabela oficial de NCM — Portal Único Siscomex (' + resumoNcmOficial() + ').',
      }));
    } else if (!ncm.valido) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · NCM', severidade: 'inconsistencia',
        tipoAchado: 'codigo-inexistente',
        campo: campo('NCM'), valor: ncm.codigo,
        motivo: 'NCM ' + ncm.codigo + ' não consta da tabela oficial de NCM vigente (' + resumoNcmOficial() + ').',
        consequencia: 'O código pode ser rejeitado na validação do documento e indica que a classificação precisa ser confirmada.',
        providencia: 'Conferir o NCM na tabela oficial do Portal Único Siscomex e revisar a classificação fiscal do produto.',
        evidencia: 'Código ausente da tabela oficial carregada no assistente.',
        baseNormativa: 'Tabela oficial de NCM — Portal Único Siscomex (' + resumoNcmOficial() + ').',
      }));
    }
  }
  if (!grupo.cfop) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · operação', severidade: 'inconsistencia',
      tipoAchado: 'erro-estrutural',
      campo: campo('CFOP'), motivo: 'CFOP não foi localizado neste grupo tributário.',
      consequencia: 'A natureza da operação fica sem confirmação documental.',
      providencia: 'Conferir o CFOP no XML e a coerência com a operação real.',
      evidencia: 'Campo CFOP ausente no grupo lido.',
      baseNormativa: 'Conferir tabela e layout vigentes do CFOP.',
    }));
  } else {
    const cfop = analisarCfop(grupo.cfop);
    if (!cfop.formatoValido) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · CFOP', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campo('CFOP'), valor: grupo.cfop,
        motivo: 'CFOP fora do formato esperado: ' + cfop.problemas.join(' '),
        consequencia: 'O código inválido pode gerar rejeição do documento e indica preenchimento a corrigir.',
        providencia: 'Revisar o CFOP no XML e conferir o código na tabela oficial vigente do CFOP.',
        evidencia: 'Campo CFOP presente no grupo tributário, mas fora do padrão de 4 dígitos com primeiro dígito 1, 2, 3, 5, 6 ou 7.',
        baseNormativa: 'Tabela de CFOP vigente (CONFAZ) e layout da NF-e. A existência do código na tabela completa não é conferida nesta versão.',
      }));
    } else {
      const motivos: string[] = [];
      if (contexto.tipoOperacao !== 'indefinida' && cfop.tipoOperacao && cfop.tipoOperacao !== contexto.tipoOperacao) {
        motivos.push('o CFOP indica ' + (cfop.tipoOperacao === 'entrada' ? 'entrada' : 'saída') + ', mas o documento foi lido como ' + (contexto.tipoOperacao === 'entrada' ? 'entrada' : 'saída'));
      }
      const ufOrigem = contexto.ufOrigem;
      const ufDestino = contexto.ufDestino;
      if (cfop.abrangencia === 'interna' && ufOrigem && ufDestino && ufOrigem !== ufDestino) {
        motivos.push('o CFOP é de operação interna, mas o documento indica ' + ufOrigem + ' → ' + ufDestino);
      }
      if (cfop.abrangencia === 'interestadual' && ufOrigem && ufDestino && ufOrigem === ufDestino) {
        motivos.push('o CFOP é de operação interestadual, mas origem e destino estão em ' + ufOrigem);
      }
      if (cfop.abrangencia === 'exterior') {
        if (ufDestino && ufDestino !== 'EX') motivos.push('o CFOP é de operação com o exterior, mas o destino indicado é ' + ufDestino);
      } else if (ufDestino === 'EX') {
        motivos.push('o destino indicado é o exterior (EX), mas o CFOP é de operação ' + (cfop.abrangencia ?? 'não identificada'));
      }
      if (motivos.length > 0) {
        achados.push(criarAchado({
          prefixo, categoria: 'XML · CFOP fora de contexto', severidade: 'inconsistencia',
          tipoAchado: 'codigo-fora-de-contexto',
          campo: campo('CFOP'), valor: grupo.cfop,
          motivo: 'CFOP possivelmente fora de contexto: ' + motivos.join('; ') + '.',
          consequencia: 'A divergência entre o CFOP e a operação declarada pode indicar erro de preenchimento ou escrituração indevida.',
          providencia: 'Conferir o CFOP na tabela oficial e confirmar a operação real (entrada/saída, UF de origem e destino).',
          evidencia: 'Contexto lido no documento: operação ' + contexto.tipoOperacao + ', UF ' + (ufOrigem ?? '-') + ' → ' + (ufDestino ?? '-') + '.',
          baseNormativa: 'Tabela de CFOP vigente (CONFAZ) e regras de coerência com a operação; a existência do código na tabela completa não é conferida nesta versão.',
        }));
      }
    }
  }
  if (grupo.cest) {
    const cest = analisarCest(grupo.cest);
    if (!cest.formatoValido) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · CEST', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campo('CEST'), valor: grupo.cest,
        motivo: 'CEST fora do formato de 7 dígitos (' + cest.codigo.length + ' encontrado(s)).',
        consequencia: 'O código inválido pode gerar rejeição e impedir a conferência da substituição tributária.',
        providencia: 'Revisar o CEST no XML e conferir o código na tabela oficial de CEST.',
        evidencia: 'Campo CEST presente no grupo tributário.',
        baseNormativa: 'Convênios de ICMS-ST e tabela oficial de CEST. A existência do código na tabela completa não é conferida nesta versão.',
      }));
    }
  }
  if (!grupo.cstIcms && !grupo.csosn) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · ICMS', severidade: 'atencao',
      tipoAchado: 'erro-estrutural',
      campo: campo('CST/CSOSN'), motivo: 'Não há CST nem CSOSN de ICMS localizado neste grupo.',
      consequencia: 'Não é possível confirmar como o ICMS foi informado.',
      providencia: 'Conferir o grupo de ICMS no XML e o regime do emitente.',
      critico: false,
    }));
  }
  if (grupo.cstIcms && grupo.csosn) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · ICMS', severidade: 'inconsistencia',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('CST/CSOSN'), valor: 'CST ' + grupo.cstIcms + ' e CSOSN ' + grupo.csosn,
      motivo: 'O mesmo grupo informa CST e CSOSN simultaneamente.',
      consequencia: 'A combinação pode indicar preenchimento indevido e gerar rejeição ou interpretação divergente.',
      providencia: 'Confirmar o regime e manter apenas o conjunto aplicável (CST ou CSOSN).',
      evidencia: 'Ambos os campos presentes no grupo tributário.',
      baseNormativa: 'Conferir regras de validação e layout vigentes da NF-e.',
    }));
  }
  if (grupo.valorIcms > 0 && grupo.baseIcms === 0) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · ICMS', severidade: 'inconsistencia',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('base do ICMS'), valor: 'ICMS ' + textoMoeda(grupo.valorIcms) + ' com base zero',
      motivo: 'Há valor de ICMS informado sem base de cálculo correspondente.',
      consequencia: 'A memória de cálculo do ICMS fica inconsistente e pode dificultar a conferência da apuração.',
      providencia: 'Revisar a base e o valor do ICMS no documento e nos sistemas de origem.',
      evidencia: 'Base ICMS = 0 e valor ICMS > 0.',
    }));
  }
  if (grupo.valorIcmsSt > 0 && grupo.baseIcmsSt === 0) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · ICMS-ST', severidade: 'inconsistencia',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('base do ICMS-ST'), valor: 'ICMS-ST ' + textoMoeda(grupo.valorIcmsSt) + ' com base zero',
      motivo: 'Há valor de ICMS-ST informado sem base de cálculo de substituição.',
      consequencia: 'A composição do ICMS-ST não pode ser conferida e pode gerar divergência na escrituração.',
      providencia: 'Confirmar a base, a alíquota e o valor do ICMS-ST com a regra da UF de destino.',
      evidencia: 'Base ICMS-ST = 0 e valor ICMS-ST > 0.',
    }));
  }
  if (grupo.valorIpi > 0 && !grupo.cstIpi) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · IPI', severidade: 'atencao',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('CST do IPI'), valor: textoMoeda(grupo.valorIpi),
      motivo: 'Há valor de IPI sem CST de IPI localizado.',
      consequencia: 'A conferência do destaque do IPI fica incompleta.',
      providencia: 'Verificar o grupo de IPI no XML e o enquadramento do produto.',
    }));
  }
  if (grupo.valorPis > 0 && !grupo.cstPis) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · PIS', severidade: 'atencao',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('CST do PIS'), valor: textoMoeda(grupo.valorPis),
      motivo: 'Há valor de PIS sem CST de PIS localizado.',
      consequencia: 'A conferência do destaque e do crédito de PIS fica incompleta.',
      providencia: 'Verificar o grupo de PIS no XML e o regime de apuração.',
    }));
  }
  if (grupo.valorCofins > 0 && !grupo.cstCofins) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · COFINS', severidade: 'atencao',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('CST da COFINS'), valor: textoMoeda(grupo.valorCofins),
      motivo: 'Há valor de COFINS sem CST de COFINS localizado.',
      consequencia: 'A conferência do destaque e do crédito de COFINS fica incompleta.',
      providencia: 'Verificar o grupo de COFINS no XML e o regime de apuração.',
    }));
  }
  const totalIbsCbs = grupo.valorIbsUf + grupo.valorIbsMunicipio + grupo.valorCbs;
  if (totalIbsCbs > 0 && !grupo.cClassTrib) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · IBS/CBS', severidade: 'atencao',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('cClassTrib'), valor: textoMoeda(totalIbsCbs),
      motivo: 'Há valores de IBS/CBS sem cClassTrib localizado neste grupo.',
      consequencia: 'A classificação tributária do item fica sem o código que orienta o tratamento de IBS/CBS.',
      providencia: 'Conferir cClassTrib, CST de IBS/CBS e bases no XML e no cadastro.',
      baseNormativa: 'LC 214/2025 e layout vigente da NF-e.',
    }));
  }
  if (!grupo.cClassTrib && grupo.cstIcms && grupo.valorProdutos > 0 && grupo.cstIbsCbs) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · IBS/CBS', severidade: 'atencao',
      tipoAchado: 'divergencia-relacionamento',
      campo: campo('cClassTrib'), motivo: 'CST de IBS/CBS informado sem cClassTrib correspondente.',
      consequencia: 'A combinação de classificação tributária pode ficar incompleta.',
      providencia: 'Confirmar o cClassTrib aplicável ao produto antes de reemitir ou escriturar.',
      baseNormativa: 'LC 214/2025 e layout vigente da NF-e.',
    }));
  }
  const cstIbsOficial = grupo.cstIbsCbs ? consultarCstIbsCbsOficial(grupo.cstIbsCbs) : null;
  if (grupo.cstIbsCbs && !cstIbsOficial) {
    achados.push(criarAchado({
      prefixo, categoria: 'XML · IBS/CBS', severidade: 'inconsistencia',
      tipoAchado: 'codigo-inexistente',
      campo: campo('CST de IBS/CBS'), valor: grupo.cstIbsCbs,
      motivo: 'CST de IBS/CBS ' + grupo.cstIbsCbs + ' não consta da tabela oficial vigente (' + resumoClassificacaoOficial() + ').',
      consequencia: 'O código pode ser rejeitado na validação do documento e compromete a leitura do tratamento tributário.',
      providencia: 'Conferir o CST de IBS/CBS e o cClassTrib na tabela oficial de classificação tributária antes de reemitir ou escriturar.',
      evidencia: 'Código ausente da tabela oficial carregada no assistente.',
      baseNormativa: 'Tabela de Classificação Tributária IBS/CBS — ' + versaoClassificacaoOficial() + '.',
    }));
  }
  if (grupo.cClassTrib) {
    const codigoClasse = normalizarCodigoFiscal(grupo.cClassTrib);
    const classe = consultarCClassTribOficial(codigoClasse);
    if (codigoClasse.length !== 6) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · IBS/CBS', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campo('cClassTrib'), valor: grupo.cClassTrib,
        motivo: 'cClassTrib fora do formato de 6 dígitos (' + codigoClasse.length + ' encontrado(s)).',
        consequencia: 'O código inválido pode gerar rejeição no documento e impede a conferência oficial da classificação.',
        providencia: 'Revisar o cClassTrib no XML e confirmar o código na tabela oficial de classificação tributária.',
        baseNormativa: 'Tabela de Classificação Tributária IBS/CBS — ' + versaoClassificacaoOficial() + '.',
      }));
    } else if (!classe) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · IBS/CBS', severidade: 'inconsistencia',
        tipoAchado: 'codigo-inexistente',
        campo: campo('cClassTrib'), valor: codigoClasse,
        motivo: 'cClassTrib ' + codigoClasse + ' não consta da tabela oficial vigente (' + resumoClassificacaoOficial() + ').',
        consequencia: 'O código pode ser rejeitado na validação do documento e indica classificação tributária a confirmar.',
        providencia: 'Conferir o cClassTrib na tabela oficial e revisar a classificação tributária do item.',
        evidencia: 'Código ausente da tabela oficial carregada no assistente.',
        baseNormativa: 'Tabela de Classificação Tributária IBS/CBS — ' + versaoClassificacaoOficial() + '.',
      }));
    } else if (cstIbsOficial && cstIbsOficial.codigo !== classe.cst) {
      achados.push(criarAchado({
        prefixo, categoria: 'XML · IBS/CBS', severidade: 'inconsistencia',
        tipoAchado: 'divergencia-relacionamento',
        campo: campo('CST de IBS/CBS × cClassTrib'), valor: 'CST ' + cstIbsOficial.codigo + ' com cClassTrib ' + classe.codigo,
        motivo: 'O cClassTrib ' + classe.codigo + ' está vinculado ao CST ' + classe.cst + ' na tabela oficial, mas o XML informa CST ' + cstIbsOficial.codigo + '.',
        consequencia: 'A divergência entre CST e cClassTrib pode gerar rejeição ou tratamento tributário divergente.',
        providencia: 'Conferir o código na tabela oficial e alinhar CST de IBS/CBS e cClassTrib no XML e no cadastro.',
        evidencia: 'Vínculo oficial: ' + classe.codigo + ' → CST ' + classe.cst + ' (' + classe.nome + ').',
        baseNormativa: 'Tabela de Classificação Tributária IBS/CBS — ' + versaoClassificacaoOficial() + '.',
      }));
    }
  }
  return achados;
}

/**
 * Leitura local ampliada de NF-e. Reutiliza o extrator seguro (limite de 1 MB,
 * bloqueio de DTD/ENTITY, sem PII) e acrescenta verificações estruturais.
 * Nenhum achado aqui classifica automaticamente o documento como incorreto.
 */
export function analisarXmlNFe(xml: string): AnaliseXml {
  const documento = extrairResumoNFe(xml);
  const contexto: ContextoXml = {
    tipoOperacao: documento.tipoOperacao,
    ufOrigem: documento.ufOrigem,
    ufDestino: documento.ufDestino,
  };
  const grupos: GrupoXmlAnalisado[] = documento.gruposTributarios.map((grupo, indice) => ({
    indice,
    grupo,
    achados: analisarGrupo(grupo, indice, contexto),
  }));
  const achados: Achado[] = [];
  for (const grupo of grupos) achados.push(...grupo.achados);

  const temIbsCbs = documento.gruposTributarios.some((grupo) =>
    grupo.cstIbsCbs !== null || grupo.cClassTrib !== null ||
    grupo.valorIbsUf > 0 || grupo.valorIbsMunicipio > 0 || grupo.valorCbs > 0 ||
    grupo.baseIbsCbs > 0);
  const interestadual = Boolean(documento.ufOrigem && documento.ufDestino && documento.ufOrigem !== documento.ufDestino);

  if (documento.gruposTributarios.length === 0) {
    achados.push(criarAchado({
      prefixo: 'xml-doc', categoria: 'XML · estrutura', severidade: 'limitacao',
      tipoAchado: 'analise-complementar',
      motivo: 'Nenhum grupo tributário foi localizado no XML.',
      consequencia: 'Não é possível conferir NCM, CFOP, CST ou valores por item.',
      providencia: 'Confirmar se o arquivo é uma NF-e modelo 55 completa e se o layout está no padrão esperado.',
      evidencia: 'Zero grupos tributários extraídos.',
    }));
  }

  if (documento.gruposTributariosOmitidos > 0) {
    achados.push(criarAchado({
      prefixo: 'xml-doc', categoria: 'XML · limite de leitura', severidade: 'limitacao',
      tipoAchado: 'analise-complementar',
      motivo: documento.gruposTributariosOmitidos + ' grupo(s) tributário(s) ficaram acima do limite de ' + 30 + ' grupos desta leitura.',
      consequencia: 'A conferência não cobre todos os itens do documento.',
      providencia: 'Divida a análise ou confira os itens restantes diretamente no XML/sistema emissor.',
      evidencia: 'Valor potencial omitido: ' + textoMoeda(documento.totais.valorProdutos),
    }));
  }

  const somaProdutos = documento.gruposTributarios.reduce((total, grupo) => total + grupo.valorProdutos, 0);
  const totalProdutos = documento.totais.valorProdutos;
  if (documento.gruposTributariosOmitidos === 0 && totalProdutos !== null && totalProdutos > 0 &&
      somaProdutos > 0 && Math.abs(somaProdutos - totalProdutos) > 0.05) {
    achados.push(criarAchado({
      prefixo: 'xml-doc', categoria: 'XML · totais', severidade: 'atencao',
      tipoAchado: 'divergencia-relacionamento',
      campo: 'total de produtos',
      valor: 'grupos ' + textoMoeda(somaProdutos) + ' × total ' + textoMoeda(totalProdutos),
      motivo: 'A soma dos valores de produto dos grupos lidos difere do total informado no documento.',
      consequencia: 'Pode haver item sem grupo tributário, grupo omitido ou diferença de arredondamento.',
      providencia: 'Conferir a lista completa de itens e o grupo total do XML antes de usar os valores.',
      evidencia: 'Diferença de ' + textoMoeda(Math.abs(somaProdutos - totalProdutos)) + '.',
    }));
  }

  if (!temIbsCbs) {
    achados.push(criarAchado({
      prefixo: 'xml-doc', categoria: 'XML · IBS/CBS', severidade: 'informacao',
      tipoAchado: 'analise-complementar',
      campo: 'grupo IBS/CBS',
      motivo: 'O documento lido não informa CST, cClassTrib nem valores de IBS/CBS.',
      consequencia: 'Se a emissão já estiver no período de exigência desses campos, o preenchimento precisa ser confirmado.',
      providencia: 'Verificar o cronograma aplicável e o layout vigente; não concluir pela ausência sem essa conferência.',
      evidencia: 'Nenhum campo de IBS/CBS localizado nos grupos.',
      baseNormativa: 'LC 214/2025 e notas técnicas do Portal Nacional da NF-e (conferir versão vigente).',
    }));
  }

  if (interestadual) {
    achados.push(criarAchado({
      prefixo: 'xml-doc', categoria: 'XML · DIFAL', severidade: 'informacao',
      tipoAchado: 'risco',
      campo: 'DIFAL',
      motivo: 'Operação interestadual (' + documento.ufOrigem + ' → ' + documento.ufDestino + '). O DIFAL não é calculável com os campos agregados desta leitura.',
      consequencia: 'A ausência de cálculo de DIFAL aqui não confirma nem afasta a obrigação.',
      providencia: 'Conferir DIFAL na NF-e e na regra da UF de destino, separando operação para revenda, uso e consumo ou ativo.',
      evidencia: 'UF de origem diferente da UF de destino.',
      baseNormativa: 'Constituição Federal, art. 155, § 2º; convênios e regras da UF de destino.',
    }));
  }

  for (const alerta of documento.alertas) {
    achados.push(criarAchado({
      prefixo: 'xml-alerta', categoria: 'XML · alerta do extrator', severidade: 'atencao',
      tipoAchado: 'risco',
      motivo: alerta,
      consequencia: 'O extrator sinalizou uma condição que merece conferência humana.',
      providencia: 'Revisar o grupo indicado no XML original e confirmar com o responsável fiscal.',
    }));
  }

  const consolidados = consolidarRiscos(achados);
  const limitacoes = [
    'Leitura estrutural e agregada por grupo tributário: não recalcula alíquota, base, crédito, ICMS-ST ou DIFAL.',
    'NCM, CST de IBS/CBS e cClassTrib são conferidos contra as tabelas oficiais vigentes (' + resumoNcmOficial() + '; ' + resumoClassificacaoOficial() + '); a existência do código não confirma a classificação fiscal correta do produto.',
    'CFOP é conferido quanto ao formato e à coerência de contexto (entrada/saída e abrangência); CEST, quanto ao formato. A existência do CFOP e do CEST nas tabelas oficiais completas não é verificada porque essas tabelas ainda não estão integradas.',
    'Os achados indicam pontos de conferência; não classificam automaticamente o documento como incorreto.',
    'O arquivo e o resumo não saem do navegador nesta versão; nenhum dado pessoal é exibido.',
    'Limite de 1 MB e de 30 grupos tributários por leitura; DTD/ENTITY são bloqueados.',
  ];

  return {
    documento,
    grupos,
    achados: consolidados,
    resumoRiscos: resumoRiscos(consolidados),
    interestadual,
    temIbsCbs,
    resumoTexto: resumoXmlDocumento(documento),
    limitacoes,
  };
}
