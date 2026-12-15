/**
 * Renderização HTML compartilhada dos blocos do diagnóstico guiado.
 * Usada pela ferramenta e pelo relatório executivo imprimível.
 */

import type { ResultadoDiagnostico } from './diagnostico-guiado';

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


export function renderizarMapaExposicao(resultado: ResultadoDiagnostico): string {
  return resultado.dimensoes
    .map((dimensao) => {
      const percentual = Math.round((dimensao.valor / 3) * 100);
      return `
        <div class="diag-mapa__item">
          <div class="diag-mapa__topo">
            <span class="diag-mapa__nome">${escaparHtml(dimensao.titulo)}</span>
            <span class="diag-mapa__nivel">${escaparHtml(dimensao.nivelRotulo)} · ${dimensao.valor}/3</span>
          </div>
          <div
            class="diag-mapa__trilho"
            role="img"
            aria-label="${escaparHtml(dimensao.titulo)}: exposição ${escaparHtml(dimensao.nivelRotulo.toLowerCase())}, ${dimensao.valor} de 3"
          >
            <span
              class="diag-mapa__fill diag-mapa__fill--${dimensao.nivel}"
              style="width: ${percentual}%"
            ></span>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderizarPrioridades(resultado: ResultadoDiagnostico): string {
  if (resultado.prioridades.length === 0) {
    return '<p class="diag-sem-prioridade">Nenhuma dimensão com exposição relevante foi declarada. Mantenha a revisão periódica e confirme os pontos ainda não documentados.</p>';
  }

  return `
    <ol class="diag-prioridades">
      ${resultado.prioridades
        .map(
          (dimensao, indice) => `
            <li class="diag-prioridade diag-prioridade--${dimensao.nivel}">
              <span class="diag-prioridade__numero">${String(indice + 1).padStart(2, '0')}</span>
              <div class="diag-prioridade__corpo">
                <div class="diag-prioridade__topo">
                  <h4>${escaparHtml(dimensao.titulo)}</h4>
                  <span class="diag-selo diag-selo--${dimensao.nivel}">${escaparHtml(dimensao.nivelRotulo)} · ${dimensao.valor}/3</span>
                </div>
                <p class="diag-prioridade__leitura">${escaparHtml(dimensao.leitura)}</p>
                <p class="diag-prioridade__acao"><strong>Ação inicial:</strong> ${escaparHtml(dimensao.acaoSugerida)}</p>
                <a class="diag-link" href="${escaparHtml(dimensao.ferramenta.href)}">${escaparHtml(dimensao.ferramenta.rotulo)} →</a>
              </div>
            </li>
          `,
        )
        .join('')}
    </ol>
  `;
}

export function renderizarDimensoesDetalhadas(resultado: ResultadoDiagnostico): string {
  return `
    <div class="diag-detalhes">
      ${resultado.dimensoes
        .map(
          (dimensao) => `
            <article class="diag-detalhe">
              <header class="diag-detalhe__cabecalho">
                <h4>${escaparHtml(dimensao.titulo)}</h4>
                <span class="diag-selo diag-selo--${dimensao.nivel}">${escaparHtml(dimensao.nivelRotulo)} · ${dimensao.valor}/3</span>
              </header>
              <p class="diag-detalhe__leitura"><strong>Situação declarada:</strong> ${escaparHtml(dimensao.leitura)}</p>
              <p class="diag-detalhe__acao"><strong>Ação inicial sugerida:</strong> ${escaparHtml(dimensao.acaoSugerida)}</p>
              <a class="diag-link" href="${escaparHtml(dimensao.ferramenta.href)}">${escaparHtml(dimensao.ferramenta.rotulo)} →</a>
            </article>
          `,
        )
        .join('')}
    </div>
  `;
}

export function renderizarPlanoSugerido(
  resultado: ResultadoDiagnostico,
  urlWhatsApp: string,
  incluirLinkRelatorio = true,
): string {
  const plano = resultado.plano;
  return `
    <div class="diag-plano">
      <div class="diag-plano__conteudo">
        <span class="eyebrow">Plano sugerido para conversar</span>
        <h3>${escaparHtml(plano.nome)}</h3>
        <p class="diag-plano__preco">${escaparHtml(plano.preco)}</p>
        <p>${escaparHtml(plano.justificativa)}</p>
        <p class="diag-plano__nota">
          Sugestão gerada apenas pelas respostas declaradas. Não representa contratação, diagnóstico
          fechado nem garantia de resultado.
        </p>
      </div>
      <div class="diag-plano__acoes no-print">
        <a
          class="btn btn--gold btn--block"
          href="${escaparHtml(urlWhatsApp)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          Falar no WhatsApp sobre este resultado
        </a>
        <a class="btn btn--outline btn--block" href="${escaparHtml(plano.href)}">
          Ver escopo do plano
        </a>
        ${
          incluirLinkRelatorio
            ? '<a class="btn btn--ghost btn--block" href="/ferramentas/diagnostico-guiado/relatorio">Abrir relatório executivo</a>'
            : ''
        }
      </div>
    </div>
  `;
}
