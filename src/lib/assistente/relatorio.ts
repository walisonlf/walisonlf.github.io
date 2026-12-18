import {
  AVISO_RELATORIO,
  type Achado,
  type AtividadeId,
  type FonteRastreavel,
  type MemoriaCalculo,
  type RelatorioAssistente,
  type RespostaAssistente,
} from './tipos.ts';

function removerPii(texto: string): string {
  return texto
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[documento pessoal removido]')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[documento empresarial removido]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-mail removido]')
    .replace(/\b\d{20,}\b/g, '[identificador longo removido]');
}

export function limparTextoRelatorio(valor: unknown, limite = 1800): string {
  if (valor === undefined || valor === null) return '';
  return removerPii(String(valor).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, limite);
}

export function formatarDataRelatorio(data?: string): string {
  const texto = (data ?? '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto);
  if (match) return match[3] + '/' + match[2] + '/' + match[1];
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) return texto;
  const agora = new Date();
  const dia = String(agora.getDate()).padStart(2, '0');
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  return dia + '/' + mes + '/' + agora.getFullYear();
}

export type EntradaRelatorio = {
  titulo: string;
  atividade: AtividadeId;
  objetivo: string;
  cenario: string;
  dados?: Array<{ rotulo: string; valor: string }>;
  premissas?: string[];
  metodologia?: string[];
  resultado: string;
  calculos?: MemoriaCalculo[];
  riscos?: Achado[];
  recomendacoes?: string[];
  plano?: Array<{ prazo: string; acao: string }>;
  fontes?: FonteRastreavel[];
  limitacoes?: string[];
  informacoesPendentes?: string[];
  data?: string;
};

const METODOLOGIA_PADRAO = [
  'Coleta e validação dos dados informados, com separação entre fato, hipótese e informação pendente.',
  'Registro das fontes efetivamente associadas à análise; quando nenhuma fonte for localizada, a conclusão permanece limitada e isso deve ser explicitado.',
  'Análise determinística por regras documentadas, com cálculo explícito quando aplicável.',
  'Classificação de achados por severidade e risco, com providência sugerida e limite declarado.',
];

function unicos(lista: string[]): string[] {
  const vistos = new Set<string>();
  const resultado: string[] = [];
  for (const item of lista) {
    const limpo = limparTextoRelatorio(item);
    if (!limpo || vistos.has(limpo)) continue;
    vistos.add(limpo);
    resultado.push(limpo);
  }
  return resultado;
}

export function planoDosRiscos(riscos: Achado[]): Array<{ prazo: string; acao: string }> {
  const ordem: Record<string, number> = { critico: 0, alto: 1, medio: 2, baixo: 3, 'informacao-insuficiente': 4 };
  return [...riscos]
    .sort((a, b) => (ordem[a.nivelRisco] ?? 5) - (ordem[b.nivelRisco] ?? 5))
    .slice(0, 8)
    .map((risco) => ({
      prazo: risco.nivelRisco === 'critico' ? 'Imediato · até 7 dias'
        : risco.nivelRisco === 'alto' ? 'Curto prazo · até 30 dias'
          : risco.nivelRisco === 'medio' ? 'Médio prazo · até 60 dias'
            : risco.nivelRisco === 'baixo' ? 'Preventivo · até 90 dias'
              : 'Antes de decidir · coletar dados',
      acao: risco.providencia,
    }));
}

export function montarRelatorio(entrada: EntradaRelatorio): RelatorioAssistente {
  const riscos = entrada.riscos ?? [];
  const recomendacoes = unicos([
    ...(entrada.recomendacoes ?? []),
    ...riscos.slice(0, 5).map((risco) => risco.providencia),
    'Submeter este documento à validação do responsável fiscal antes de qualquer decisão.',
  ]);
  const limitacoes = unicos([...(entrada.limitacoes ?? []), AVISO_RELATORIO]);
  const premissas = unicos([
    ...(entrada.premissas ?? []),
    'Os dados foram informados pelo usuário e não foram confrontados com documentos originais nesta análise local.',
  ]);

  return {
    identificacao: {
      titulo: limparTextoRelatorio(entrada.titulo, 180) || 'Relatório técnico fiscal',
      responsavel: 'Walison Leopoldino Ferreira',
      data: formatarDataRelatorio(entrada.data),
      versao: '1.0',
      caracteristica: 'Documento educativo de análise fiscal · uso interno',
    },
    objetivo: limparTextoRelatorio(entrada.objetivo, 1200),
    cenario: limparTextoRelatorio(entrada.cenario, 1200),
    dados: (entrada.dados ?? []).map((dado) => ({
      rotulo: limparTextoRelatorio(dado.rotulo, 160),
      valor: limparTextoRelatorio(dado.valor, 600),
    })),
    premissas,
    metodologia: unicos([...(entrada.metodologia ?? []), ...METODOLOGIA_PADRAO]),
    resultado: limparTextoRelatorio(entrada.resultado, 3000),
    calculos: entrada.calculos ?? [],
    riscos,
    recomendacoes,
    plano: entrada.plano && entrada.plano.length > 0 ? entrada.plano : planoDosRiscos(riscos),
    fontes: entrada.fontes ?? [],
    limitacoes,
  };
}

