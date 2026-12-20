import {
  LIMITE_PERGUNTA,
  ROTULOS_TIPO_ASSISTENTE,
  buscarNaBase,
  montarMensagemWhatsAppAssistente,
  sanitizarPergunta,
  type EntradaAssistente,
  type ResultadoConsulta,
} from '../lib/assistente-fiscal';
import { urlWhatsAppComTexto } from '../lib/whatsapp';
import { adicionarFonteDossie, type EntradaDossiePesquisa } from '../lib/assistente/dossie-pesquisa';
import { atividadePorId } from '../lib/assistente/atividades';
import {
  ETAPAS_WORKSPACE,
  atualizarDados,
  avancar,
  criarWorkspace,
  limparWorkspace,
  marcarRelatorio,
  marcarVerificado,
  registrarResposta,
  selecionarAtividade,
  voltar,
  type EstadoWorkspace,
} from '../lib/assistente/workspace';
import { camposDaEtapa, type CampoColeta } from '../lib/assistente/coleta';
import { executarAnalise } from '../lib/assistente/motor';
import { analisarXmlNFe } from '../lib/assistente/xml-analise';
import { analisarArquivoSped, LIMITE_ARQUIVO_SPED_BYTES } from '../lib/assistente/sped';
import { htmlRelatorio } from '../lib/assistente/relatorio';
import { LIMITE_CSV_CARACTERES } from '../lib/assistente/cadastro';
import {
  AVISO_RELATORIO,
  ROTULOS_INTENCAO,
  ROTULOS_RISCO,
  ROTULOS_STATUS_FONTE,
  ROTULOS_TIPO_ACHADO,
  type Achado,
  type DadosColetados,
  type FonteRastreavel,
  type MemoriaCalculo,
  type RelatorioAssistente,
  type RespostaAssistente,
  type SecaoResposta,
  type TabelaResposta,
} from '../lib/assistente/tipos';

const LIMITE_TEXTO_USUARIO = LIMITE_PERGUNTA - 180;

const ROTULOS_SEVERIDADE: Record<string, string> = {
  inconsistencia: 'Inconsistência',
  atencao: 'Ponto de atenção',
  informacao: 'Informação',
  limitacao: 'Limitação / informação insuficiente',
};

function elemento<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  classe = '',
  texto = '',
): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag);
  if (classe) item.className = classe;
  if (texto) item.textContent = texto;
  return item;
}

