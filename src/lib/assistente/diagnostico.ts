import { avaliarDiagnostico, type RespostasDiagnostico } from '../ferramentas/diagnostico-guiado.ts';
import { achadosDeRespostas, consolidarRiscos, criarAchado, resumoRiscos, type ResumoRiscos } from './riscos.ts';
import {
  consultarCClassTribOficial,
  consultarCstIbsCbsOficial,
  consultarNcmOficial,
  normalizarCodigoFiscal,
  resumoClassificacaoOficial,
  resumoNcmOficial,
  versaoClassificacaoOficial,
  type InfoCClassTribOficial,
} from './tabelas-oficiais.ts';
import type { Achado, DadosColetados, NivelRisco } from './tipos.ts';

export type DiagnosticoOperacao = {
  achados: Achado[];
  tributosAvaliar: string[];
  documentosConfirmar: string[];
  providencias: string[];
  pendencias: string[];
  dadosConferidos: Array<{ rotulo: string; valor: string }>;
};

function texto(dados: DadosColetados, chave: string): string {
  const valor = dados[chave];
  return valor === undefined || valor === null ? '' : String(valor);
}

const ROTULOS: Record<string, string> = {
  regime: 'Regime tributário', ufOrigem: 'UF de origem', ufDestino: 'UF de destino',
  tipoOperacao: 'Tipo de operação', finalidade: 'Finalidade', ncm: 'NCM',
  documento: 'Documento', valor: 'Valor da operação', temSt: 'Indício de ICMS-ST',
  temCredito: 'Crédito ou retenção', receita: 'Receita', custo: 'Custo',
  tipoReceita: 'Natureza da operação', descricao: 'Descrição',
};

function listarDados(dados: DadosColetados): Array<{ rotulo: string; valor: string }> {
  const lista: Array<{ rotulo: string; valor: string }> = [];
  for (const [chave, valor] of Object.entries(dados)) {
    if (valor === undefined || valor === null || String(valor).trim() === '') continue;
    const rotulo = ROTULOS[chave] ?? chave;
    lista.push({ rotulo, valor: String(valor) });
  }
  return lista;
}