export function textoRelatorio(relatorio: RelatorioAssistente): string {
  const linhas: string[] = [];
  const titulo = (texto: string) => linhas.push('', texto.toUpperCase(), '='.repeat(Math.min(72, texto.length)));
  linhas.push('WLF SOLUÇÕES FISCAIS · ' + relatorio.identificacao.titulo);
  linhas.push('Responsável: ' + relatorio.identificacao.responsavel);
  linhas.push('Data: ' + relatorio.identificacao.data + ' · Versão ' + relatorio.identificacao.versao);
  linhas.push(relatorio.identificacao.caracteristica);
  titulo('Objetivo');
  linhas.push(relatorio.objetivo || 'Não informado.');
  titulo('Cenário analisado');
  linhas.push(relatorio.cenario || 'Não informado.');
  if (relatorio.dados.length > 0) {
    titulo('Dados informados');
    for (const dado of relatorio.dados) linhas.push('- ' + dado.rotulo + ': ' + dado.valor);
  }
  titulo('Premissas');
  for (const premissa of relatorio.premissas) linhas.push('- ' + premissa);
  titulo('Metodologia');
  for (const item of relatorio.metodologia) linhas.push('- ' + item);
  titulo('Resultado');
  linhas.push(relatorio.resultado || 'Sem resultado registrado.');
  if (relatorio.calculos.length > 0) {
    titulo('Memória de cálculo');
    for (const calculo of relatorio.calculos) {
      linhas.push('- ' + calculo.titulo);
      linhas.push('  Fórmula: ' + calculo.formula);
      linhas.push('  Resultado: ' + calculo.resultado);
      if (calculo.premissas.length > 0) linhas.push('  Premissas: ' + calculo.premissas.join('; '));
    }
  }
  if (relatorio.riscos.length > 0) {
    titulo('Riscos e pontos de atenção');
    for (const risco of relatorio.riscos) {
      linhas.push('- [' + risco.nivelRisco.toUpperCase() + '] ' + risco.categoria + ': ' + risco.motivo);
      linhas.push('  Consequência: ' + risco.consequencia);
      linhas.push('  Providência: ' + risco.providencia);
    }
  }
  if (relatorio.recomendacoes.length > 0) {
    titulo('Recomendações');
    for (const recomendacao of relatorio.recomendacoes) linhas.push('- ' + recomendacao);
  }
  if (relatorio.plano.length > 0) {
    titulo('Plano de ação');
    for (const item of relatorio.plano) linhas.push('- ' + item.prazo + ': ' + item.acao);
  }
  if (relatorio.fontes.length > 0) {
    titulo('Fontes');
    for (const fonte of relatorio.fontes) {
      linhas.push('- ' + fonte.orgao + ' · ' + fonte.documento + ' (' + fonte.data + ') · ' + fonte.status);
      if (fonte.versao) linhas.push('  Versão: ' + fonte.versao);
      if (fonte.dataPublicacao) linhas.push('  Publicação: ' + fonte.dataPublicacao);
      if (fonte.dataAtualizacao) linhas.push('  Atualização informada pela fonte: ' + fonte.dataAtualizacao);
      if (fonte.dataConsulta) linhas.push('  Consulta registrada: ' + fonte.dataConsulta);
      linhas.push('  Vigência: ' + fonte.vigencia);
      if (fonte.metodoColeta) linhas.push('  Método de obtenção: ' + fonte.metodoColeta);
      if (fonte.evidencia) linhas.push('  Evidência da conferência: ' + fonte.evidencia);
      linhas.push('  ' + fonte.url);
      linhas.push('  Trecho/relação: ' + fonte.parteRelevante.slice(0, 200));
    }
  }
  titulo('Limitações');
  for (const limitacao of relatorio.limitacoes) linhas.push('- ' + limitacao);
  linhas.push('', 'Relatório montado localmente no Assistente Fiscal WLF. A geração deste documento não realiza novo envio de dados a serviços externos. Pesquisas externas eventualmente autorizadas são independentes e devem ser consideradas conforme o aviso de privacidade exibido no momento da consulta.');
  return linhas.join('\n');
}

