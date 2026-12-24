import { normalizarTexto } from '../assistente-fiscal.ts';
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
import { LIMITE_CSV_CARACTERES, type Achado } from './tipos.ts';

export { LIMITE_CSV_CARACTERES };

export type LinhaCadastro = {
  linha: number;
  codigo: string;
  descricao: string;
  ncm: string;
  cest: string;
  cfop: string;
  tipoOperacao: string;
  ufOrigem: string;
  ufDestino: string;
  cst: string;
  csosn: string;
  cstIbsCbs: string;
  cClassTrib: string;
  unidade: string;
  preco: string;
  cstPis: string;
  cstCofins: string;
  origem: string;
};

export type AuditoriaCadastro = {
  linhasLidas: number;
  colunasReconhecidas: string[];
  colunasIgnoradas: string[];
  achados: Achado[];
  pendenciasConfirmacao: string[];
  limitacoes: string[];
  resumoRiscos: ResumoRiscos;
};

const ALIASES: Record<string, string> = {
  codigo: 'codigo', cod: 'codigo', sku: 'codigo', id: 'codigo', item: 'codigo',
  descricao: 'descricao', produto: 'descricao', nome: 'descricao', descricaoproduto: 'descricao',
  ncm: 'ncm', ncmsh: 'ncm',
  cest: 'cest', cestcodigo: 'cest',
  cfop: 'cfop',
  tipooperacao: 'tipoOperacao', tiponf: 'tipoOperacao', tipodeoperacao: 'tipoOperacao',
  uforigem: 'ufOrigem', ufdestino: 'ufDestino', ufdest: 'ufDestino',
  cst: 'cst', csticms: 'cst', csticms2: 'cst', situacaotributariaicms: 'cst',
  csosn: 'csosn',
  cstibscbs: 'cstIbsCbs', cstibs: 'cstIbsCbs', cstcbs: 'cstIbsCbs',
  cclasstrib: 'cClassTrib', cclasstributo: 'cClassTrib', cclass: 'cClassTrib', classif: 'cClassTrib', classtrib: 'cClassTrib', codigoclasstrib: 'cClassTrib',
  unidade: 'unidade', un: 'unidade', und: 'unidade', unidademedida: 'unidade',
  preco: 'preco', precovenda: 'preco', valor: 'preco', valorvenda: 'preco', precounitario: 'preco',
  cstpis: 'cstPis', pis: 'cstPis',
  cstcofins: 'cstCofins', cofins: 'cstCofins',
  origem: 'origem',
};

const COLUNAS_PII = ['cpf', 'cnpj', 'email', 'telefone', 'celular', 'endereco', 'nascimento', 'contato'];

function chaveCabecalho(bruto: string): string {
  return normalizarTexto(bruto).replace(/\s+/g, '');
}

function detectarDelimitador(linha: string): ';' | ',' {
  let pontoEVirgula = 0;
  let virgula = 0;
  let entreAspas = false;
  for (const caractere of linha) {
    if (caractere === '"') entreAspas = !entreAspas;
    else if (!entreAspas && caractere === ';') pontoEVirgula += 1;
    else if (!entreAspas && caractere === ',') virgula += 1;
  }
  return pontoEVirgula >= virgula ? ';' : ',';
}

function analisarCsv(texto: string, delimitador: ';' | ','): string[][] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = '';
  let entreAspas = false;
  for (let i = 0; i < texto.length; i += 1) {
    const caractere = texto[i] ?? '';
    if (entreAspas) {
      if (caractere === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i += 1;
        } else {
          entreAspas = false;
        }
      } else {
        campo += caractere;
      }
      continue;
    }
    if (caractere === '"') {
      entreAspas = true;
    } else if (caractere === delimitador) {
      linha.push(campo.trim());
      campo = '';
    } else if (caractere === '\n') {
      linha.push(campo.trim());
      linhas.push(linha);
      linha = [];
      campo = '';
    } else if (caractere !== '\r') {
      campo += caractere;
    }
  }
  if (campo.length > 0 || linha.length > 0) {
    linha.push(campo.trim());
    linhas.push(linha);
  }
  return linhas.filter((item) => item.some((valor) => valor.length > 0));
}