/** Diagnóstico guiado de operação: separa fato, hipótese e dado pendente. */
export function diagnosticarOperacao(dados: DadosColetados): DiagnosticoOperacao {
  const achados: Achado[] = [];
  const pendencias: string[] = [];
  const tributosAvaliar: string[] = [];
  const documentosConfirmar: string[] = [];
  const providencias: string[] = [];

  const regime = texto(dados, 'regime');
  const ufOrigem = texto(dados, 'ufOrigem');
  const ufDestino = texto(dados, 'ufDestino');
  const tipoOperacao = texto(dados, 'tipoOperacao');
  const finalidade = texto(dados, 'finalidade');
  const documento = texto(dados, 'documento');
  const ncm = texto(dados, 'ncm');
  const temSt = texto(dados, 'temSt');
  const temCredito = texto(dados, 'temCredito');
  const valor = typeof dados.valor === 'number' ? dados.valor : null;
  const interestadual = Boolean(ufOrigem && ufDestino && ufOrigem !== ufDestino);
  const ehServico = tipoOperacao === 'prestacao-servico' || finalidade === 'servico';
  const ehMercadoria = !ehServico && Boolean(tipoOperacao);

  if (regime === 'nao-sei') {
    achados.push(criarAchado({
      prefixo: 'op-regime', categoria: 'Operação · regime', severidade: 'limitacao',
      campo: 'regime', valor: 'não confirmado',
      motivo: 'O regime tributário não foi confirmado.',
      consequencia: 'A classificação de CST/CSOSN, créditos e obrigações pode variar conforme o regime.',
      providencia: 'Confirmar o regime antes de tratar a operação como definida.',
    }));
  }

  if (!finalidade) pendencias.push('Confirmar a finalidade do bem ou serviço (revenda, industrialização, uso e consumo, ativo ou serviço).');
  if (!documento) pendencias.push('Confirmar o documento fiscal envolvido e a operação que ele registra.');
  if (valor === null && (tipoOperacao === 'venda-mercadoria' || tipoOperacao === 'compra-mercadoria' || tipoOperacao === 'prestacao-servico')) {
    pendencias.push('Informar o valor da operação se quiser dimensionar o impacto financeiro.');
  }
  if (ehMercadoria && !ncm) pendencias.push('Informar o NCM do produto para permitir conferência de classificação e tratamento por NCM.');

  if (ehMercadoria) {
    tributosAvaliar.push('ICMS — operação própria (conferir CST ou CSOSN, base, alíquota e CFOP).');
    if (temSt === 'sim' || (interestadual && finalidade === 'revenda')) {
      tributosAvaliar.push('ICMS-ST — confirmar se o produto integra a substituição tributária na UF de destino.');
    }
    if (interestadual) {
      tributosAvaliar.push('DIFAL — confirmar a regra da UF de destino e a finalidade (revenda, uso e consumo ou ativo).');
    }
    tributosAvaliar.push('IPI — verificar se a operação é de industrialização ou equiparada.');
    tributosAvaliar.push('PIS e COFINS — confirmar regime, base, alíquota e direito a crédito.');
    tributosAvaliar.push('IBS e CBS — mapear a transição conforme o cronograma aplicável ao período.');
  } else if (ehServico) {
    tributosAvaliar.push('ISS — confirmar município de prestação e regra local.');
    tributosAvaliar.push('PIS e COFINS — confirmar regime e natureza da receita de serviço.');
    tributosAvaliar.push('IBS e CBS — mapear transição e eventual split payment no recebimento.');
    if (regime === 'simples') {
      achados.push(criarAchado({
        prefixo: 'op-servico-simples', categoria: 'Operação · serviço', severidade: 'atencao',
        campo: 'regime', valor: 'Simples Nacional',
        motivo: 'Prestação de serviço no Simples Nacional: a retenção de ISS e a emissão da NFS-e dependem do município e do tomador.',
        consequencia: 'A ausência de retenção ou de destaque pode gerar divergência com o tomador.',
        providencia: 'Confirmar a obrigatoriedade de retenção e o layout da NFS-e no município.',
        evidencia: 'Regime Simples Nacional informado com tipo de operação de serviço.',
      }));
    }
  } else if (regime) {
    achados.push(criarAchado({
      prefixo: 'op-tipo', categoria: 'Operação · escopo', severidade: 'limitacao',
      campo: 'tipoOperacao', motivo: 'O tipo de operação não foi informado.',
      consequencia: 'Não é possível listar os tributos candidatos com segurança.',
      providencia: 'Selecionar o tipo de operação e descrever o documento envolvido.',
    }));
  }

  if (temSt === 'nao-sei' || (interestadual && finalidade === 'revenda' && temSt !== 'sim' && temSt !== 'nao')) {
    achados.push(criarAchado({
      prefixo: 'op-st', categoria: 'Operação · ICMS-ST', severidade: 'limitacao',
      campo: 'temSt', valor: temSt || 'não informado',
      motivo: 'A aplicabilidade de ICMS-ST ainda não foi confirmada.',
      consequencia: 'O risco de DIFAL/ST não pode ser dimensionado sem confirmar produto, UF de destino e regra setorial.',
      providencia: 'Consultar a legislação da UF de destino e o enquadramento do produto (NCM/CEST) antes de decidir.',
      baseNormativa: 'Constituição Federal, art. 155, § 2º, e convênios/regras estaduais aplicáveis (confirmar vigência).',
    }));
  }

  if (temSt === 'sim') {
    achados.push(criarAchado({
      prefixo: 'op-st-sim', categoria: 'Operação · ICMS-ST', severidade: 'atencao',
      campo: 'temSt', valor: 'sim',
      motivo: 'Há indício de ICMS-ST na operação.',
      consequencia: 'Base, alíquota, margem de valor agregado e responsabilidade precisam ser confirmadas na regra aplicável.',
      providencia: 'Conferir NCM/CEST, UF de destino, regimes especiais e a memória de cálculo do ICMS-ST.',
      baseNormativa: 'Convênios e legislação estadual de ICMS-ST (confirmar vigência).',
    }));
  }

  if (temCredito === 'sim' || (temCredito === 'nao-sei' && (regime === 'real' || regime === 'presumido'))) {
    achados.push(criarAchado({
      prefixo: 'op-credito', categoria: 'Operação · créditos', severidade: temCredito === 'nao-sei' ? 'limitacao' : 'atencao',
      campo: 'temCredito', valor: temCredito || 'não informado',
      motivo: temCredito === 'nao-sei'
        ? 'Há crédito ou retenção a confirmar no regime informado.'
        : 'A operação pode envolver crédito ou retenção a confirmar.',
      consequencia: 'A tomada de crédito sem documento hábil e vínculo com a operação pode gerar glosa ou divergência.',
      providencia: 'Confirmar documento, vínculo com a operação e regra de crédito/retenção aplicável ao regime.',
      baseNormativa: 'Legislação de PIS/COFINS e regra específica do tributo (confirmar vigência).',
    }));
  }

  if (tipoOperacao === 'devolucao') {
    achados.push(criarAchado({
      prefixo: 'op-devolucao', categoria: 'Operação · devolução', severidade: 'atencao',
      campo: 'tipoOperacao', valor: 'devolução',
      motivo: 'Devolução exige vínculo com a operação original e CFOP/ajustes correspondentes.',
      consequencia: 'A devolução sem referência ao documento original pode gerar estorno ou crédito indevido.',
      providencia: 'Conferir nota original, motivo, CFOP de devolução e tratamento de ICMS, PIS e COFINS.',
      baseNormativa: 'Legislação de ICMS e PIS/COFINS aplicável à devolução (confirmar vigência).',
    }));
  }

  if (interestadual) {
    achados.push(criarAchado({
      prefixo: 'op-interestadual', categoria: 'Operação · interestadual', severidade: 'informacao',
      campo: 'UF', valor: ufOrigem + ' → ' + ufDestino,
      motivo: 'Operação interestadual entre ' + ufOrigem + ' e ' + ufDestino + '.',
      consequencia: 'A regra de DIFAL/ST e a alíquota interestadual dependem da UF de destino e da finalidade.',
      providencia: 'Conferir a regra da UF de destino e o cálculo no documento; não presumir alíquota.',
      evidencia: 'UF de origem diferente da UF de destino.',
      baseNormativa: 'Constituição Federal, art. 155, § 2º, e regras estaduais (confirmar vigência).',
    }));
  }

  if (documento === 'nao-sei') {
    achados.push(criarAchado({
      prefixo: 'op-documento', categoria: 'Operação · documento', severidade: 'limitacao',
      campo: 'documento', valor: 'não sei',
      motivo: 'O documento fiscal envolvido não foi confirmado.',
      consequencia: 'O campo, o layout e as obrigações acessórias podem variar conforme o documento.',
      providencia: 'Confirmar se a operação é registrada por NF-e, NFS-e, CT-e ou outro documento.',
    }));
  }

  if (documento === 'nfe' || ehMercadoria) documentosConfirmar.push('NF-e (modelo 55): itens, NCM, CFOP, CST/CSOSN, bases, alíquotas, ICMS-ST e IBS/CBS.');
  if (documento === 'nfse' || ehServico) documentosConfirmar.push('NFS-e: município de incidência, ISS, retenção e cronograma de IBS/CBS.');
  if (documento === 'cte') documentosConfirmar.push('CT-e: prestação de transporte, ICMS e vínculo com a NF-e.');
  documentosConfirmar.push('Comprovantes da operação, contrato/pedido e nota original quando houver devolução.');
  documentosConfirmar.push('Comprovantes de crédito ou retenção, quando houver.');

  providencias.push('Confirmar os dados pendentes antes de emitir, escriturar ou decidir.');
  if (interestadual) providencias.push('Conferir a regra da UF de destino para DIFAL e ICMS-ST.');
  if (ehMercadoria) providencias.push('Validar NCM e CFOP do item com o responsável fiscal.');
  providencias.push('Registrar a decisão e a base normativa aplicável para auditoria futura.');

  return {
    achados: consolidarRiscos(achados),
    tributosAvaliar,
    documentosConfirmar,
    providencias,
    pendencias,
    dadosConferidos: listarDados(dados),
  };
}