function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function listaHtml(itens: string[]): string {
  if (itens.length === 0) return '<p>Não informado.</p>';
  return '<ul>' + itens.map((item) => '<li>' + escaparHtml(item) + '</li>').join('') + '</ul>';
}

export function htmlRelatorio(relatorio: RelatorioAssistente): string {
  const dados = relatorio.dados.length === 0
    ? '<p>Nenhum dado estruturado informado.</p>'
    : '<table><tbody>' + relatorio.dados.map((dado) =>
      '<tr><th>' + escaparHtml(dado.rotulo) + '</th><td>' + escaparHtml(dado.valor) + '</td></tr>').join('') + '</tbody></table>';
  const calculos = relatorio.calculos.length === 0 ? '' : '<h2>Memória de cálculo</h2>' + relatorio.calculos.map((calculo) =>
    '<article class="bloco"><h3>' + escaparHtml(calculo.titulo) + '</h3><p><strong>Fórmula:</strong> ' +
    escaparHtml(calculo.formula) + '</p><p><strong>Resultado:</strong> ' + escaparHtml(calculo.resultado) +
    '</p><p><strong>Premissas:</strong> ' + escaparHtml(calculo.premissas.join('; ')) + '</p></article>').join('');
  const riscos = relatorio.riscos.length === 0 ? '' : '<h2>Riscos e pontos de atenção</h2><table><thead><tr><th>Nível</th><th>Categoria</th><th>Motivo</th><th>Consequência</th><th>Providência</th></tr></thead><tbody>' +
    relatorio.riscos.map((risco) => '<tr><td>' + escaparHtml(risco.nivelRisco) + '</td><td>' + escaparHtml(risco.categoria) +
      '</td><td>' + escaparHtml(risco.motivo) + '</td><td>' + escaparHtml(risco.consequencia) + '</td><td>' + escaparHtml(risco.providencia) + '</td></tr>').join('') + '</tbody></table>';
  const plano = relatorio.plano.length === 0 ? '' : '<h2>Plano de ação</h2><table><thead><tr><th>Prazo</th><th>Ação</th></tr></thead><tbody>' +
    relatorio.plano.map((item) => '<tr><td>' + escaparHtml(item.prazo) + '</td><td>' + escaparHtml(item.acao) + '</td></tr>').join('') + '</tbody></table>';
  const fontes = relatorio.fontes.length === 0 ? '<p>Nenhuma fonte localizada.</p>' : '<ol>' + relatorio.fontes.map((fonte) => {
    const metadados = [
      fonte.versao ? 'Versão: ' + fonte.versao : '',
      fonte.dataPublicacao ? 'Publicação: ' + fonte.dataPublicacao : '',
      fonte.dataAtualizacao ? 'Atualização informada: ' + fonte.dataAtualizacao : '',
      fonte.dataConsulta ? 'Consulta registrada: ' + fonte.dataConsulta : '',
      'Vigência: ' + fonte.vigencia,
      fonte.metodoColeta ? 'Método: ' + fonte.metodoColeta : '',
      fonte.evidencia ? 'Evidência: ' + fonte.evidencia : '',
    ].filter(Boolean);
    return '<li><strong>' + escaparHtml(fonte.orgao) + '</strong> — ' + escaparHtml(fonte.documento) + ' (' + escaparHtml(fonte.data) +
      ', ' + escaparHtml(fonte.status) + ')<p class="meta">' + metadados.map(escaparHtml).join(' · ') +
      '</p>' + escaparHtml(fonte.parteRelevante) + '<br><a href="' + escaparHtml(fonte.url) +
      '" target="_blank" rel="noopener noreferrer">' + escaparHtml(fonte.url) + '</a></li>';
  }).join('') + '</ol>';

  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' +
    escaparHtml(relatorio.identificacao.titulo) + ' · WLF</title><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#102a43;max-width:900px;margin:32px auto;padding:0 24px;line-height:1.55}' +
    'header{border-bottom:3px solid #c9a227;padding-bottom:16px;margin-bottom:24px}' +
    'h1{font-size:24px;margin:0 0 8px}h2{font-size:17px;margin-top:28px;border-bottom:1px solid #d9e2ec;padding-bottom:4px}h3{font-size:15px;margin:14px 0 4px}' +
    'table{width:100%;border-collapse:collapse;margin:10px 0;font-size:13px}th,td{border:1px solid #d9e2ec;padding:6px 8px;text-align:left;vertical-align:top}' +
    'th{background:#f0f4f8}ul,ol{padding-left:22px}.meta{font-size:13px;color:#486581}.aviso{margin-top:28px;padding:12px 16px;background:#fff8e1;border-left:4px solid #c9a227;font-size:13px}' +
    '.bloco{border:1px solid #d9e2ec;border-radius:6px;padding:8px 12px;margin:8px 0}' +
    '@media print{body{margin:0;max-width:none}a{color:inherit;text-decoration:none}}</style></head><body>' +
    '<header><h1>WLF Soluções Fiscais</h1><p class="meta"><strong>' + escaparHtml(relatorio.identificacao.titulo) +
    '</strong><br>Responsável: ' + escaparHtml(relatorio.identificacao.responsavel) + ' · Data: ' +
    escaparHtml(relatorio.identificacao.data) + ' · Versão ' + escaparHtml(relatorio.identificacao.versao) + '<br>' +
    escaparHtml(relatorio.identificacao.caracteristica) + '</p></header>' +
    '<h2>Objetivo</h2><p>' + escaparHtml(relatorio.objetivo || 'Não informado.') + '</p>' +
    '<h2>Cenário analisado</h2><p>' + escaparHtml(relatorio.cenario || 'Não informado.') + '</p>' +
    '<h2>Dados informados</h2>' + dados +
    '<h2>Premissas</h2>' + listaHtml(relatorio.premissas) +
    '<h2>Metodologia</h2>' + listaHtml(relatorio.metodologia) +
    '<h2>Resultado</h2><p>' + escaparHtml(relatorio.resultado || 'Sem resultado registrado.') + '</p>' +
    calculos + riscos +
    '<h2>Recomendações</h2>' + listaHtml(relatorio.recomendacoes) + plano +
    '<h2>Fontes</h2>' + fontes +
    '<h2>Limitações</h2>' + listaHtml(relatorio.limitacoes) +
    '<p class="aviso">' + escaparHtml(AVISO_RELATORIO) + '</p>' +
    '<p class="meta">Relatório montado localmente. A geração do documento não realiza novo envio de dados a serviços externos; pesquisas externas eventualmente autorizadas são independentes e seguem o aviso de privacidade da consulta.</p>' +
    '</body></html>';
}