function numeroDe(valor: string): number | null {
  if (!valor.trim()) return null;
  const normalizado = valor.includes(',')
    ? valor.replace(/\./g, '').replace(',', '.')
    : valor;
  const numero = Number(normalizado.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(numero) ? numero : null;
}

export const LIMITE_LINHAS_CADASTRO = 2000;

/**
 * Auditoria local de cadastro fiscal em CSV. Confere preenchimento e formato
 * dos campos, sem julgar o enquadramento tributário correto nem prometer
 * recuperação de crédito. Nenhum dado sai do navegador.
 */
export function auditarCadastroCsv(texto: string): AuditoriaCadastro {
  if (typeof texto !== 'string' || texto.trim().length === 0) {
    throw new Error('Selecione um arquivo CSV com o cadastro de produtos.');
  }
  if (texto.length > LIMITE_CSV_CARACTERES) {
    throw new Error('O CSV ultrapassa o limite de 1 MB para leitura local.');
  }
  const conteudo = texto.replace(/^\uFEFF/, '');
  const primeiraLinha = conteudo.split(/\r?\n/)[0] ?? '';
  const delimitador = detectarDelimitador(primeiraLinha);
  const tabela = analisarCsv(conteudo, delimitador);
  if (tabela.length < 2) throw new Error('O CSV precisa de uma linha de cabeçalho e pelo menos uma linha de produto.');
  if (tabela.length - 1 > LIMITE_LINHAS_CADASTRO) {
    throw new Error('O CSV excede o limite de ' + LIMITE_LINHAS_CADASTRO + ' linhas por auditoria.');
  }

  const cabecalho = tabela[0] ?? [];
  const mapaColunas = new Map<number, string>();
  const colunasReconhecidas: string[] = [];
  const colunasIgnoradas: string[] = [];
  const colunasPii: string[] = [];

  cabecalho.forEach((coluna, indice) => {
    const chave = chaveCabecalho(coluna);
    const reconhecida = ALIASES[chave];
    if (reconhecida) {
      if (!colunasReconhecidas.includes(reconhecida)) {
        mapaColunas.set(indice, reconhecida);
        colunasReconhecidas.push(reconhecida);
      }
    } else {
      colunasIgnoradas.push(coluna.trim() || 'coluna ' + (indice + 1));
      if (COLUNAS_PII.some((termo) => chave.includes(termo))) colunasPii.push(coluna.trim() || 'coluna ' + (indice + 1));
    }
  });

  if (!colunasReconhecidas.includes('ncm')) {
    throw new Error('O CSV precisa de uma coluna NCM reconhecida para a auditoria de cadastro.');
  }

  const achados: Achado[] = [];
  const codigos = new Map<string, number>();
  const linhas: LinhaCadastro[] = [];

  for (let i = 1; i < tabela.length; i += 1) {
    const celulas = tabela[i] ?? [];
    const bruto: Record<string, string> = {};
    for (const [indice, campo] of mapaColunas) {
      bruto[campo] = (celulas[indice] ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
    }
    const linha: LinhaCadastro = {
      linha: i + 1,
      codigo: bruto.codigo ?? '',
      descricao: bruto.descricao ?? '',
      ncm: bruto.ncm ?? '',
      cest: bruto.cest ?? '',
      cfop: bruto.cfop ?? '',
      tipoOperacao: bruto.tipoOperacao ?? '',
      ufOrigem: bruto.ufOrigem ?? '',
      ufDestino: bruto.ufDestino ?? '',
      cst: bruto.cst ?? '',
      csosn: bruto.csosn ?? '',
      cstIbsCbs: bruto.cstIbsCbs ?? '',
      cClassTrib: bruto.cClassTrib ?? '',
      unidade: bruto.unidade ?? '',
      preco: bruto.preco ?? '',
      cstPis: bruto.cstPis ?? '',
      cstCofins: bruto.cstCofins ?? '',
      origem: bruto.origem ?? '',
    };
    linhas.push(linha);

    const campoDaLinha = (nome: string) => 'linha ' + linha.linha + ' · ' + nome;
    if (!linha.codigo) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · identificação', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('código'), motivo: 'Código do produto vazio.',
        consequencia: 'O item não pode ser vinculado com segurança ao cadastro, ao documento ou ao estoque.',
        providencia: 'Atribuir código único e revisar possíveis duplicidades.',
      }));
    } else {
      const anterior = codigos.get(linha.codigo);
      if (anterior) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · duplicidade', severidade: 'inconsistencia',
          tipoAchado: 'divergencia-relacionamento',
          campo: campoDaLinha('código'), valor: linha.codigo,
          motivo: 'Código repetido (já aparece na linha ' + anterior + ').',
          consequencia: 'A duplicidade pode gerar divergência de saldo, preço ou tributação entre sistemas.',
          providencia: 'Consolidar o item e manter um único cadastro ativo.',
        }));
      } else {
        codigos.set(linha.codigo, linha.linha);
      }
    }

    if (!linha.descricao) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · descrição', severidade: 'atencao',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('descrição'), motivo: 'Descrição do produto vazia.',
        consequencia: 'Dificulta conferir se o produto cadastrado corresponde à operação e ao NCM.',
        providencia: 'Preencher descrição objetiva e específica.',
      }));
    }

    if (!linha.ncm) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · NCM', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('NCM'), motivo: 'NCM vazio.',
        consequencia: 'Sem NCM o cadastro não sustenta a conferência de classificação e tratamento tributário.',
        providencia: 'Confirmar o NCM do produto e preencher os 8 dígitos.',
      }));
    } else {
      const ncmOficial = consultarNcmOficial(linha.ncm);
      if (ncmOficial.codigo.length !== 8) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · NCM', severidade: 'inconsistencia',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha('NCM'), valor: linha.ncm,
          motivo: 'NCM não possui 8 dígitos (' + ncmOficial.codigo.length + ' encontrado(s)).',
          consequencia: 'O formato inválido pode gerar rejeição no documento fiscal e impedir a conferência da classificação.',
          providencia: 'Revisar o NCM e confirmar o código de 8 dígitos na tabela oficial do Portal Único Siscomex.',
          baseNormativa: 'Tabela oficial de NCM — Portal Único Siscomex (' + resumoNcmOficial() + ').',
        }));
      } else if (!ncmOficial.valido) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · NCM', severidade: 'inconsistencia',
          tipoAchado: 'codigo-inexistente',
          campo: campoDaLinha('NCM'), valor: ncmOficial.codigo,
          motivo: 'NCM ' + ncmOficial.codigo + ' não consta da tabela oficial de NCM vigente (' + resumoNcmOficial() + ').',
          consequencia: 'O código pode ser rejeitado na validação do documento e indica que a classificação precisa ser confirmada.',
          providencia: 'Conferir o NCM na tabela oficial do Portal Único Siscomex e revisar a classificação fiscal do produto.',
          evidencia: 'Código ausente da tabela oficial carregada no assistente.',
          baseNormativa: 'Tabela oficial de NCM — Portal Único Siscomex (' + resumoNcmOficial() + ').',
        }));
      }
    }

    if (!linha.cfop) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · CFOP', severidade: 'atencao',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('CFOP'), motivo: 'CFOP vazio.',
        consequencia: 'A natureza da operação não fica documentada no cadastro.',
        providencia: 'Confirmar o CFOP padrão para a operação e o destino.',
      }));
    } else {
      const cfop = analisarCfop(linha.cfop);
      if (!cfop.formatoValido) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · CFOP', severidade: 'inconsistencia',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha('CFOP'), valor: linha.cfop,
          motivo: 'CFOP fora do formato esperado: ' + cfop.problemas.join(' '),
          consequencia: 'O CFOP inválido pode causar rejeição ou escrituração indevida.',
          providencia: 'Conferir a tabela de CFOP vigente e corrigir o cadastro.',
          baseNormativa: 'Tabela de CFOP vigente (CONFAZ) e layout da NF-e. A existência do código na tabela completa não é conferida nesta versão.',
        }));
      } else {
        const motivos: string[] = [];
        const tipoInformado = normalizarTexto(linha.tipoOperacao).trim();
        if ((tipoInformado === 'entrada' || tipoInformado === 'saida') &&
            cfop.tipoOperacao && cfop.tipoOperacao !== tipoInformado) {
          motivos.push('o CFOP indica ' + (cfop.tipoOperacao === 'entrada' ? 'entrada' : 'saída') + ', mas o tipo de operação informado é ' + tipoInformado);
        }
        const ufOrigem = linha.ufOrigem.trim().toUpperCase();
        const ufDestino = linha.ufDestino.trim().toUpperCase();
        const ufValida = (uf: string) => uf === '' || /^[A-Z]{2}$/.test(uf);
        if (ufValida(ufOrigem) && ufValida(ufDestino)) {
          if (cfop.abrangencia === 'interna' && ufOrigem && ufDestino && ufOrigem !== ufDestino) {
            motivos.push('o CFOP é de operação interna, mas as UFs informadas são ' + ufOrigem + ' → ' + ufDestino);
          }
          if (cfop.abrangencia === 'interestadual' && ufOrigem && ufDestino && ufOrigem === ufDestino) {
            motivos.push('o CFOP é de operação interestadual, mas origem e destino estão em ' + ufOrigem);
          }
          if (cfop.abrangencia === 'exterior') {
            if (ufDestino && ufDestino !== 'EX') motivos.push('o CFOP é de operação com o exterior, mas o destino informado é ' + ufDestino);
          } else if (ufDestino === 'EX') {
            motivos.push('o destino informado é o exterior (EX), mas o CFOP é de operação ' + (cfop.abrangencia ?? 'não identificada'));
          }
        }
        if (motivos.length > 0) {
          achados.push(criarAchado({
            prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · CFOP fora de contexto', severidade: 'inconsistencia',
            tipoAchado: 'codigo-fora-de-contexto',
            campo: campoDaLinha('CFOP'), valor: linha.cfop,
            motivo: 'CFOP possivelmente fora de contexto: ' + motivos.join('; ') + '.',
            consequencia: 'A divergência entre o CFOP e o contexto informado pode indicar erro de cadastro ou escrituração indevida.',
            providencia: 'Conferir o CFOP na tabela oficial e confirmar a operação real (entrada/saída e UF de origem/destino).',
            evidencia: 'Contexto informado no CSV: operação ' + (tipoInformado || '-') + ', UF ' + (ufOrigem || '-') + ' → ' + (ufDestino || '-') + '.',
            baseNormativa: 'Tabela de CFOP vigente (CONFAZ) e regras de coerência com a operação. A existência do código na tabela completa não é conferida nesta versão.',
          }));
        }
      }
    }
    if (linha.tipoOperacao) {
      const tipoInformado = normalizarTexto(linha.tipoOperacao).trim();
      if (tipoInformado !== 'entrada' && tipoInformado !== 'saida') {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha + '-tipo', categoria: 'Cadastro · tipo de operação', severidade: 'atencao',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha('tipo de operação'), valor: linha.tipoOperacao,
          motivo: 'Tipo de operação fora dos valores reconhecidos (entrada ou saída).',
          consequencia: 'O contexto do CFOP não pode ser conferido com segurança.',
          providencia: 'Preencher a coluna tipoOperacao com entrada ou saida, ou removê-la.',
        }));
      }
    }
    if (linha.cest) {
      const cest = analisarCest(linha.cest);
      if (!cest.formatoValido) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha + '-cest', categoria: 'Cadastro · CEST', severidade: 'inconsistencia',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha('CEST'), valor: linha.cest,
          motivo: 'CEST fora do formato de 7 dígitos (' + cest.codigo.length + ' encontrado(s)).',
          consequencia: 'O código inválido pode causar rejeição e impedir a conferência da substituição tributária.',
          providencia: 'Revisar o CEST no cadastro e conferir o código na tabela oficial de CEST.',
          baseNormativa: 'Convênios de ICMS-ST e tabela oficial de CEST. A existência do código na tabela completa não é conferida nesta versão.',
        }));
      }
    }

    if (!linha.unidade) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · unidade', severidade: 'atencao',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('unidade'), motivo: 'Unidade comercial vazia.',
        consequencia: 'A quantidade e o valor unitário podem ser interpretados de forma divergente.',
        providencia: 'Preencher a unidade comercial utilizada na operação.',
      }));
    }

    const temCst = Boolean(linha.cst);
    const temCsosn = Boolean(linha.csosn);
    if (temCst && temCsosn) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · ICMS', severidade: 'inconsistencia',
        tipoAchado: 'divergencia-relacionamento',
        campo: campoDaLinha('CST/CSOSN'), valor: 'CST ' + linha.cst + ' · CSOSN ' + linha.csosn,
        motivo: 'CST de ICMS e CSOSN preenchidos ao mesmo tempo.',
        consequencia: 'A combinação é incompatível como regra de preenchimento e pode gerar rejeição ou tratamento divergente.',
        providencia: 'Confirmar o regime da empresa e manter somente o código aplicável.',
      }));
    }
    if (temCst && linha.cst.replace(/\D+/g, '').length !== 2) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · ICMS', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('CST'), valor: linha.cst, motivo: 'CST de ICMS não possui 2 dígitos.',
        consequencia: 'O código inválido pode impedir a validação do documento.',
        providencia: 'Conferir a tabela de CST vigente e corrigir o campo.',
      }));
    }
    if (temCsosn && !/^[123459][0-9]{2}$/.test(linha.csosn.replace(/\D+/g, ''))) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · ICMS', severidade: 'inconsistencia',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('CSOSN'), valor: linha.csosn, motivo: 'CSOSN fora do formato esperado (3 dígitos).',
        consequencia: 'O código inválido pode gerar rejeição no documento fiscal.',
        providencia: 'Conferir a tabela de CSOSN e corrigir o campo.',
      }));
    }
    if (!temCst && !temCsosn) {
      achados.push(criarAchado({
        prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · ICMS', severidade: 'atencao',
        tipoAchado: 'erro-estrutural',
        campo: campoDaLinha('CST/CSOSN'), motivo: 'Nem CST nem CSOSN informados.',
        consequencia: 'O cadastro não permite confirmar o tratamento de ICMS do item.',
        providencia: 'Confirmar se o regime exige CST ou CSOSN e preencher.',
      }));
    }
    const baseClassificacao = 'Tabela de Classificação Tributária IBS/CBS — ' + versaoClassificacaoOficial() + '.';
    let classeOficial: ReturnType<typeof consultarCClassTribOficial> = null;
    if (linha.cClassTrib) {
      const codigoClasse = normalizarCodigoFiscal(linha.cClassTrib);
      classeOficial = consultarCClassTribOficial(codigoClasse);
      if (codigoClasse.length !== 6) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · cClassTrib', severidade: 'inconsistencia',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha('cClassTrib'), valor: linha.cClassTrib,
          motivo: 'cClassTrib não possui 6 dígitos.',
          consequencia: 'O formato inválido pode impedir o preenchimento do grupo de IBS/CBS no documento.',
          providencia: 'Conferir a tabela de cClassTrib vigente e corrigir o código.',
          baseNormativa: baseClassificacao,
        }));
      } else if (!classeOficial) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · cClassTrib', severidade: 'inconsistencia',
          tipoAchado: 'codigo-inexistente',
          campo: campoDaLinha('cClassTrib'), valor: codigoClasse,
          motivo: 'cClassTrib ' + codigoClasse + ' não consta da tabela oficial vigente (' + resumoClassificacaoOficial() + ').',
          consequencia: 'O código pode ser rejeitado na validação do documento e indica classificação tributária a confirmar.',
          providencia: 'Conferir o cClassTrib na tabela oficial de classificação tributária e revisar a classificação do item.',
          evidencia: 'Código ausente da tabela oficial carregada no assistente.',
          baseNormativa: baseClassificacao,
        }));
      }
    }
    if (linha.cstIbsCbs) {
      const cstIbsOficial = consultarCstIbsCbsOficial(linha.cstIbsCbs);
      if (!cstIbsOficial) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha + '-cstibscbs', categoria: 'Cadastro · IBS/CBS', severidade: 'inconsistencia',
          tipoAchado: 'codigo-inexistente',
          campo: campoDaLinha('CST de IBS/CBS'), valor: linha.cstIbsCbs,
          motivo: 'CST de IBS/CBS ' + linha.cstIbsCbs + ' não consta da tabela oficial vigente (' + resumoClassificacaoOficial() + ').',
          consequencia: 'O código pode ser rejeitado na validação do documento e compromete a leitura do tratamento tributário.',
          providencia: 'Conferir o CST de IBS/CBS na tabela oficial de classificação tributária.',
          evidencia: 'Código ausente da tabela oficial carregada no assistente.',
          baseNormativa: baseClassificacao,
        }));
      } else if (classeOficial && classeOficial.cst !== cstIbsOficial.codigo) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha + '-cstibscbs', categoria: 'Cadastro · IBS/CBS', severidade: 'inconsistencia',
          tipoAchado: 'divergencia-relacionamento',
          campo: campoDaLinha('CST de IBS/CBS × cClassTrib'), valor: 'CST ' + cstIbsOficial.codigo + ' com cClassTrib ' + classeOficial.codigo,
          motivo: 'O cClassTrib ' + classeOficial.codigo + ' está vinculado ao CST ' + classeOficial.cst + ' na tabela oficial, mas o cadastro informa CST ' + cstIbsOficial.codigo + '.',
          consequencia: 'A divergência entre CST e cClassTrib pode gerar rejeição ou tratamento tributário divergente.',
          providencia: 'Conferir o código na tabela oficial e alinhar CST de IBS/CBS e cClassTrib no cadastro.',
          evidencia: 'Vínculo oficial: ' + classeOficial.codigo + ' → CST ' + classeOficial.cst + ' (' + classeOficial.nome + ').',
          baseNormativa: baseClassificacao,
        }));
      } else if (!linha.cClassTrib) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha + '-cstibscbs', categoria: 'Cadastro · IBS/CBS', severidade: 'atencao',
          tipoAchado: 'divergencia-relacionamento',
          campo: campoDaLinha('cClassTrib'), motivo: 'CST de IBS/CBS informado sem cClassTrib correspondente.',
          consequencia: 'A combinação de classificação tributária pode ficar incompleta.',
          providencia: 'Confirmar o cClassTrib aplicável ao item antes de usar o cadastro na emissão.',
          baseNormativa: baseClassificacao,
        }));
      }
    }
    for (const [campoCodigo, valor, rotulo] of [
      ['cstPis', linha.cstPis, 'CST de PIS'],
      ['cstCofins', linha.cstCofins, 'CST de COFINS'],
    ] as Array<[string, string, string]>) {
      if (valor && valor.replace(/\D+/g, '').length !== 2) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha + '-' + campoCodigo, categoria: 'Cadastro · PIS/COFINS', severidade: 'atencao',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha(rotulo), valor,
          motivo: rotulo + ' fora do formato de 2 dígitos.',
          consequencia: 'O código pode não ser aceito na geração do documento.',
          providencia: 'Conferir a tabela de CST de PIS/COFINS e corrigir o campo.',
        }));
      }
    }
    if (linha.preco) {
      const preco = numeroDe(linha.preco);
      if (preco === null) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · preço', severidade: 'atencao',
          tipoAchado: 'erro-estrutural',
          campo: campoDaLinha('preço'), valor: linha.preco, motivo: 'Preço não numérico.',
          consequencia: 'O valor pode ser interpretado de forma divergente em pedidos e notas.',
          providencia: 'Padronizar o preço em formato numérico.',
        }));
      } else if (preco <= 0) {
        achados.push(criarAchado({
          prefixo: 'cad-' + linha.linha, categoria: 'Cadastro · preço', severidade: 'atencao',
          tipoAchado: 'risco',
          campo: campoDaLinha('preço'), valor: linha.preco, motivo: 'Preço igual ou inferior a zero.',
          consequencia: 'Pode indicar item inativo, bonificação ou erro de cadastro.',
          providencia: 'Confirmar a condição do item e se o preço está correto.',
        }));
      }
    }
  }

  if (!colunasReconhecidas.some((coluna) => ['codigo', 'descricao', 'cfop', 'unidade'].includes(coluna))) {
    achados.push(criarAchado({
      prefixo: 'cad-cabecalho', categoria: 'Cadastro · cabeçalho', severidade: 'atencao',
      tipoAchado: 'analise-complementar',
      motivo: 'O CSV não contém colunas reconhecidas de código, descrição, CFOP ou unidade.',
      consequencia: 'A auditoria fica restrita ao NCM e não cobre os demais campos.',
      providencia: 'Incluir no cabeçalho colunas como codigo, descricao, ncm, cfop e unidade.',
    }));
  }
  if (colunasPii.length > 0) {
    achados.push(criarAchado({
      prefixo: 'cad-cabecalho', categoria: 'Cadastro · privacidade', severidade: 'informacao',
      tipoAchado: 'analise-complementar',
      motivo: 'Colunas com possível dado pessoal foram ignoradas: ' + colunasPii.slice(0, 5).join(', ') + '.',
      consequencia: 'O arquivo pode conter dados pessoais desnecessários para a auditoria fiscal.',
      providencia: 'Remover colunas de CPF, CNPJ, e-mail ou contato antes de exportar o cadastro.',
    }));
  }

  const consolidados = consolidarRiscos(achados);
  const semNcm = linhas.filter((linha) => !linha.ncm || normalizarCodigoFiscal(linha.ncm).length !== 8).length;
  const ncmForaDaTabela = linhas.filter((linha) => {
    const codigo = normalizarCodigoFiscal(linha.ncm);
    return codigo.length === 8 && !consultarNcmOficial(codigo).valido;
  }).length;
  const classeForaDaTabela = linhas.filter((linha) => {
    const codigo = normalizarCodigoFiscal(linha.cClassTrib);
    return codigo.length === 6 && !consultarCClassTribOficial(codigo);
  }).length;
  const semTributo = linhas.filter((linha) => !linha.cst && !linha.csosn).length;
  const pendenciasConfirmacao = [
    semNcm > 0 ? 'Confirmar o NCM de ' + semNcm + ' item(ns).' : '',
    ncmForaDaTabela > 0 ? 'Confirmar NCM fora da tabela oficial de ' + ncmForaDaTabela + ' item(ns).' : '',
    classeForaDaTabela > 0 ? 'Confirmar cClassTrib fora da tabela oficial de ' + classeForaDaTabela + ' item(ns).' : '',
    semTributo > 0 ? 'Confirmar CST/CSOSN de ' + semTributo + ' item(ns).' : '',
    'Validar com o responsável fiscal se os códigos correspondem à operação real; a auditoria confere formato, preenchimento e existência nas tabelas oficiais, não o enquadramento.',
  ].filter(Boolean);

  return {
    linhasLidas: linhas.length,
    colunasReconhecidas,
    colunasIgnoradas,
    achados: consolidados,
    pendenciasConfirmacao,
    limitacoes: [
      'Auditoria de preenchimento, formato e existência de códigos nas tabelas oficiais: não define NCM correto, CST aplicável, alíquota, crédito ou regime.',
      'NCM conferido contra a tabela oficial do Portal Único Siscomex (' + resumoNcmOficial() + '); CST de IBS/CBS e cClassTrib contra a tabela oficial (' + resumoClassificacaoOficial() + '). A existência do código não confirma a classificação correta do produto.',
      'O CFOP é conferido quanto ao formato e, quando o CSV traz as colunas opcionais tipoOperacao, ufOrigem e ufDestino, também quanto à coerência de contexto. O CEST, quando informado, é conferido quanto ao formato (7 dígitos); a existência de CFOP e CEST nas tabelas oficiais completas ainda não é conferida.',
      'Colunas não reconhecidas e possíveis dados pessoais são ignorados e não aparecem no resultado.',
      'Limite de 1 MB e 2.000 linhas por arquivo; o CSV não é armazenado nem enviado.',
      'Divergências apontadas exigem confirmação humana no cadastro oficial e nos documentos.',
    ],
    resumoRiscos: resumoRiscos(consolidados),
  };
}