export type AuditoriaCodigos = {
  achados: Achado[];
  pendencias: string[];
  orientacao: string[];
};

export function auditarCodigos(dados: DadosColetados): AuditoriaCodigos {
  const achados: Achado[] = [];
  const pendencias: string[] = [];
  const orientacao: string[] = [];
  const regime = texto(dados, 'regime');
  const ncm = texto(dados, 'ncm');
  const cfop = texto(dados, 'cfop');
  const cst = texto(dados, 'cst');
  const csosn = texto(dados, 'csosn');
  const cstIbsCbs = texto(dados, 'cstIbsCbs');
  const cClassTrib = texto(dados, 'cClassTrib');

  if (!ncm && !cfop && !cst && !csosn && !cClassTrib && !cstIbsCbs) {
    achados.push(criarAchado({
      prefixo: 'cod-vazio', categoria: 'Códigos fiscais', severidade: 'limitacao',
      motivo: 'Nenhum código fiscal foi informado.',
      consequencia: 'Não há como conferir formato, existência oficial ou combinação de campos.',
      providencia: 'Informar NCM, CFOP, CST/CSOSN, CST de IBS/CBS ou cClassTrib do item.',
    }));
  }

  const baseNcm = 'Tabela oficial de NCM — Portal Único Siscomex (' + resumoNcmOficial() + ').';
  if (ncm) {
    const ncmOficial = consultarNcmOficial(ncm);
    if (ncmOficial.codigo.length !== 8) {
      achados.push(criarAchado({
        prefixo: 'cod-ncm', categoria: 'Códigos fiscais · NCM', severidade: 'inconsistencia',
        campo: 'NCM', valor: ncm,
        motivo: 'NCM fora do formato de 8 dígitos (' + ncmOficial.codigo.length + ' encontrado(s)).',
        consequencia: 'O formato inválido pode gerar rejeição no documento e impedir a conferência oficial da classificação.',
        providencia: 'Informar o NCM com 8 dígitos e conferir o código na tabela oficial do Portal Único Siscomex.',
        baseNormativa: baseNcm,
      }));
    } else if (!ncmOficial.valido) {
      achados.push(criarAchado({
        prefixo: 'cod-ncm', categoria: 'Códigos fiscais · NCM', severidade: 'inconsistencia',
        campo: 'NCM', valor: ncmOficial.codigo,
        motivo: 'NCM ' + ncmOficial.codigo + ' não consta da tabela oficial de NCM vigente (' + resumoNcmOficial() + ').',
        consequencia: 'O código pode ser rejeitado na validação do documento e indica que a classificação precisa ser confirmada.',
        providencia: 'Conferir o NCM na tabela oficial do Portal Único Siscomex e revisar a classificação fiscal do produto.',
        evidencia: 'Código ausente da tabela oficial carregada no assistente.',
        baseNormativa: baseNcm,
      }));
    } else {
      orientacao.push('NCM ' + ncmOficial.codigo + ' localizado na tabela oficial (' + resumoNcmOficial() + '); a existência do código não confirma a classificação fiscal correta do produto.');
    }
  }

  if (cfop) orientacao.push('CFOP deve ter 4 dígitos e corresponder à natureza e ao destino da operação.');

  if (cst && csosn) {
    achados.push(criarAchado({
      prefixo: 'cod-icms', categoria: 'Códigos fiscais · ICMS', severidade: 'inconsistencia',
      campo: 'CST/CSOSN', valor: 'CST ' + cst + ' e CSOSN ' + csosn,
      motivo: 'CST e CSOSN informados simultaneamente.',
      consequencia: 'A combinação é incompatível como regra de preenchimento do ICMS.',
      providencia: 'Confirmar o regime e manter somente CST ou CSOSN.',
    }));
  }
  if (regime === 'simples' && cst) {
    achados.push(criarAchado({
      prefixo: 'cod-simples-cst', categoria: 'Códigos fiscais · regime', severidade: 'atencao',
      campo: 'CST', valor: 'regime Simples Nacional',
      motivo: 'Regime Simples Nacional informado junto com CST de ICMS.',
      consequencia: 'Pode haver divergência entre o perfil de emissão configurado e o regime da empresa.',
      providencia: 'Confirmar se o emissor está configurado para CSOSN (Simples) ou se há situação específica que justifique o CST.',
    }));
  }
  if ((regime === 'real' || regime === 'presumido') && csosn) {
    achados.push(criarAchado({
      prefixo: 'cod-regular-csosn', categoria: 'Códigos fiscais · regime', severidade: 'atencao',
      campo: 'CSOSN', valor: 'regime ' + regime,
      motivo: 'Regime regular informado com CSOSN.',
      consequencia: 'A combinação pode ser rejeitada ou interpretada de forma divergente.',
      providencia: 'Confirmar o perfil de emissão e o conjunto de códigos aplicável ao regime.',
    }));
  }

  const baseClassificacao = 'Tabela de Classificação Tributária IBS/CBS — ' + versaoClassificacaoOficial() + '.';
  let classeOficial: InfoCClassTribOficial | null = null;
  if (cClassTrib) {
    const codigoClasse = normalizarCodigoFiscal(cClassTrib);
    classeOficial = consultarCClassTribOficial(codigoClasse);
    if (codigoClasse.length !== 6) {
      achados.push(criarAchado({
        prefixo: 'cod-cclasstrib', categoria: 'Códigos fiscais · IBS/CBS', severidade: 'inconsistencia',
        campo: 'cClassTrib', valor: cClassTrib,
        motivo: 'cClassTrib fora do formato de 6 dígitos (' + codigoClasse.length + ' encontrado(s)).',
        consequencia: 'O formato inválido pode gerar rejeição no documento e impedir a conferência oficial da classificação.',
        providencia: 'Informar o cClassTrib com 6 dígitos e conferir o código na tabela oficial de classificação tributária.',
        baseNormativa: baseClassificacao,
      }));
    } else if (!classeOficial) {
      achados.push(criarAchado({
        prefixo: 'cod-cclasstrib', categoria: 'Códigos fiscais · IBS/CBS', severidade: 'inconsistencia',
        campo: 'cClassTrib', valor: codigoClasse,
        motivo: 'cClassTrib ' + codigoClasse + ' não consta da tabela oficial vigente (' + resumoClassificacaoOficial() + ').',
        consequencia: 'O código pode ser rejeitado na validação do documento e indica classificação tributária a confirmar.',
        providencia: 'Conferir o cClassTrib na tabela oficial de classificação tributária e revisar a classificação do item.',
        evidencia: 'Código ausente da tabela oficial carregada no assistente.',
        baseNormativa: baseClassificacao,
      }));
    } else {
      orientacao.push('cClassTrib ' + classeOficial.codigo + ' localizado na tabela oficial (' + resumoClassificacaoOficial() + '), vinculado ao CST ' + classeOficial.cst + ' (' + classeOficial.nome + ').');
    }
  }

  if (cstIbsCbs) {
    const cstIbsOficial = consultarCstIbsCbsOficial(cstIbsCbs);
    if (!cstIbsOficial) {
      achados.push(criarAchado({
        prefixo: 'cod-cstibscbs', categoria: 'Códigos fiscais · IBS/CBS', severidade: 'inconsistencia',
        campo: 'CST de IBS/CBS', valor: cstIbsCbs,
        motivo: 'CST de IBS/CBS ' + cstIbsCbs + ' não consta da tabela oficial vigente (' + resumoClassificacaoOficial() + ').',
        consequencia: 'O código pode ser rejeitado na validação do documento e compromete a leitura do tratamento tributário.',
        providencia: 'Conferir o CST de IBS/CBS na tabela oficial de classificação tributária.',
        evidencia: 'Código ausente da tabela oficial carregada no assistente.',
        baseNormativa: baseClassificacao,
      }));
    } else if (classeOficial && classeOficial.cst !== cstIbsOficial.codigo) {
      achados.push(criarAchado({
        prefixo: 'cod-cstibscbs', categoria: 'Códigos fiscais · IBS/CBS', severidade: 'inconsistencia',
        campo: 'CST de IBS/CBS × cClassTrib', valor: 'CST ' + cstIbsOficial.codigo + ' com cClassTrib ' + classeOficial.codigo,
        motivo: 'O cClassTrib ' + classeOficial.codigo + ' está vinculado ao CST ' + classeOficial.cst + ' na tabela oficial, mas foi informado CST ' + cstIbsOficial.codigo + '.',
        consequencia: 'A divergência entre CST e cClassTrib pode gerar rejeição ou tratamento tributário divergente.',
        providencia: 'Conferir o código na tabela oficial e alinhar CST de IBS/CBS e cClassTrib.',
        evidencia: 'Vínculo oficial: ' + classeOficial.codigo + ' → CST ' + classeOficial.cst + ' (' + classeOficial.nome + ').',
        baseNormativa: baseClassificacao,
      }));
    } else if (classeOficial) {
      orientacao.push('CST de IBS/CBS ' + cstIbsOficial.codigo + ' compatível com o cClassTrib ' + classeOficial.codigo + ' na tabela oficial.');
    }
    if (!cClassTrib) {
      pendencias.push('Confirmar o cClassTrib correspondente ao CST de IBS/CBS informado.');
    }
  }

  if (cClassTrib && !cst && !csosn) {
    pendencias.push('Confirmar CST/CSOSN de ICMS do item, além do cClassTrib.');
  }
  if (!cClassTrib && !cstIbsCbs) {
    pendencias.push('Confirmar se o item já exige cClassTrib e CST de IBS/CBS conforme o cronograma e o layout vigente.');
  }
  if (!ncm) pendencias.push('Informar o NCM do produto.');
  if (!cfop) pendencias.push('Confirmar o CFOP aplicável à operação.');
  return { achados: consolidarRiscos(achados), pendencias, orientacao };
}