export function relatorioDaResposta(
  resposta: RespostaAssistente,
  extras: {
    objetivo?: string;
    cenario?: string;
    dados?: Array<{ rotulo: string; valor: string }>;
    premissas?: string[];
    data?: string;
  } = {},
): RelatorioAssistente {
  const recomendacoes = resposta.achados.map((achado) => achado.providencia);
  const plano = resposta.atividade === 'reforma'
    ? resposta.secoes.find((secao) => secao.id === 'plano-reforma')?.itens?.map((item) => {
      const partes = item.split(' :: ');
      return { prazo: partes[0] ?? 'Planejamento', acao: partes[1] ?? item };
    })
    : undefined;
  return montarRelatorio({
    titulo: resposta.titulo,
    atividade: resposta.atividade,
    objetivo: extras.objetivo ?? resposta.secoes.find((secao) => secao.id === 'objetivo')?.texto ?? resposta.titulo,
    cenario: extras.cenario ?? resposta.secoes.find((secao) => secao.id === 'cenario')?.texto ?? 'Cenário descrito na análise.',
    dados: extras.dados ?? resposta.secoes.find((secao) => secao.id === 'dados')?.tabela?.linhas.map((linha) => ({
      rotulo: linha[0] ?? '', valor: linha[1] ?? '',
    })) ?? [],
    premissas: extras.premissas ?? resposta.secoes.find((secao) => secao.id === 'premissas')?.itens ?? [],
    resultado: resposta.conclusao,
    calculos: resposta.calculos,
    riscos: resposta.achados,
    recomendacoes,
    ...(plano ? { plano } : {}),
    fontes: resposta.fontes,
    limitacoes: resposta.limitacoes,
    informacoesPendentes: resposta.informacoesPendentes,
    data: extras.data,
  });
}