function linkSeguro(href: string): string | null {
  if (/^\/(?!\/)[a-z0-9\-/?#=&._~]*$/i.test(href)) return href;
  if (/^https:\/\/[^\s]+$/i.test(href)) return href;
  return null;
}

function fonteHttpsParaIA(entrada: EntradaAssistente): { fonteNome: string; fonteUrl: string } {
  const oficial = entrada.fonteOficial;
  if (oficial && /^https:\/\/\S+$/i.test(oficial.url)) {
    return { fonteNome: oficial.nome, fonteUrl: oficial.url };
  }
  if (/^https:\/\/\S+$/i.test(entrada.fonteUrl)) {
    return { fonteNome: entrada.fonteNome, fonteUrl: entrada.fonteUrl };
  }
  if (/^\/(?!\/)/.test(entrada.fonteUrl)) {
    return {
      fonteNome: entrada.fonteNome,
      fonteUrl: new URL(entrada.fonteUrl, 'https://wlfsolucoesfiscais.online').href,
    };
  }
  return {
    fonteNome: 'WLF Soluções Fiscais',
    fonteUrl: 'https://wlfsolucoesfiscais.online/',
  };
}

function criarLink(href: string, texto: string, externo: boolean): HTMLAnchorElement | null {
  const seguro = linkSeguro(href);
  if (!seguro) return null;
  const link = document.createElement('a');
  link.href = seguro;
  link.textContent = texto;
  if (externo) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

function formatarData(valor: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return partes ? partes[3] + '/' + partes[2] + '/' + partes[1] : valor;
}

function formatarDataHora(valor: string): string {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return formatarData(valor);
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function textoDeDados(dados: DadosColetados): string {
  for (const chave of ['descricao', 'pergunta', 'objetivo', 'cenario']) {
    const valor = dados[chave];
    if (typeof valor === 'string' && valor.trim()) return valor.trim();
  }
  return '';
}

function criarTabela(tabela: TabelaResposta): HTMLElement {
  const caixa = elemento('div', 'assistente-tabela-scroll');
  const table = elemento('table', 'assistente-tabela');
  const thead = elemento('thead');
  const linhaCabecalho = elemento('tr');
  for (const coluna of tabela.colunas) {
    const th = elemento('th', '', coluna);
    th.scope = 'col';
    linhaCabecalho.append(th);
  }
  thead.append(linhaCabecalho);
  const tbody = elemento('tbody');
  for (const linha of tabela.linhas) {
    const tr = elemento('tr');
    for (const celula of linha) tr.append(elemento('td', '', celula));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  caixa.append(table);
  return caixa;
}

function criarSecaoResposta(secao: SecaoResposta): HTMLElement {
  const bloco = elemento('section', 'assistente-secao-resposta' + (secao.destaque ? ' assistente-secao-resposta--destaque' : ''));
  bloco.append(elemento('h4', 'assistente-bloco-titulo', secao.titulo));
  if (secao.texto) bloco.append(elemento('p', 'assistente-secao-resposta__texto', secao.texto));
  if (secao.itens && secao.itens.length > 0) {
    const lista = elemento('ul', 'assistente-lista');
    for (const item of secao.itens) lista.append(elemento('li', '', item));
    bloco.append(lista);
  }
  if (secao.tabela) bloco.append(criarTabela(secao.tabela));
  return bloco;
}

function renderizarFontes(fontes: FonteRastreavel[], titulo = 'Fontes rastreáveis'): HTMLElement {
  const bloco = elemento('section', 'assistente-fontes');
  bloco.append(elemento('h4', 'assistente-bloco-titulo', titulo));
  const lista = elemento('div', 'assistente-fontes__lista');
  for (const fonte of fontes) {
    const artigo = elemento('article', 'assistente-fonte');
    const topo = elemento('div', 'assistente-fonte__topo');
    topo.append(elemento('strong', 'assistente-fonte__orgao', fonte.orgao));
    const status = elemento('span', 'assistente-selo assistente-selo--neutral', ROTULOS_STATUS_FONTE[fonte.status] ?? fonte.status);
    topo.append(status);
    artigo.append(topo);
    artigo.append(elemento('p', 'assistente-fonte__documento', fonte.documento));
    artigo.append(elemento('p', 'assistente-fonte__meta',
      'Data: ' + formatarData(fonte.data) + ' · Vigência: ' + fonte.vigencia));
    if (fonte.versao || fonte.dataPublicacao || fonte.dataConsulta || fonte.dataAtualizacao || fonte.hashConteudo) {
      const detalhesFonte: string[] = [];
      if (fonte.versao) detalhesFonte.push('Versão: ' + fonte.versao);
      if (fonte.dataPublicacao) detalhesFonte.push('Publicação: ' + formatarData(fonte.dataPublicacao));
      if (fonte.dataAtualizacao) detalhesFonte.push('Atualização da fonte: ' + formatarData(fonte.dataAtualizacao));
      if (fonte.dataConsulta) detalhesFonte.push('Consulta: ' + formatarData(fonte.dataConsulta));
      if (fonte.hashConteudo) detalhesFonte.push('Hash: ' + fonte.hashConteudo);
      artigo.append(elemento('p', 'assistente-fonte__versao', detalhesFonte.join(' · ')));
    }
    artigo.append(elemento('p', 'assistente-fonte__trecho', fonte.parteRelevante));
    artigo.append(elemento('p', 'assistente-fonte__relacao', 'Relação com a análise: ' + fonte.relacao));
    if (fonte.evidencia) artigo.append(elemento('p', 'assistente-fonte__evidencia', 'Evidência: ' + fonte.evidencia));
    const link = criarLink(fonte.url, fonte.externo ? 'Abrir fonte oficial' : 'Abrir referência', fonte.externo);
    if (link) artigo.append(link);
    lista.append(artigo);
  }
  bloco.append(lista);
  return bloco;
}

function renderizarAchados(achados: Achado[], titulo = 'Riscos e pontos de atenção'): HTMLElement {
  const bloco = elemento('section', 'assistente-achados');
  bloco.append(elemento('h4', 'assistente-bloco-titulo', titulo));
  const lista = elemento('div', 'assistente-achados__lista');
  for (const achado of achados) {
    const artigo = elemento('article', 'assistente-achado assistente-achado--' + achado.nivelRisco);
    const topo = elemento('div', 'assistente-achado__topo');
    topo.append(elemento('span', 'assistente-risco assistente-risco--' + achado.nivelRisco, ROTULOS_RISCO[achado.nivelRisco]));
    topo.append(elemento('span', 'assistente-severidade', ROTULOS_SEVERIDADE[achado.severidade] ?? achado.severidade));
    topo.append(elemento('span', 'assistente-achado__tipo', ROTULOS_TIPO_ACHADO[achado.tipoAchado] ?? achado.tipoAchado));
    topo.append(elemento('span', 'assistente-achado__categoria', achado.categoria));
    artigo.append(topo);
    artigo.append(elemento('p', 'assistente-achado__motivo', achado.motivo));
    const detalhes = elemento('dl', 'assistente-detalhes-lista');
    const adicionar = (rotulo: string, valor?: string) => {
      if (!valor) return;
      detalhes.append(elemento('dt', '', rotulo), elemento('dd', '', valor));
    };
    adicionar('Campo', achado.campo);
    adicionar('Valor', achado.valor);
    adicionar('Evidência', achado.evidencia);
    adicionar('Base normativa', achado.baseNormativa);
    adicionar('Consequência possível', achado.consequencia);
    adicionar('Providência', achado.providencia);
    if (detalhes.childElementCount > 0) artigo.append(detalhes);
    lista.append(artigo);
  }
  bloco.append(lista);
  return bloco;
}

function renderizarCalculos(calculos: MemoriaCalculo[]): HTMLElement {
  const bloco = elemento('section', 'assistente-calculos');
  bloco.append(elemento('h4', 'assistente-bloco-titulo', 'Memória de cálculo'));
  for (const calculo of calculos) {
    const artigo = elemento('article', 'assistente-calculo');
    artigo.append(elemento('h5', '', calculo.titulo));
    artigo.append(elemento('p', 'assistente-calculo__formula', 'Fórmula: ' + calculo.formula));
    if (calculo.variaveis.length > 0) {
      const lista = elemento('dl', 'assistente-calculo__variaveis');
      for (const variavel of calculo.variaveis) {
        lista.append(elemento('dt', '', variavel.nome), elemento('dd', '', variavel.valor));
      }
      artigo.append(lista);
    }
    artigo.append(elemento('p', 'assistente-calculo__resultado', 'Resultado: ' + calculo.resultado));
    if (calculo.premissas.length > 0) {
      const lista = elemento('ul', 'assistente-lista assistente-lista--compacta');
      for (const premissa of calculo.premissas) lista.append(elemento('li', '', premissa));
      artigo.append(elemento('p', 'assistente-calculo__rotulo', 'Premissas'), lista);
    }
    bloco.append(artigo);
  }
  return bloco;
}

function renderizarResposta(resposta: RespostaAssistente, container: HTMLElement): void {
  const cabecalho = elemento('div', 'assistente-resposta-completa__cabecalho');
  const selos = elemento('div', 'assistente-selos');
  selos.append(elemento('span', 'assistente-selo assistente-selo--gold', 'Análise local WLF'));
  selos.append(elemento('span', 'assistente-selo assistente-selo--neutral', ROTULOS_INTENCAO[resposta.intencao]));
  if (resposta.simples) selos.append(elemento('span', 'assistente-selo assistente-selo--neutral', 'Resposta direta'));
  cabecalho.append(selos);
  cabecalho.append(elemento('h3', 'assistente-resposta-completa__titulo', resposta.titulo));
  container.append(cabecalho);

  const conclusao = elemento('div', 'assistente-conclusao');
  conclusao.append(elemento('span', 'assistente-eyebrow', 'Conclusão executiva'));
  conclusao.append(elemento('p', '', resposta.conclusao));
  container.append(conclusao);

  if (resposta.pendente) {
    const aviso = elemento('div', 'assistente-aviso assistente-aviso--pendente');
    aviso.append(elemento('strong', '', 'Análise incompleta: faltam dados mínimos.'));
    aviso.append(elemento('p', '', 'As informações pendentes estão listadas abaixo. Corrija os campos e execute novamente; nada foi presumido.'));
    container.append(aviso);
  }

  if (resposta.secoes.length > 0) {
    const secoes = elemento('div', 'assistente-resposta-completa__secoes');
    for (const secao of resposta.secoes) secoes.append(criarSecaoResposta(secao));
    container.append(secoes);
  }

  if (resposta.calculos.length > 0) container.append(renderizarCalculos(resposta.calculos));
  if (resposta.achados.length > 0) container.append(renderizarAchados(resposta.achados));
  if (resposta.informacoesPendentes.length > 0) {
    const pendencias = elemento('section', 'assistente-pendencias');
    pendencias.append(elemento('h4', 'assistente-bloco-titulo', 'Informações pendentes'));
    const lista = elemento('ul', 'assistente-lista');
    for (const item of resposta.informacoesPendentes) lista.append(elemento('li', '', item));
    pendencias.append(lista);
    container.append(pendencias);
  }
  if (resposta.fontes.length > 0) container.append(renderizarFontes(resposta.fontes));
  if (resposta.limitacoes.length > 0) {
    const limites = elemento('section', 'assistente-limitacoes-bloco');
    limites.append(elemento('h4', 'assistente-bloco-titulo', 'Limitações desta análise'));
    const lista = elemento('ul', 'assistente-lista');
    for (const item of resposta.limitacoes) lista.append(elemento('li', '', item));
    limites.append(lista);
    container.append(limites);
  }
}

function renderizarDocumentoRelatorio(relatorio: RelatorioAssistente, container: HTMLElement): void {
  const artigo = elemento('article', 'assistente-relatorio-print');
  const cabecalho = elemento('header', 'assistente-relatorio__cabecalho');
  cabecalho.append(elemento('span', 'assistente-eyebrow', 'WLF Soluções Fiscais · documento educativo'));
  cabecalho.append(elemento('h3', '', relatorio.identificacao.titulo));
  cabecalho.append(elemento('p', 'assistente-relatorio__meta',
    'Responsável: ' + relatorio.identificacao.responsavel + ' · Data: ' + relatorio.identificacao.data +
    ' · Versão ' + relatorio.identificacao.versao));
  cabecalho.append(elemento('p', 'assistente-relatorio__meta', relatorio.identificacao.caracteristica));
  artigo.append(cabecalho);

  const secao = (titulo: string, ...conteudo: Node[]): HTMLElement => {
    const bloco = elemento('section', 'assistente-relatorio__secao');
    bloco.append(elemento('h4', 'assistente-bloco-titulo', titulo));
    for (const item of conteudo) bloco.append(item);
    return bloco;
  };
  const lista = (itens: string[]): HTMLElement => {
    const ul = elemento('ul', 'assistente-lista');
    for (const item of itens) ul.append(elemento('li', '', item));
    return ul;
  };

  artigo.append(secao('Objetivo', elemento('p', '', relatorio.objetivo || 'Não informado.')));
  artigo.append(secao('Cenário analisado', elemento('p', '', relatorio.cenario || 'Não informado.')));
  if (relatorio.dados.length > 0) {
    artigo.append(secao('Dados informados', criarTabela({
      colunas: ['Campo', 'Valor'],
      linhas: relatorio.dados.map((dado) => [dado.rotulo, dado.valor]),
    })));
  }
  artigo.append(secao('Premissas', lista(relatorio.premissas)));
  artigo.append(secao('Metodologia', lista(relatorio.metodologia)));
  artigo.append(secao('Resultado', elemento('p', '', relatorio.resultado || 'Sem resultado registrado.')));
  if (relatorio.calculos.length > 0) artigo.append(secao('Memória de cálculo', renderizarCalculos(relatorio.calculos)));
  if (relatorio.riscos.length > 0) artigo.append(secao('Riscos e pontos de atenção', renderizarAchados(relatorio.riscos, 'Riscos consolidados')));
  artigo.append(secao('Recomendações', lista(relatorio.recomendacoes)));
  if (relatorio.plano.length > 0) {
    artigo.append(secao('Plano de ação', criarTabela({
      colunas: ['Prazo', 'Ação'],
      linhas: relatorio.plano.map((item) => [item.prazo, item.acao]),
    })));
  }
  artigo.append(secao('Fontes', renderizarFontes(relatorio.fontes, 'Fontes do relatório')));
  artigo.append(secao('Limitações', lista(relatorio.limitacoes)));
  artigo.append(elemento('p', 'assistente-relatorio__aviso', AVISO_RELATORIO));
  container.append(artigo);
}

function iniciarAssistente(): void {
  const raizEncontrada = document.querySelector<HTMLElement>('[data-assistente]');
  if (!raizEncontrada) return;
  const raiz: HTMLElement = raizEncontrada;

  let base: EntradaAssistente[] = [];
  try {
    const bruto = document.getElementById('assistente-base')?.textContent ?? '[]';
    const valor: unknown = JSON.parse(bruto);
    if (Array.isArray(valor)) base = valor as EntradaAssistente[];
  } catch {
    base = [];
  }

  const campo = raiz.querySelector<HTMLTextAreaElement>('[data-assistente-campo]');
  const form = raiz.querySelector<HTMLFormElement>('#form-assistente');
  const contador = raiz.querySelector<HTMLElement>('[data-assistente-contador]');
  const erroEl = raiz.querySelector<HTMLElement>('[data-assistente-erro]');
  const resultadoEl = raiz.querySelector<HTMLElement>('[data-assistente-resultado]');
  const rotuloEl = raiz.querySelector<HTMLElement>('[data-assistente-rotulo]');
  const rotuloAuxEl = raiz.querySelector<HTMLElement>('[data-assistente-rotulo-aux]');
  const ecoEl = raiz.querySelector<HTMLElement>('[data-assistente-eco]');
  const respostaEl = raiz.querySelector<HTMLElement>('[data-assistente-resposta]');
  const fallbackTitulo = raiz.querySelector<HTMLElement>('[data-assistente-fallback-titulo]');
  const entradasEl = raiz.querySelector<HTMLElement>('[data-assistente-entradas]');
  const listaEl = raiz.querySelector<HTMLElement>('[data-assistente-lista]');
  const resultadoFiltroStatus = raiz.querySelector<HTMLElement>('[data-assistente-resultado-filtro-status]');
  const dossieStatusEl = raiz.querySelector<HTMLElement>('[data-assistente-dossie-status]');
  const whatsappEl = raiz.querySelector<HTMLAnchorElement>('[data-assistente-whatsapp]');
  const imprimirBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-imprimir]');
  const limparBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-limpar]');
  const pesquisaEndpoint = raiz.dataset.assistentePesquisaEndpoint ?? '';
  const pesquisaConsentimento = raiz.querySelector<HTMLInputElement>('[data-assistente-pesquisa-consentimento]');
  const pesquisaBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-pesquisar-externo]');
  const pesquisaStatus = raiz.querySelector<HTMLElement>('[data-assistente-pesquisa-status]');
  const pesquisaResultados = raiz.querySelector<HTMLElement>('[data-assistente-pesquisa-resultados]');
  const iaEndpoint = raiz.dataset.assistenteIaEndpoint ?? '';
  const iaConsentimento = raiz.querySelector<HTMLInputElement>('[data-assistente-ia-consentimento]');
  const iaGerarBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-ia-gerar]');
  const iaStatus = raiz.querySelector<HTMLElement>('[data-assistente-ia-status]');
  const iaResposta = raiz.querySelector<HTMLElement>('[data-assistente-ia-resposta]');

  const arquivoXmlInput = raiz.querySelector<HTMLInputElement>('[data-assistente-xml]');
  const arquivoXmlStatus = raiz.querySelector<HTMLElement>('[data-assistente-xml-status]');
  const arquivoXmlPreview = raiz.querySelector<HTMLElement>('[data-assistente-xml-previa]');
  const arquivoXmlResumo = raiz.querySelector<HTMLElement>('[data-assistente-xml-resumo]');
  const arquivoXmlAlertas = raiz.querySelector<HTMLUListElement>('[data-assistente-xml-alertas]');
  const arquivoXmlLimparBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-xml-limpar]');
  const arquivoXmlWorkspaceBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-xml-workspace]');

  const arquivoSpedInput = raiz.querySelector<HTMLInputElement>('[data-assistente-sped]');
  const arquivoSpedStatus = raiz.querySelector<HTMLElement>('[data-assistente-sped-status]');
  const arquivoSpedPreview = raiz.querySelector<HTMLElement>('[data-assistente-sped-previa]');
  const arquivoSpedResumo = raiz.querySelector<HTMLElement>('[data-assistente-sped-resumo]');
  const arquivoSpedResultado = raiz.querySelector<HTMLElement>('[data-assistente-sped-resultado]');
  const arquivoSpedLimparBtn = raiz.querySelector<HTMLButtonElement>('[data-assistente-sped-limpar]');

  const workspaceEl = raiz.querySelector<HTMLElement>('[data-workspace]');
  const workspaceTitulo = raiz.querySelector<HTMLElement>('[data-workspace-titulo]');
  const workspaceDescricao = raiz.querySelector<HTMLElement>('[data-workspace-descricao]');
  const workspaceCorpo = raiz.querySelector<HTMLElement>('[data-workspace-corpo]');
  const workspaceLimparBtn = raiz.querySelector<HTMLButtonElement>('[data-workspace-limpar]');

  const statusXmlPadrao = 'Limite de 1 MB por arquivo. Nesta versão, é aceita uma NF-e por análise. Nenhum dado é enviado.';
  const statusSpedPadrao = 'Limite de 5 MB por arquivo. Validação estrutural local; o arquivo não é transmitido nem armazenado.';

  let workspace: EstadoWorkspace = criarWorkspace();
  let blocoForm = 1;
  let xmlConteudo = '';
  let xmlResumo = '';
  let csvConteudo = '';
  let csvNome = '';
  let sequenciaLeituraXml = 0;
  let sequenciaLeituraCsv = 0;
  let sequenciaLeituraSped = 0;
  let controladorPesquisa: AbortController | null = null;
  let controladorIA: AbortController | null = null;
  let ultimaConsulta: ResultadoConsulta | null = null;

  function atualizarContador(): void {
    if (contador) contador.textContent = (campo?.value.length ?? 0) + '/' + LIMITE_TEXTO_USUARIO;
  }

  function mostrarErro(mensagem: string): void {
    if (!erroEl) return;
    erroEl.textContent = mensagem;
    erroEl.hidden = false;
  }

  function limparErro(): void {
    if (!erroEl) return;
    erroEl.textContent = '';
    erroEl.hidden = true;
  }

  function criarBotaoDossie(fonte: EntradaDossiePesquisa): HTMLButtonElement {
    const botao = elemento('button', 'assistente-entrada__dossie', 'Adicionar ao dossiê');
    botao.type = 'button';
    botao.addEventListener('click', () => {
      let storage: Storage;
      try {
        storage = window.localStorage;
      } catch {
        if (dossieStatusEl) dossieStatusEl.textContent = 'O armazenamento local está indisponível neste navegador.';
        return;
      }
      const resultado = adicionarFonteDossie(storage, fonte);
      if (!resultado.ok) {
        if (dossieStatusEl) {
          dossieStatusEl.textContent = resultado.motivo === 'limite_atingido'
            ? 'O dossiê atingiu o limite de 50 referências. Remova uma fonte antes de adicionar outra.'
            : 'Não foi possível salvar a referência neste navegador.';
        }
        return;
      }
      botao.textContent = resultado.adicionada ? 'Adicionado ao dossiê' : 'Já está no dossiê';
      botao.disabled = true;
      if (dossieStatusEl) {
        dossieStatusEl.replaceChildren(document.createTextNode(
          resultado.adicionada ? 'Referência adicionada ao dossiê local. ' : 'Esta referência já está no dossiê. ',
        ));
        const link = criarLink('/ferramentas/dossie-pesquisa', 'Abrir dossiê', false);
        if (link) dossieStatusEl.append(link);
      }
    });
    return botao;
  }

  function renderizarEntradas(entradas: ResultadoConsulta['entradas']): void {
    if (!listaEl) return;
    listaEl.replaceChildren();
    entradas.forEach((entrada) => {
      const artigo = elemento('article', 'assistente-entrada');
      artigo.dataset.assistenteResultadoTipo = entrada.tipo;
      const topo = elemento('div', 'assistente-entrada__topo');
      topo.append(elemento('span', 'assistente-selo assistente-selo--neutral', ROTULOS_TIPO_ASSISTENTE[entrada.tipo] ?? 'Conteúdo fiscal'));
      topo.append(elemento('span', 'assistente-entrada__data', 'Revisão/publicação: ' + formatarData(entrada.data)));
      artigo.append(topo);
      artigo.append(elemento('h4', 'assistente-entrada__titulo', entrada.titulo));
      artigo.append(elemento('p', 'assistente-entrada__texto', entrada.texto));
      if (entrada.correspondencias.length > 0) {
        artigo.append(elemento('p', 'assistente-entrada__correspondencias', 'Termos correspondentes: ' + entrada.correspondencias.join(' · ')));
      }
      const links = elemento('div', 'assistente-entrada__links');
      const interno = criarLink(entrada.href, 'Ler conteúdo na WLF', false);
      if (interno) links.append(interno);
      const urlFonte = entrada.fonteOficial?.url ?? (/^https:\/\//.test(entrada.fonteUrl) ? entrada.fonteUrl : null);
      if (urlFonte) {
        const externo = criarLink(urlFonte, entrada.fonteOficial?.nome ?? entrada.fonteNome, true);
        if (externo) links.append(externo);
      }
      artigo.append(links);
      const urlFonteDossie = entrada.fonteOficial?.url ?? (/^https:\/\//.test(entrada.fonteUrl) ? entrada.fonteUrl : null);
      artigo.append(criarBotaoDossie({
        id: entrada.id,
        titulo: entrada.titulo,
        origem: entrada.fonteOficial?.nome ?? entrada.fonteNome,
        urlFonte: urlFonteDossie,
        hrefWlf: entrada.href,
        tipo: ROTULOS_TIPO_ASSISTENTE[entrada.tipo] ?? entrada.tipo,
        trecho: entrada.texto,
        correspondencias: entrada.correspondencias,
        recuperacao: 'Trecho da base pública WLF',
        categoria: 'base-wlf',
      }));
      listaEl.append(artigo);
    });
  }

  function aplicarFiltroResultados(filtro: string): void {
    const cartoes = Array.from(raiz.querySelectorAll<HTMLElement>('[data-assistente-resultado-tipo]'));
    raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-resultado-filtro]').forEach((botao) => {
      const ativo = botao.dataset.assistenteResultadoFiltro === filtro;
      botao.classList.toggle('is-active', ativo);
      botao.setAttribute('aria-pressed', String(ativo));
    });
    let visiveis = 0;
    for (const cartao of cartoes) {
      const tipo = cartao.dataset.assistenteResultadoTipo ?? '';
      const outro = !['legislacao', 'regulamentacao', 'guia', 'glossario', 'radar'].includes(tipo);
      const corresponde = filtro === 'todas'
        || tipo === filtro
        || (filtro === 'outros' && outro);
      cartao.hidden = !corresponde;
      if (corresponde) visiveis += 1;
    }
    if (resultadoFiltroStatus) {
      resultadoFiltroStatus.hidden = filtro === 'todas' || visiveis > 0;
      resultadoFiltroStatus.textContent = visiveis === 0
        ? 'Nenhuma referência deste tipo foi encontrada nesta consulta. Tente outro filtro ou amplie os termos.'
        : '';
    }
  }

  function renderizarFontesPesquisa(fontes: unknown[], consultadoEm: string | null = null): number {
    if (!pesquisaResultados) return 0;
    pesquisaResultados.replaceChildren();
    const lista = elemento('div', 'assistente-pesquisa-publica__lista');
    let quantidade = 0;
    for (const valor of fontes.slice(0, 4)) {
      if (!valor || typeof valor !== 'object') continue;
      const fonte = valor as Record<string, unknown>;
      const titulo = typeof fonte.titulo === 'string' ? fonte.titulo : '';
      const resumo = typeof fonte.resumo === 'string' ? fonte.resumo : '';
      const nome = typeof fonte.nome === 'string' ? fonte.nome : '';
      const url = typeof fonte.url === 'string' ? fonte.url : '';
      if (!titulo || !resumo || !nome || !/^https:\/\//i.test(url)) continue;

      const artigo = elemento('article', 'assistente-pesquisa-fonte');
      const topo = elemento('div', 'assistente-pesquisa-fonte__topo');
      topo.append(elemento('span', 'assistente-selo assistente-selo--neutral',
        fonte.categoria === 'oficial' ? 'Fonte oficial' : 'Fonte técnica complementar'));
      artigo.append(topo);
      artigo.append(elemento('h4', 'assistente-pesquisa-fonte__titulo', titulo));
      artigo.append(elemento('p', 'assistente-pesquisa-fonte__origem', nome));
      artigo.append(elemento('p', 'assistente-pesquisa-fonte__data', consultadoEm
        ? 'Consultado em ' + formatarDataHora(consultadoEm) + ' (data da consulta, não da publicação).'
        : 'Data da consulta não informada.'));
      artigo.append(elemento('p', 'assistente-pesquisa-fonte__resumo', resumo));
      if (typeof fonte.recuperacao === 'string') {
        artigo.append(elemento('p', 'assistente-pesquisa-fonte__recuperacao', fonte.recuperacao));
      }
      const link = criarLink(url, 'Abrir fonte original', true);
      if (link) artigo.append(link);
      artigo.append(criarBotaoDossie({
        id: url,
        titulo,
        origem: nome,
        urlFonte: url,
        hrefWlf: null,
        tipo: fonte.categoria === 'oficial' ? 'Fonte oficial' : 'Fonte técnica complementar',
        trecho: resumo,
        correspondencias: [],
        recuperacao: typeof fonte.recuperacao === 'string' ? fonte.recuperacao : null,
        consultadoEm,
        categoria: 'externa',
      }));
      lista.append(artigo);
      quantidade += 1;
    }
    if (quantidade > 0) pesquisaResultados.append(lista);
    pesquisaResultados.hidden = quantidade === 0;
    return quantidade;
  }

  function atualizarBotaoPesquisa(): void {
    if (!pesquisaBtn) return;
    const consulta = sanitizarPergunta(campo?.value ?? '');
    pesquisaBtn.disabled = !pesquisaEndpoint
      || !pesquisaConsentimento?.checked
      || !consulta
      || consulta.length > 400;
  }

  function limparPesquisaAoEditar(): void {
    // Resultados pertencem à pergunta exata pesquisada. Ao editar o texto,
    // cancelar qualquer requisição anterior e exigir novo aceite explícito para nova busca externa.
    controladorPesquisa?.abort();
    controladorPesquisa = null;
    if (pesquisaConsentimento) pesquisaConsentimento.checked = false;
    pesquisaResultados?.replaceChildren();
    if (pesquisaResultados) pesquisaResultados.hidden = true;
    if (pesquisaStatus) {
      pesquisaStatus.textContent = '';
      pesquisaStatus.hidden = true;
      pesquisaStatus.setAttribute('aria-busy', 'false');
      pesquisaStatus.classList.remove(
        'assistente-pesquisa-publica__status--ok',
        'assistente-pesquisa-publica__status--erro',
      );
    }
    atualizarBotaoPesquisa();
  }

  async function pesquisarFontesPublicas(): Promise<void> {
    const consulta = sanitizarPergunta(campo?.value ?? '');
    if (!pesquisaEndpoint || !pesquisaConsentimento?.checked || !consulta) return;
    if (consulta.length > 400) {
      if (pesquisaStatus) {
        pesquisaStatus.textContent = 'Para a pesquisa externa, reduza a consulta para até 400 caracteres.';
        pesquisaStatus.hidden = false;
      }
      return;
    }

    // A autorização vale para uma pesquisa; uma nova consulta exige nova marcação.
    if (pesquisaConsentimento) pesquisaConsentimento.checked = false;
    controladorPesquisa?.abort();
    const controlador = new AbortController();
    controladorPesquisa = controlador;
    const temporizador = window.setTimeout(() => controlador.abort(), 40000);
    if (pesquisaBtn) pesquisaBtn.disabled = true;
    if (pesquisaResultados) {
      pesquisaResultados.replaceChildren();
      pesquisaResultados.hidden = true;
    }
    if (pesquisaStatus) {
      pesquisaStatus.textContent = 'Consultando o índice público e verificando fontes permitidas…';
      pesquisaStatus.hidden = false;
      pesquisaStatus.classList.remove('assistente-pesquisa-publica__status--ok', 'assistente-pesquisa-publica__status--erro');
      pesquisaStatus.setAttribute('aria-busy', 'true');
    }

    try {
      const resposta = await fetch(pesquisaEndpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ consulta }),
        signal: controlador.signal,
      });
      const dados: unknown = await resposta.json().catch(() => null);
      if (!dados || typeof dados !== 'object') throw new Error('resposta_invalida');
      const objeto = dados as Record<string, unknown>;
      if (!resposta.ok || objeto.pesquisaExecutada !== true || !Array.isArray(objeto.resultados)) {
        const mensagem = typeof objeto.mensagem === 'string' ? objeto.mensagem : '';
        throw new Error(mensagem || 'Não foi possível concluir a pesquisa externa. Tente novamente mais tarde.');
      }

      const consultadoEmIso = typeof objeto.consultadoEm === 'string' && !Number.isNaN(Date.parse(objeto.consultadoEm))
        ? new Date(objeto.consultadoEm).toISOString()
        : null;
      const quantidade = renderizarFontesPesquisa(objeto.resultados, consultadoEmIso);
      const consultadoEm = consultadoEmIso
        ? new Date(consultadoEmIso).toLocaleString('pt-BR')
        : 'data não informada';
      if (pesquisaStatus) {
        pesquisaStatus.textContent = quantidade > 0
          ? `Pesquisa concluída em ${consultadoEm}. ${quantidade} fonte(s) encontrada(s). A data é da consulta, não da publicação.`
          : (typeof objeto.mensagem === 'string' ? objeto.mensagem : 'Nenhuma fonte permitida foi encontrada.');
        pesquisaStatus.classList.toggle('assistente-pesquisa-publica__status--ok', quantidade > 0);
        pesquisaStatus.classList.remove('assistente-pesquisa-publica__status--erro');
      }
    } catch (erro) {
      // Se o texto foi editado ou uma nova busca começou, não mostre erro
      // nem resultado da requisição anterior no contexto da pergunta nova.
      if (controladorPesquisa !== controlador) return;
      const mensagem = erro instanceof Error && erro.name !== 'AbortError'
        ? erro.message
        : 'A pesquisa foi interrompida ou excedeu o tempo limite. Tente novamente.';
      if (pesquisaStatus) {
        pesquisaStatus.textContent = mensagem;
        pesquisaStatus.classList.add('assistente-pesquisa-publica__status--erro');
        pesquisaStatus.classList.remove('assistente-pesquisa-publica__status--ok');
      }
    } finally {
      window.clearTimeout(temporizador);
      // Uma resposta antiga não deve alterar o estado visual de uma busca nova.
      if (controladorPesquisa === controlador) {
        controladorPesquisa = null;
        if (pesquisaStatus) pesquisaStatus.setAttribute('aria-busy', 'false');
        atualizarBotaoPesquisa();
      }
    }
  }


  function limparIAAoEditar(): void {
    controladorIA?.abort();
    controladorIA = null;
    ultimaConsulta = null;
    if (iaConsentimento) iaConsentimento.checked = false;
    if (iaResposta) {
      iaResposta.replaceChildren();
      iaResposta.hidden = true;
    }
    if (iaStatus) {
      iaStatus.textContent = '';
      iaStatus.hidden = true;
      iaStatus.setAttribute('aria-busy', 'false');
      iaStatus.classList.remove('assistente-pesquisa-publica__status--ok', 'assistente-pesquisa-publica__status--erro');
    }
    atualizarBotaoIA();
  }

  function atualizarBotaoIA(): void {
    if (!iaGerarBtn) return;
    iaGerarBtn.disabled = !iaEndpoint
      || !iaConsentimento?.checked
      || !ultimaConsulta?.encontrou
      || !ultimaConsulta.entradas.length;
  }

  function renderizarRespostaIA(valor: Record<string, unknown>, entradas: ResultadoConsulta['entradas']): void {
    if (!iaResposta) return;
    iaResposta.replaceChildren();
    const titulo = elemento('h4', 'assistente-bloco-titulo', 'Resposta gerada pela IA WLF');
    iaResposta.append(titulo);
    if (typeof valor.resposta === 'string') {
      iaResposta.append(elemento('p', 'assistente-secao-resposta__texto', valor.resposta));
    }
    const secoes = [
      { chave: 'fundamentacao', titulo: 'Fundamentação' },
      { chave: 'aplicacaoPratica', titulo: 'Aplicação prática' },
      { chave: 'pontosAtencao', titulo: 'Pontos de atenção' },
    ] as const;
    const idsUsados = new Set<string>();
    for (const secao of secoes) {
      const itens = valor[secao.chave];
      if (!Array.isArray(itens) || itens.length === 0) continue;
      const bloco = elemento('section', 'assistente-secao-resposta');
      bloco.append(elemento('h5', 'assistente-bloco-titulo', secao.titulo));
      const lista = elemento('ul', 'assistente-lista');
      for (const bruto of itens.slice(0, 4)) {
        if (!bruto || typeof bruto !== 'object') continue;
        const item = bruto as Record<string, unknown>;
        const texto = secao.chave === 'fundamentacao'
          ? [item.titulo, item.descricao].filter((parte) => typeof parte === 'string').join(' — ')
          : secao.chave === 'aplicacaoPratica'
            ? [item.acao, item.detalhe].filter((parte) => typeof parte === 'string').join(' — ')
            : [item.nivel, item.descricao].filter((parte) => typeof parte === 'string').join(': ');
        if (texto) lista.append(elemento('li', '', texto));
        if (Array.isArray(item.fontes)) {
          for (const id of item.fontes) if (typeof id === 'string') idsUsados.add(id);
        }
      }
      if (lista.childElementCount) bloco.append(lista);
      iaResposta.append(bloco);
    }
    if (Array.isArray(valor.informacoesPendentes) && valor.informacoesPendentes.length) {
      const bloco = elemento('section', 'assistente-pendencias');
      bloco.append(elemento('h5', 'assistente-bloco-titulo', 'Informações que ainda faltam'));
      const lista = elemento('ul', 'assistente-lista');
      for (const item of valor.informacoesPendentes.slice(0, 5)) {
        if (typeof item === 'string') lista.append(elemento('li', '', item));
      }
      bloco.append(lista);
      iaResposta.append(bloco);
    }
    const fontes = Array.isArray(valor.fontes) ? valor.fontes.filter((id): id is string => typeof id === 'string') : [];
    const ids = new Set([...idsUsados, ...fontes]);
    const referencias = entradas.filter((entrada) => ids.has(entrada.id));
    if (referencias.length) {
      const bloco = elemento('section', 'assistente-fontes');
      bloco.append(elemento('h5', 'assistente-bloco-titulo', 'Fontes utilizadas'));
      const lista = elemento('ul', 'assistente-lista');
      for (const fonte of referencias) {
        const item = elemento('li');
        item.append(elemento('strong', '', fonte.titulo + ' — ' + fonte.fonteNome + '. '));
        const link = criarLink(fonte.fonteUrl, 'Abrir fonte', true);
        if (link) item.append(link);
        lista.append(item);
      }
      bloco.append(lista);
      iaResposta.append(bloco);
    }
    const limitacoes = Array.isArray(valor.limitacoes) ? valor.limitacoes : [];
    if (limitacoes.length) {
      const bloco = elemento('section', 'assistente-limitacoes-bloco');
      bloco.append(elemento('h5', 'assistente-bloco-titulo', 'Limitações'));
      const lista = elemento('ul', 'assistente-lista');
      for (const item of limitacoes.slice(0, 5)) if (typeof item === 'string') lista.append(elemento('li', '', item));
      bloco.append(lista);
      iaResposta.append(bloco);
    }
    iaResposta.append(elemento('p', 'assistente-pesquisa-publica__nota',
      'Conteúdo gerado por IA. A validação do formato e das citações não garante interpretação jurídica correta. Confira a legislação vigente e valide a aplicação com profissional responsável.'));
    iaResposta.hidden = false;
  }

  async function gerarRespostaIA(): Promise<void> {
    const consulta = ultimaConsulta;
    if (!iaEndpoint || !iaConsentimento?.checked || !consulta?.encontrou || consulta.entradas.length === 0) return;
    // Consentimento de uso único: desmarcar antes da primeira transmissão.
    iaConsentimento.checked = false;
    controladorIA?.abort();
    const controlador = new AbortController();
    controladorIA = controlador;
    const temporizador = window.setTimeout(() => controlador.abort(), 45000);
    if (iaGerarBtn) iaGerarBtn.disabled = true;
    if (iaStatus) {
      iaStatus.textContent = 'Enviando somente a pergunta e os trechos públicos selecionados ao serviço de IA…';
      iaStatus.hidden = false;
      iaStatus.setAttribute('aria-busy', 'true');
      iaStatus.classList.remove('assistente-pesquisa-publica__status--ok', 'assistente-pesquisa-publica__status--erro');
    }
    if (iaResposta) {
      iaResposta.replaceChildren();
      iaResposta.hidden = true;
    }
    const trechos = consulta.entradas.slice(0, 6).map((entrada) => ({
      id: entrada.id,
      titulo: entrada.titulo,
      texto: entrada.texto,
      tipo: entrada.tipo,
      data: entrada.data,
      ...fonteHttpsParaIA(entrada),
    }));
    const payload = { pergunta: consulta.pergunta, trechos, locale: 'pt-BR', schemaVersao: 1 };
    try {
      const resposta = await fetch(iaEndpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controlador.signal,
      });
      const dados: unknown = await resposta.json().catch(() => null);
      if (!dados || typeof dados !== 'object') throw new Error('Resposta inválida do serviço de IA.');
      const objeto = dados as Record<string, unknown>;
      if (!resposta.ok || !objeto.resposta || typeof objeto.resposta !== 'object') {
        const mensagens: Record<string, string> = {
          ia_temporariamente_desativada: 'A IA está temporariamente indisponível. A consulta local continua funcionando.',
          limitador_indisponivel: 'A IA foi bloqueada porque o controle de segurança está indisponível.',
          limite_excedido: 'Limite temporário de consultas atingido. Aguarde antes de tentar novamente.',
          limite_diario_excedido: 'A cota diária de geração da IA foi atingida. Tente novamente após a renovação diária.',
          fontes_locais_insuficientes: 'Não há referências locais suficientes para gerar uma resposta fundamentada.',
        };
        const codigo = typeof objeto.erro === 'string' ? objeto.erro : '';
        throw new Error(mensagens[codigo] ?? 'Não foi possível gerar a resposta. Tente novamente mais tarde.');
      }
      renderizarRespostaIA(objeto.resposta as Record<string, unknown>, consulta.entradas);
      if (iaStatus) {
        iaStatus.textContent = 'Resposta gerada. Confira as fontes, a vigência e as limitações antes de aplicar.';
        iaStatus.classList.add('assistente-pesquisa-publica__status--ok');
      }
    } catch (erro) {
      if (controladorIA !== controlador) return;
      const mensagem = erro instanceof Error && erro.name !== 'AbortError'
        ? erro.message
        : 'A geração foi interrompida ou excedeu o tempo limite.';
      if (iaStatus) {
        iaStatus.textContent = mensagem;
        iaStatus.classList.add('assistente-pesquisa-publica__status--erro');
      }
    } finally {
      window.clearTimeout(temporizador);
      if (controladorIA === controlador) {
        controladorIA = null;
        if (iaStatus) iaStatus.setAttribute('aria-busy', 'false');
        atualizarBotaoIA();
      }
    }
  }

  function consultar(pergunta: string, rolar: boolean): void {
    const perguntaLimpa = sanitizarPergunta(pergunta);
    if (!perguntaLimpa) {
      mostrarErro('Escreva uma pergunta com pelo menos 3 caracteres.');
      campo?.focus();
      return;
    }
    limparErro();
    limparIAAoEditar();
    if (base.length === 0) {
      mostrarErro('Não foi possível carregar as referências desta página. Recarregue e tente novamente.');
      return;
    }

    const resultado = buscarNaBase(perguntaLimpa, base, { limite: 6 });
    ultimaConsulta = resultado;
    atualizarBotaoIA();
    if (resultadoEl) resultadoEl.hidden = false;
    if (ecoEl) ecoEl.textContent = 'Pergunta atual: ' + resultado.pergunta;
    if (respostaEl) {
      respostaEl.hidden = false;
      respostaEl.textContent = resultado.resposta;
      respostaEl.classList.toggle('assistente-resposta--recusa', !resultado.encontrou);
    }
    if (fallbackTitulo) {
      fallbackTitulo.hidden = false;
      fallbackTitulo.textContent = resultado.encontrou ? 'Referência local disponível' : 'Não encontrei referência local suficiente';
    }
    if (rotuloEl) rotuloEl.textContent = resultado.encontrou ? 'Referências da base WLF' : 'Nenhuma referência local suficiente';
    if (rotuloAuxEl) rotuloAuxEl.textContent = resultado.encontrou ? resultado.entradas.length + ' referência(s) local(is)' : 'Consulta local';
    if (entradasEl) entradasEl.hidden = !resultado.encontrou;
    if (resultado.encontrou) {
      renderizarEntradas(resultado.entradas);
      aplicarFiltroResultados('todas');
    } else if (listaEl) listaEl.replaceChildren();

    if (whatsappEl) {
      whatsappEl.href = urlWhatsAppComTexto(montarMensagemWhatsAppAssistente(resultado.pergunta, resultado.encontrou));
    }

    if (rolar) resultadoEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function aplicarFiltro(filtro: string): void {
    raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-filtro]').forEach((botao) => {
      const ativo = botao.dataset.assistenteFiltro === filtro;
      botao.classList.toggle('is-active', ativo);
      botao.setAttribute('aria-pressed', String(ativo));
    });
    raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-atividade]').forEach((cartao) => {
      cartao.hidden = filtro !== 'todas' && cartao.dataset.trilha !== filtro;
    });
  }

  function marcarEtapas(): void {
    const indiceAtual = ETAPAS_WORKSPACE.findIndex((etapa) => etapa.id === workspace.etapa);
    raiz.querySelectorAll<HTMLElement>('[data-workspace-etapa]').forEach((item, indice) => {
      item.classList.toggle('is-atual', indice === indiceAtual);
      item.classList.toggle('is-concluida', indice < indiceAtual);
      if (indice === indiceAtual) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
  }

  function criarBotao(texto: string, atributo: string, classe = 'btn btn--primary'): HTMLButtonElement {
    const botao = elemento('button', classe, texto);
    botao.type = 'button';
    botao.setAttribute(atributo, '');
    return botao;
  }

  function adicionarAcoes(container: HTMLElement, botoes: HTMLButtonElement[]): void {
    const acoes = elemento('div', 'assistente-workspace__acoes no-print');
    for (const botao of botoes) acoes.append(botao);
    container.append(acoes);
  }

  function renderizarIniciar(atividade: NonNullable<ReturnType<typeof atividadePorId>>): void {
    if (!workspaceCorpo) return;
    const bloco = elemento('div', 'assistente-iniciar');
    bloco.append(elemento('span', 'assistente-eyebrow', 'Atividade selecionada'));
    bloco.append(elemento('h3', '', atividade.titulo));
    bloco.append(elemento('p', '', atividade.descricao));
    const problema = elemento('div', 'assistente-problema');
    problema.append(elemento('strong', '', 'Problema que resolve'));
    problema.append(elemento('p', '', atividade.problema));
    bloco.append(problema);
    const exemplo = elemento('div', 'assistente-exemplo');
    exemplo.append(elemento('strong', '', 'Aplicação típica'));
    exemplo.append(elemento('p', '', atividade.exemplo));
    bloco.append(exemplo);
    bloco.append(elemento('p', 'assistente-nota-local', 'Nenhum dado é enviado. A análise usa apenas o que você informar e a base local.'));
    const iniciar = criarBotao('Iniciar análise', 'data-workspace-iniciar');
    const trocar = criarBotao('Escolher outra atividade', 'data-workspace-trocar', 'btn btn--ghost');
    adicionarAcoes(bloco, [iniciar, trocar]);
    workspaceCorpo.append(bloco);
    iniciar.addEventListener('click', () => {
      workspace = avancar(workspace);
      blocoForm = 1;
      renderizarWorkspace();
      workspaceCorpo?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    trocar.addEventListener('click', () => {
      workspace = limparWorkspace();
      csvConteudo = '';
      csvNome = '';
      renderizarWorkspace();
      raiz.querySelector<HTMLElement>('[data-assistente-atividades-titulo]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    if (workspace.historico.length > 0) {
      const historico = elemento('section', 'assistente-historico-sessao');
      historico.append(elemento('h4', 'assistente-bloco-titulo', 'Histórico desta sessão'));
      const lista = elemento('ul', 'assistente-lista');
      for (const registro of workspace.historico) {
        lista.append(elemento('li', '', registro.titulo + ' · ' + formatarDataHora(registro.criadoEm) + ' — ' + registro.resumo));
      }
      historico.append(lista);
      bloco.append(historico);
    }
  }

  function criarCampo(campoColeta: CampoColeta): HTMLElement {
    const wrapper = elemento('div', 'field assistente-campo');
    const id = 'assistente-campo-' + campoColeta.id;
    const label = elemento('label', '', campoColeta.rotulo + (campoColeta.obrigatorio ? ' *' : ''));
    label.htmlFor = id;
    wrapper.append(label);

    const valorAtual = workspace.dados[campoColeta.id];
    const valor = valorAtual === undefined || valorAtual === null ? '' : String(valorAtual);
    let controle: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

    if (campoColeta.tipo === 'selecao') {
      const select = elemento('select', 'input');
      select.id = id;
      select.name = campoColeta.id;
      const vazio = elemento('option', '', 'Selecione…');
      vazio.value = '';
      select.append(vazio);
      for (const opcao of campoColeta.opcoes ?? []) {
        const item = elemento('option', '', opcao.rotulo);
        item.value = opcao.valor;
        select.append(item);
      }
      select.value = valor;
      controle = select;
    } else if (campoColeta.tipo === 'textarea') {
      const textarea = elemento('textarea', 'input');
      textarea.id = id;
      textarea.name = campoColeta.id;
      textarea.rows = 3;
      textarea.maxLength = 1600;
      textarea.value = valor;
      if (campoColeta.placeholder) textarea.placeholder = campoColeta.placeholder;
      controle = textarea;
    } else {
      const input = elemento('input', 'input');
      input.id = id;
      input.name = campoColeta.id;
      input.value = valor;
      if (campoColeta.placeholder) input.placeholder = campoColeta.placeholder;
      if (campoColeta.tipo === 'numero') {
        input.type = 'number';
        input.min = '0';
        input.step = '1';
        input.inputMode = 'numeric';
      } else if (campoColeta.tipo === 'percentual') {
        input.type = 'number';
        input.min = '0';
        input.max = '100';
        input.step = '0.01';
        input.inputMode = 'decimal';
      } else if (campoColeta.tipo === 'data') {
        input.type = 'date';
      } else if (campoColeta.tipo === 'moeda') {
        input.type = 'text';
        input.inputMode = 'decimal';
      } else {
        input.type = 'text';
      }
      controle = input;
    }

    controle.addEventListener('input', () => {
      workspace = atualizarDados(workspace, { [campoColeta.id]: controle.value });
    });
    controle.addEventListener('change', () => {
      workspace = atualizarDados(workspace, { [campoColeta.id]: controle.value });
    });
    wrapper.append(controle);
    if (campoColeta.ajuda) wrapper.append(elemento('small', 'assistente-campo__ajuda', campoColeta.ajuda));
    return wrapper;
  }

  function criarCsvUpload(): HTMLElement {
    const bloco = elemento('section', 'assistente-csv');
    bloco.append(elemento('h4', 'assistente-bloco-titulo', 'Auditoria de cadastro por CSV (opcional)'));
    bloco.append(elemento('p', '', 'A planilha é lida somente neste navegador. Colunas reconhecidas: código, descrição, NCM, CFOP, CST, CSOSN, CST de IBS/CBS, cClassTrib, unidade e preço. A auditoria confere preenchimento, formato e existência do NCM e do cClassTrib nas tabelas oficiais vigentes; não define a classificação fiscal correta.'));
    const controles = elemento('div', 'assistente-csv__controles');
    const label = elemento('label', 'assistente-upload__rotulo', 'Selecionar arquivo CSV');
    label.htmlFor = 'assistente-csv';
    const input = elemento('input', 'input assistente-upload__arquivo');
    input.id = 'assistente-csv';
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.setAttribute('data-assistente-csv', '');
    controles.append(label, input);
    if (csvNome) {
      const limpar = criarBotao('Limpar CSV', 'data-assistente-csv-limpar', 'btn btn--ghost btn--sm');
      controles.append(limpar);
      limpar.addEventListener('click', () => {
        csvConteudo = '';
        csvNome = '';
        sequenciaLeituraCsv += 1;
        renderizarWorkspace();
      });
    }
    bloco.append(controles);
    const status = elemento('p', 'assistente-upload__status', csvNome
      ? 'CSV carregado localmente: ' + csvNome + '. Nenhum dado foi enviado. A análise usará este arquivo.'
      : 'Limite de 1 MB. Nenhum dado é enviado.');
    status.setAttribute('data-assistente-csv-status', '');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    bloco.append(status);
    if (csvNome) bloco.append(elemento('p', 'assistente-nota-local', 'Com o CSV carregado, os campos individuais de código são opcionais.'));
    input.addEventListener('change', async () => {
      const sequencia = ++sequenciaLeituraCsv;
      const arquivo = input.files?.[0];
      if (!arquivo) return;
      if (!/\.csv$/i.test(arquivo.name) || arquivo.size === 0 || arquivo.size > LIMITE_CSV_CARACTERES) {
        status.textContent = 'Selecione um arquivo .csv não vazio de até 1 MB.';
        input.value = '';
        return;
      }
      status.textContent = 'Lendo o CSV neste navegador…';
      try {
        const texto = await arquivo.text();
        if (sequencia !== sequenciaLeituraCsv) return;
        if (texto.length > LIMITE_CSV_CARACTERES) throw new Error('O CSV excede o limite de 1 MB.');
        csvConteudo = texto;
        csvNome = arquivo.name;
        renderizarWorkspace();
      } catch (erro) {
        if (sequencia !== sequenciaLeituraCsv) return;
        csvConteudo = '';
        csvNome = '';
        status.textContent = erro instanceof Error ? erro.message : 'Não foi possível ler o CSV.';
        input.value = '';
      }
    });
    return bloco;
  }

  function renderizarResponder(atividade: NonNullable<ReturnType<typeof atividadePorId>>): void {
    if (!workspaceCorpo) return;
    const bloco = elemento('div', 'assistente-responder');
    bloco.append(elemento('span', 'assistente-eyebrow', 'Etapa 2 · coleta'));
    bloco.append(elemento('h3', '', 'Dados necessários'));
    bloco.append(elemento('p', '', 'Preencha apenas o que souber. Campos obrigatórios ausentes viram informação pendente, nunca suposição.'));

    if (atividade.id === 'xml') {
      const xmlBloco = elemento('div', 'assistente-xml-workspace');
      xmlBloco.append(elemento('strong', '', 'Conferência de XML de NF-e'));
      xmlBloco.append(elemento('p', '', xmlConteudo
        ? 'XML carregado localmente: ' + xmlResumo
        : 'Nenhum XML carregado. Use o painel "Análise local de XML de NF-e" para selecionar um arquivo de até 1 MB.'));
      const acoes = elemento('div', 'assistente-workspace__acoes no-print');
      const voltarBtn = criarBotao('Voltar', 'data-workspace-voltar-bloco', 'btn btn--ghost');
      const irXml = criarBotao('Selecionar arquivo XML', 'data-workspace-ir-xml', 'btn btn--outline');
      const analisar = criarBotao('Conferir XML localmente', 'data-workspace-analisar');
      acoes.append(voltarBtn, irXml, analisar);
      xmlBloco.append(acoes);
      bloco.append(xmlBloco);
      voltarBtn.addEventListener('click', () => {
        workspace = voltar(workspace);
        renderizarWorkspace();
      });
      irXml.addEventListener('click', () => {
        raiz.querySelector<HTMLElement>('.assistente-upload')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        arquivoXmlInput?.focus();
      });
      analisar.addEventListener('click', () => executarWorkspace(atividade));
      workspaceCorpo.append(bloco);
      return;
    }

    if (atividade.id === 'codigos') bloco.append(criarCsvUpload());

    const blocos = [1, 2, 3].filter((numero) => camposDaEtapa(atividade.id, numero).length > 0);
    if (blocos.length === 0) {
      bloco.append(elemento('p', 'assistente-nota-local', 'Esta atividade não exige formulário. Execute a análise para ver o resultado.'));
      const analisar = criarBotao('Executar análise', 'data-workspace-analisar');
      adicionarAcoes(bloco, [analisar]);
      analisar.addEventListener('click', () => executarWorkspace(atividade));
      workspaceCorpo.append(bloco);
      return;
    }

    const indiceBloco = Math.min(Math.max(blocos.indexOf(blocoForm), 0), blocos.length - 1);
    blocoForm = blocos[indiceBloco] ?? 1;
    const campos = camposDaEtapa(atividade.id, blocoForm);
    const formWorkspace = elemento('form', 'assistente-form-workspace');
    formWorkspace.noValidate = true;
    const legenda = elemento('div', 'assistente-bloco-form');
    legenda.append(elemento('span', 'assistente-eyebrow', 'Bloco ' + (indiceBloco + 1) + ' de ' + blocos.length));
    legenda.append(elemento('h4', 'assistente-bloco-titulo', 'Informe os dados deste bloco'));
    formWorkspace.append(legenda);
    const grade = elemento('div', 'assistente-campos');
    for (const campoColeta of campos) grade.append(criarCampo(campoColeta));
    formWorkspace.append(grade);

    const acoes = elemento('div', 'assistente-workspace__acoes no-print');
    const voltarBloco = criarBotao('Voltar', 'data-workspace-voltar-bloco', 'btn btn--ghost');
    acoes.append(voltarBloco);
    voltarBloco.addEventListener('click', () => {
      if (indiceBloco > 0) {
        blocoForm = blocos[indiceBloco - 1] ?? 1;
        renderizarWorkspace();
      } else {
        workspace = voltar(workspace);
        renderizarWorkspace();
      }
    });

    if (indiceBloco < blocos.length - 1) {
      const proximo = criarBotao('Avançar', 'data-workspace-proximo');
      acoes.append(proximo);
      proximo.addEventListener('click', () => {
        blocoForm = blocos[indiceBloco + 1] ?? blocoForm;
        renderizarWorkspace();
      });
    } else {
      const analisar = elemento('button', 'btn btn--primary', 'Analisar com estes dados');
      analisar.type = 'submit';
      analisar.setAttribute('data-workspace-analisar', '');
      acoes.append(analisar);
    }
    formWorkspace.append(acoes);
    formWorkspace.addEventListener('submit', (evento) => {
      evento.preventDefault();
      executarWorkspace(atividade);
    });
    bloco.append(formWorkspace);
    workspaceCorpo.append(bloco);
  }

  function executarWorkspace(atividade: NonNullable<ReturnType<typeof atividadePorId>>): void {
    if (!workspaceCorpo) return;
    try {
      const resposta = executarAnalise({
        atividade: atividade.id,
        dados: workspace.dados,
        texto: textoDeDados(workspace.dados),
        xml: atividade.id === 'xml' ? xmlConteudo : undefined,
        csv: atividade.id === 'codigos' && csvConteudo ? csvConteudo : undefined,
        base,
        gerarRelatorio: true,
        data: new Date().toISOString().slice(0, 10),
      });
      workspace = registrarResposta(workspace, resposta, workspace.dados);
      renderizarWorkspace();
      workspaceCorpo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (erro) {
      const aviso = elemento('div', 'assistente-aviso assistente-aviso--erro');
      aviso.append(elemento('strong', '', 'Não foi possível concluir a análise.'));
      aviso.append(elemento('p', '', erro instanceof Error ? erro.message : 'Revise os dados e tente novamente.'));
      workspaceCorpo.append(aviso);
    }
  }

  function renderizarRevisar(atividade: NonNullable<ReturnType<typeof atividadePorId>>): void {
    if (!workspaceCorpo) return;
    const resposta = workspace.resposta;
    if (!resposta) {
      renderizarResponder(atividade);
      return;
    }
    const bloco = elemento('div', 'assistente-revisar');
    bloco.append(elemento('span', 'assistente-eyebrow', 'Etapa 3 · revisão'));
    bloco.append(elemento('h3', '', 'Revise antes de concluir'));
    bloco.append(elemento('p', '', 'Confira os dados recebidos, a conclusão, as fontes, os cálculos e as limitações. Se algo estiver incorreto, volte e corrija.'));
    const respostaCaixa = elemento('div', 'assistente-resposta-completa');
    renderizarResposta(resposta, respostaCaixa);
    bloco.append(respostaCaixa);

    const botoes: HTMLButtonElement[] = [];
    const corrigir = criarBotao('Voltar e corrigir', 'data-workspace-corrigir', 'btn btn--outline');
    botoes.push(corrigir);
    corrigir.addEventListener('click', () => {
      workspace = voltar(workspace);
      renderizarWorkspace();
    });
    if (!resposta.pendente) {
      const avancarBtn = criarBotao('Revisar concluído', 'data-workspace-avancar');
      botoes.push(avancarBtn);
      avancarBtn.addEventListener('click', () => {
        workspace = avancar(workspace);
        renderizarWorkspace();
      });
    }
    const limpar = criarBotao('Limpar análise', 'data-workspace-limpar-revisao', 'btn btn--ghost');
    botoes.push(limpar);
    limpar.addEventListener('click', limparAnalise);
    adicionarAcoes(bloco, botoes);
    workspaceCorpo.append(bloco);
  }

  function renderizarVerificar(atividade: NonNullable<ReturnType<typeof atividadePorId>>): void {
    if (!workspaceCorpo) return;
    const resposta = workspace.resposta;
    if (!resposta) {
      renderizarResponder(atividade);
      return;
    }
    const bloco = elemento('div', 'assistente-verificar');
    bloco.append(elemento('span', 'assistente-eyebrow', 'Etapa 4 · verificação'));
    bloco.append(elemento('h3', '', 'Confirme a conferência'));
    bloco.append(elemento('p', '', 'A verificação registra que você revisou os dados, as fontes, os riscos e as limitações desta análise. Ela não transforma o resultado em parecer.'));
    const resumo = elemento('div', 'assistente-verificacao');
    resumo.append(elemento('p', '', 'Conclusão: ' + resposta.conclusao));
    if (resposta.informacoesPendentes.length > 0) {
      const pendencias = elemento('section', 'assistente-pendencias');
      pendencias.append(elemento('h4', 'assistente-bloco-titulo', 'Pendências declaradas'));
      const lista = elemento('ul', 'assistente-lista');
      for (const item of resposta.informacoesPendentes) lista.append(elemento('li', '', item));
      pendencias.append(lista);
      resumo.append(pendencias);
    }
    const riscos = resposta.achados.length > 0
      ? resposta.achados.slice(0, 5).map((achado) => ROTULOS_RISCO[achado.nivelRisco] + ': ' + achado.motivo).join(' · ')
      : 'Nenhum risco classificado com os dados informados.';
    resumo.append(elemento('p', 'assistente-verificacao__riscos', 'Riscos: ' + riscos));
    resumo.append(elemento('p', 'assistente-verificacao__fontes', 'Fontes apresentadas: ' + resposta.fontes.length + '. Limitações declaradas: ' + resposta.limitacoes.length + '.'));
    bloco.append(resumo);

    const rotuloConfirmacao = elemento('label', 'assistente-confirmacao');
    const checkbox = elemento('input');
    checkbox.type = 'checkbox';
    checkbox.checked = workspace.verificado;
    checkbox.setAttribute('data-workspace-confirmacao', '');
    rotuloConfirmacao.append(checkbox, document.createTextNode(' Revisei os dados, as fontes, os riscos e as limitações e confirmo que a análise pode ser convertida em relatório.'));
    bloco.append(rotuloConfirmacao);

    const botoes: HTMLButtonElement[] = [];
    const voltarBtn = criarBotao('Voltar para revisão', 'data-workspace-voltar', 'btn btn--ghost');
    botoes.push(voltarBtn);
    voltarBtn.addEventListener('click', () => {
      workspace = voltar(workspace);
      renderizarWorkspace();
    });
    if (!workspace.verificado) {
      const verificar = criarBotao('Confirmar conferência', 'data-workspace-verificar');
      verificar.disabled = !checkbox.checked;
      botoes.push(verificar);
      checkbox.addEventListener('change', () => { verificar.disabled = !checkbox.checked; });
      verificar.addEventListener('click', () => {
        workspace = marcarVerificado(workspace);
        renderizarWorkspace();
      });
    } else {
      bloco.append(elemento('p', 'assistente-aviso assistente-aviso--ok', 'Conferência registrada nesta sessão. Gere o relatório quando estiver pronto.'));
      const relatorio = criarBotao('Gerar relatório', 'data-workspace-relatorio');
      botoes.push(relatorio);
      relatorio.addEventListener('click', () => {
        workspace = marcarRelatorio(workspace);
        renderizarWorkspace();
      });
    }
    adicionarAcoes(bloco, botoes);
    workspaceCorpo.append(bloco);
  }

  function renderizarRelatorio(atividade: NonNullable<ReturnType<typeof atividadePorId>>): void {
    if (!workspaceCorpo) return;
    const resposta = workspace.resposta;
    const relatorio = resposta?.relatorio;
    if (!resposta || !relatorio) {
      const aviso = elemento('div', 'assistente-aviso assistente-aviso--pendente');
      aviso.append(elemento('strong', '', 'Relatório ainda não disponível.'));
      aviso.append(elemento('p', '', 'Volte à revisão e conclua a análise antes de gerar o documento.'));
      const voltarBtn = criarBotao('Voltar para revisão', 'data-workspace-voltar', 'btn btn--outline');
      voltarBtn.addEventListener('click', () => {
        workspace = voltar(workspace);
        renderizarWorkspace();
      });
      aviso.append(voltarBtn);
      workspaceCorpo.append(aviso);
      return;
    }

    const bloco = elemento('div', 'assistente-relatorio');
    bloco.append(elemento('span', 'assistente-eyebrow', 'Etapa 5 · relatório'));
    bloco.append(elemento('h3', '', 'Relatório técnico fiscal'));
    bloco.append(elemento('p', '', 'Documento educativo com identidade WLF. Use a impressão do navegador para salvar em PDF ou baixe uma cópia HTML.'));
    renderizarDocumentoRelatorio(relatorio, bloco);

    const botoes: HTMLButtonElement[] = [];
    const imprimir = criarBotao('Imprimir ou salvar em PDF', 'data-workspace-imprimir');
    botoes.push(imprimir);
    imprimir.addEventListener('click', imprimirRelatorio);
    const baixar = criarBotao('Baixar relatório em HTML', 'data-workspace-baixar', 'btn btn--outline');
    botoes.push(baixar);
    baixar.addEventListener('click', () => baixarRelatorio(relatorio, atividade.id));
    const voltarBtn = criarBotao('Voltar para verificação', 'data-workspace-voltar', 'btn btn--ghost');
    botoes.push(voltarBtn);
    voltarBtn.addEventListener('click', () => {
      workspace = voltar(workspace);
      renderizarWorkspace();
    });
    const limpar = criarBotao('Limpar análise', 'data-workspace-limpar-relatorio', 'btn btn--ghost');
    botoes.push(limpar);
    limpar.addEventListener('click', limparAnalise);
    adicionarAcoes(bloco, botoes);
    workspaceCorpo.append(bloco);
  }

  function renderizarWorkspace(): void {
    if (!workspaceEl || !workspaceCorpo) return;
    const atividade = workspace.atividade ? atividadePorId(workspace.atividade) : null;
    if (!atividade) {
      workspaceEl.hidden = true;
      workspaceCorpo.replaceChildren();
      return;
    }
    workspaceEl.hidden = false;
    if (workspaceTitulo) workspaceTitulo.textContent = atividade.titulo;
    if (workspaceDescricao) workspaceDescricao.textContent = atividade.descricao + ' · ' + atividade.problema;
    marcarEtapas();
    workspaceCorpo.replaceChildren();
    switch (workspace.etapa) {
      case 'iniciar': renderizarIniciar(atividade); break;
      case 'responder': renderizarResponder(atividade); break;
      case 'revisar': renderizarRevisar(atividade); break;
      case 'verificar': renderizarVerificar(atividade); break;
      case 'relatorio': renderizarRelatorio(atividade); break;
    }
    raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-atividade]').forEach((cartao) => {
      cartao.setAttribute('aria-pressed', String(cartao.dataset.assistenteAtividade === atividade.id));
    });
  }

  function selecionarAtividadeUI(id: string): void {
    const atividade = atividadePorId(id);
    if (!atividade) return;
    workspace = selecionarAtividade(workspace, atividade.id);
    blocoForm = 1;
    csvConteudo = '';
    csvNome = '';
    renderizarWorkspace();
    workspaceEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function limparAnalise(): void {
    workspace = limparWorkspace();
    blocoForm = 1;
    csvConteudo = '';
    csvNome = '';
    sequenciaLeituraCsv += 1;
    renderizarWorkspace();
    raiz.querySelector<HTMLElement>('[data-assistente-atividades-titulo]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function limparLeituraXml(): void {
    sequenciaLeituraXml += 1;
    xmlConteudo = '';
    xmlResumo = '';
    if (arquivoXmlInput) arquivoXmlInput.value = '';
    if (arquivoXmlPreview) arquivoXmlPreview.hidden = true;
    if (arquivoXmlResumo) arquivoXmlResumo.textContent = '';
    arquivoXmlAlertas?.replaceChildren();
    if (arquivoXmlStatus) arquivoXmlStatus.textContent = statusXmlPadrao;
    if (workspace.atividade === 'xml' && workspaceEl && !workspaceEl.hidden) renderizarWorkspace();
  }

  function limparTudo(): void {
    controladorPesquisa?.abort();
    if (pesquisaConsentimento) pesquisaConsentimento.checked = false;
    pesquisaResultados?.replaceChildren();
    if (pesquisaResultados) pesquisaResultados.hidden = true;
    if (pesquisaStatus) {
      pesquisaStatus.textContent = '';
      pesquisaStatus.hidden = true;
      pesquisaStatus.setAttribute('aria-busy', 'false');
      pesquisaStatus.classList.remove('assistente-pesquisa-publica__status--ok', 'assistente-pesquisa-publica__status--erro');
    }
    if (campo) campo.value = '';
    limparLeituraXml();
    csvConteudo = '';
    csvNome = '';
    sequenciaLeituraCsv += 1;
    workspace = limparWorkspace();
    blocoForm = 1;
    if (resultadoEl) resultadoEl.hidden = true;
    if (respostaEl) respostaEl.hidden = true;
    if (fallbackTitulo) fallbackTitulo.hidden = true;
    if (listaEl) listaEl.replaceChildren();
    if (entradasEl) entradasEl.hidden = true;
    atualizarContador();
    atualizarBotaoPesquisa();
    limparErro();
    renderizarWorkspace();
    campo?.focus();
  }

  function imprimirRelatorio(): void {
    window.print();
  }

  function baixarRelatorio(relatorio: RelatorioAssistente, atividade: string): void {
    const html = htmlRelatorio(relatorio);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'relatorio-wlf-' + atividade + '.html';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function carregarXml(arquivo: File): Promise<void> {
    const sequencia = ++sequenciaLeituraXml;
    if (arquivoXmlPreview) arquivoXmlPreview.hidden = true;
    if (arquivoXmlAlertas) arquivoXmlAlertas.replaceChildren();
    if (arquivoXmlResumo) arquivoXmlResumo.textContent = '';
    if (!/\.xml$/i.test(arquivo.name) || arquivo.size === 0 || arquivo.size > 1_000_000) {
      if (arquivoXmlStatus) arquivoXmlStatus.textContent = 'Selecione um arquivo .xml não vazio de até 1 MB.';
      if (arquivoXmlInput) arquivoXmlInput.value = '';
      return;
    }
    if (arquivoXmlStatus) arquivoXmlStatus.textContent = 'Lendo e validando a estrutura do XML neste navegador…';
    try {
      const conteudo = await arquivo.text();
      if (sequencia !== sequenciaLeituraXml) return;
      const analise = analisarXmlNFe(conteudo);
      xmlConteudo = conteudo;
      xmlResumo = analise.resumoTexto;
      if (arquivoXmlResumo) arquivoXmlResumo.textContent = analise.resumoTexto;
      if (arquivoXmlAlertas) {
        for (const achado of analise.achados.slice(0, 6)) {
          const item = elemento('li', '', '[' + ROTULOS_RISCO[achado.nivelRisco] + '] ' + achado.motivo);
          arquivoXmlAlertas.append(item);
        }
        if (analise.achados.length === 0) {
          arquivoXmlAlertas.append(elemento('li', '', 'Nenhum alerta estrutural localizado nesta leitura. A conferência fiscal continua necessária.'));
        }
      }
      if (arquivoXmlPreview) arquivoXmlPreview.hidden = false;
      if (arquivoXmlStatus) {
        arquivoXmlStatus.textContent = 'XML lido localmente neste navegador. O arquivo original e o resumo não foram enviados. Confira os alertas e use a atividade de conferência para a análise completa.';
      }
      if (workspace.atividade === 'xml' && workspaceEl && !workspaceEl.hidden) renderizarWorkspace();
    } catch (erro) {
      if (sequencia !== sequenciaLeituraXml) return;
      xmlConteudo = '';
      xmlResumo = '';
      if (arquivoXmlPreview) arquivoXmlPreview.hidden = true;
      if (arquivoXmlStatus) arquivoXmlStatus.textContent = erro instanceof Error ? erro.message : 'Não foi possível ler este XML.';
      if (arquivoXmlInput) arquivoXmlInput.value = '';
    }
  }

  function limparLeituraSped(): void {
    sequenciaLeituraSped += 1;
    if (arquivoSpedInput) arquivoSpedInput.value = '';
    if (arquivoSpedPreview) arquivoSpedPreview.hidden = true;
    if (arquivoSpedResumo) arquivoSpedResumo.textContent = '';
    arquivoSpedResultado?.replaceChildren();
    if (arquivoSpedStatus) arquivoSpedStatus.textContent = statusSpedPadrao;
  }

  async function carregarSped(arquivo: File): Promise<void> {
    const sequencia = ++sequenciaLeituraSped;
    if (arquivoSpedPreview) arquivoSpedPreview.hidden = true;
    if (arquivoSpedResumo) arquivoSpedResumo.textContent = '';
    arquivoSpedResultado?.replaceChildren();
    if (!/\.(txt|sped)$/i.test(arquivo.name) || arquivo.size === 0 || arquivo.size > LIMITE_ARQUIVO_SPED_BYTES) {
      if (arquivoSpedStatus) arquivoSpedStatus.textContent = 'Selecione um arquivo .txt ou .sped não vazio de até 5 MB.';
      if (arquivoSpedInput) arquivoSpedInput.value = '';
      return;
    }
    if (arquivoSpedStatus) arquivoSpedStatus.textContent = 'Lendo e conferindo a estrutura do arquivo SPED neste navegador…';
    try {
      const conteudo = await arquivo.text();
      if (sequencia !== sequenciaLeituraSped) return;
      const resultado = analisarArquivoSped(conteudo);
      const periodo = resultado.periodo ? ' · período ' + resultado.periodo.inicio + ' a ' + resultado.periodo.fim : '';
      const resumo = resultado.nomeTipo + ' · ' + resultado.totalRegistros.toLocaleString('pt-BR') + ' registro(s)' + periodo +
        ' · achados: ' + resultado.achados.length;
      if (arquivoSpedResumo) arquivoSpedResumo.textContent = resumo;
      if (arquivoSpedResultado) {
        if (resultado.achados.length > 0) arquivoSpedResultado.append(renderizarAchados(resultado.achados, 'Achados estruturais do SPED'));
        else {
          const semAchados = elemento('p', 'assistente-aviso assistente-aviso--ok',
            'Nenhum achado nas regras estruturais conferidas. Isso não confirma a validade fiscal nem substitui o PVA oficial.');
          arquivoSpedResultado.append(semAchados);
        }
        const limites = elemento('section', 'assistente-limitacoes-bloco');
        limites.append(elemento('h4', 'assistente-bloco-titulo', 'Limitações desta validação'));
        const lista = elemento('ul', 'assistente-lista');
        for (const item of resultado.limitacoes) lista.append(elemento('li', '', item));
        limites.append(lista);
        arquivoSpedResultado.append(limites);
      }
      if (arquivoSpedPreview) arquivoSpedPreview.hidden = false;
      if (arquivoSpedStatus) {
        arquivoSpedStatus.textContent = 'Arquivo SPED lido localmente neste navegador. O conteúdo não foi enviado nem armazenado. Confira os achados e as limitações.';
      }
    } catch {
      if (sequencia !== sequenciaLeituraSped) return;
      limparLeituraSped();
      if (arquivoSpedStatus) arquivoSpedStatus.textContent = 'Não foi possível ler o arquivo SPED. Verifique se é um arquivo de texto do SPED.';
    }
  }

  campo?.addEventListener('input', () => {
    atualizarContador();
    limparPesquisaAoEditar();
    limparIAAoEditar();
  });
  iaConsentimento?.addEventListener('change', atualizarBotaoIA);
  iaGerarBtn?.addEventListener('click', () => { void gerarRespostaIA(); });
  pesquisaConsentimento?.addEventListener('change', atualizarBotaoPesquisa);
  pesquisaBtn?.addEventListener('click', () => { void pesquisarFontesPublicas(); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-resultado-filtro]').forEach((botao) => {
    botao.addEventListener('click', () => aplicarFiltroResultados(botao.dataset.assistenteResultadoFiltro ?? 'todas'));
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-filtro]').forEach((botao) => {
    botao.addEventListener('click', () => {
      aplicarFiltro(botao.dataset.assistenteFiltro ?? 'todas');
    });
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-atividade]').forEach((cartao) => {
    cartao.addEventListener('click', () => {
      selecionarAtividadeUI(cartao.dataset.assistenteAtividade ?? '');
    });
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-assistente-exemplo]').forEach((botao) => {
    botao.addEventListener('click', () => {
      if (campo) campo.value = (botao.dataset.assistenteExemplo ?? '').slice(0, LIMITE_TEXTO_USUARIO);
      atualizarContador();
      limparPesquisaAoEditar();
      limparIAAoEditar();
      limparErro();
      campo?.focus();
    });
  });

  form?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    consultar(campo?.value ?? '', true);
  });

  limparBtn?.addEventListener('click', () => {
    limparTudo();
    limparIAAoEditar();
  });
  imprimirBtn?.addEventListener('click', () => window.print());
  workspaceLimparBtn?.addEventListener('click', limparAnalise);

  arquivoXmlInput?.addEventListener('change', async () => {
    const arquivo = arquivoXmlInput.files?.[0];
    if (!arquivo) {
      if (arquivoXmlStatus) arquivoXmlStatus.textContent = 'Nenhum XML selecionado.';
      return;
    }
    await carregarXml(arquivo);
  });

  arquivoXmlLimparBtn?.addEventListener('click', () => {
    limparLeituraXml();
    arquivoXmlInput?.focus();
  });

  arquivoXmlWorkspaceBtn?.addEventListener('click', () => {
    if (!xmlConteudo) return;
    workspace = selecionarAtividade(workspace, 'xml');
    workspace = avancar(workspace);
    blocoForm = 1;
    renderizarWorkspace();
    workspaceEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  arquivoSpedInput?.addEventListener('change', async () => {
    const arquivo = arquivoSpedInput.files?.[0];
    if (!arquivo) {
      if (arquivoSpedStatus) arquivoSpedStatus.textContent = 'Nenhum arquivo SPED selecionado.';
      return;
    }
    await carregarSped(arquivo);
  });

  arquivoSpedLimparBtn?.addEventListener('click', () => {
    limparLeituraSped();
    arquivoSpedInput?.focus();
  });

  atualizarContador();
  atualizarBotaoPesquisa();
  atualizarBotaoIA();
  renderizarWorkspace();

  try {
    const inicial = new URLSearchParams(window.location.search).get('q');
    const limpa = inicial ? sanitizarPergunta(inicial) : null;
    if (limpa && campo) {
      campo.value = limpa;
      atualizarContador();
    }
  } catch {
    // A página permanece utilizável mesmo com query string inválida.
  }

}

export { iniciarAssistente };