const RISCOS_PERGUNTAS: Array<{ campo: string; rotulo: string; tema: string }> = [
  { campo: 'cadastro-revisado', rotulo: 'O cadastro de produtos foi revisado nos últimos 12 meses?', tema: 'Cadastro' },
  { campo: 'xml-conferido', rotulo: 'Os XMLs de NF-e passam por conferência antes da escrituração?', tema: 'Documentos fiscais' },
  { campo: 'st-difal-documentado', rotulo: 'ICMS-ST e DIFAL têm premissas e documentos registrados?', tema: 'ICMS-ST / DIFAL' },
  { campo: 'creditos-com-evidencia', rotulo: 'Os créditos de PIS/COFINS possuem documento e vínculo com a operação?', tema: 'Créditos' },
  { campo: 'obrigacoes-em-dia', rotulo: 'As obrigações acessórias são entregues no prazo, sem retificações recorrentes?', tema: 'Obrigações acessórias' },
  { campo: 'controles-responsaveis', rotulo: 'Há responsáveis definidos e registro das decisões fiscais?', tema: 'Governança' },
];

export type DiagnosticoRiscos = {
  achados: Achado[];
  respondidos: number;
  resumo: ResumoRiscos;
};

export function diagnosticarRiscos(dados: DadosColetados): DiagnosticoRiscos {
  const respostas = RISCOS_PERGUNTAS.map((item) => ({
    campo: item.campo,
    rotulo: item.rotulo,
    tema: item.tema,
    valor: texto(dados, item.campo) || 'nao-sei',
  }));
  const achados = achadosDeRespostas(respostas);
  const respondidos = respostas.filter((item) => item.valor !== 'nao-sei' || dados[item.campo] !== undefined).length;
  return { achados, respondidos, resumo: resumoRiscos(achados) };
}

export type DiagnosticoTributario = {
  achados: Achado[];
  resumo: ResumoRiscos;
  pontuacao: number;
  pontuacaoMaxima: number;
  nivel: string;
  nivelRotulo: string;
  percentualExposicao: number;
  leituraGeral: string;
  prioridades: Array<{ titulo: string; nivel: string; acao: string; ferramenta: string }>;
  plano: { nome: string; preco: string; justificativa: string; href: string };
};

function dataAtualLocalISO(): string {
  const agora = new Date();
  const ano = String(agora.getFullYear()).padStart(4, '0');
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return ano + '-' + mes + '-' + dia;
}

export function diagnosticarTributario(dados: DadosColetados, data = dataAtualLocalISO()): DiagnosticoTributario {
  const respostas: RespostasDiagnostico = {};
  for (const chave of ['margem', 'caixa', 'preco', 'contratos', 'sistemas', 'dados', 'governanca'] as const) {
    const bruto = dados[chave];
    const numero = typeof bruto === 'number' ? bruto : Number(bruto);
    if (Number.isFinite(numero) && numero >= 0 && numero <= 3) respostaSegura(respostas, chave, numero);
  }
  const geradoEm = /^\d{4}-\d{2}-\d{2}$/.test(data) ? data + 'T12:00:00.000Z' : new Date().toISOString();
  const resultado = avaliarDiagnostico(respostas, geradoEm);
  const mapaNivel: Record<string, NivelRisco> = { baixa: 'baixo', moderada: 'medio', alta: 'alto', critica: 'critico' };
  const achados: Achado[] = resultado.dimensoes
    .filter((dimensao) => dimensao.valor > 0)
    .map((dimensao) => criarAchado({
      prefixo: 'diag-' + dimensao.id,
      categoria: 'Diagnóstico · ' + dimensao.titulo,
      severidade: dimensao.valor >= 2 ? 'inconsistencia' : 'atencao',
      nivel: mapaNivel[dimensao.nivel] ?? 'medio',
      campo: dimensao.titulo,
      valor: 'grau ' + dimensao.valor + ' de 3 (' + dimensao.nivelRotulo + ')',
      motivo: dimensao.leitura,
      consequencia: 'A exposição declarada nesta dimensão pode afetar preço, margem, caixa, dados ou governança na transição.',
      providencia: dimensao.acaoSugerida,
    }));
  const prioridades = resultado.prioridades.map((dimensao) => ({
    titulo: dimensao.titulo,
    nivel: dimensao.nivelRotulo,
    acao: dimensao.acaoSugerida,
    ferramenta: dimensao.ferramenta.rotulo,
  }));
  return {
    achados: consolidarRiscos(achados),
    resumo: resumoRiscos(achados),
    pontuacao: resultado.pontuacao,
    pontuacaoMaxima: resultado.pontuacaoMaxima,
    nivel: resultado.nivel,
    nivelRotulo: resultado.nivelRotulo,
    percentualExposicao: resultado.percentualExposicao,
    leituraGeral: resultado.resumo,
    prioridades,
    plano: {
      nome: resultado.plano.nome,
      preco: resultado.plano.preco,
      justificativa: resultado.plano.justificativa,
      href: resultado.plano.href,
    },
  };
}

function respostaSegura(
  destino: RespostasDiagnostico,
  chave: 'margem' | 'caixa' | 'preco' | 'contratos' | 'sistemas' | 'dados' | 'governanca',
  valor: number,
): void {
  destino[chave] = valor as 0 | 1 | 2 | 3;
}
