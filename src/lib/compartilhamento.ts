/**
 * Descoberta e compartilhamento: links leves de compartilhar, imagem
 * social própria por guia/ferramenta (SVG gerado no build e convertido
 * para PNG) e rótulo de frescor do dado. Funções puras e testáveis;
 * nenhum script ou contador de rede social é carregado.
 */

export function escaparXml(valor: string): string {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface LinkCompartilhar {
  rotulo: string;
  href: string;
}

/** Links de compartilhamento sem SDK: só URLs públicas das redes. */
export function linksCompartilhar(url: string, titulo: string): LinkCompartilhar[] {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(titulo);
  return [
    { rotulo: 'WhatsApp', href: `https://wa.me/?text=${t}%20${u}` },
    { rotulo: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { rotulo: 'X', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { rotulo: 'E-mail', href: `mailto:?subject=${t}&body=${u}` },
  ];
}

/** Quebra o título em linhas curtas para a imagem social. */
export function quebrarTitulo(titulo: string, maxCaracteres = 26, maxLinhas = 4): string[] {
  const palavras = titulo.trim().split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of palavras) {
    const candidata = atual ? `${atual} ${palavra}` : palavra;
    if (candidata.length <= maxCaracteres || !atual) {
      atual = candidata;
    } else {
      linhas.push(atual);
      atual = palavra;
      if (linhas.length === maxLinhas - 1) break;
    }
  }
  const restantes = palavras.join(' ');
  if (linhas.length < maxLinhas) {
    const consumido = linhas.join(' ').length;
    const resto = restantes.slice(consumido).trim();
    if (resto) linhas.push(resto.length > maxCaracteres + 8 ? `${resto.slice(0, maxCaracteres + 7).trimEnd()}…` : resto);
  }
  return linhas.length > 0 ? linhas : [titulo];
}

/**
 * Imagem social 1200x630 na identidade da WLF: azul-marinho, dourado só
 * no detalhe do falcão/marca e texto branco legível. O título é o da
 * página, para o compartilhamento dizer do que se trata.
 */
export function montarSvgOg(titulo: string, rotulo: string): string {
  const linhas = quebrarTitulo(titulo);
  const tamanhoFonte = linhas.length <= 2 ? 64 : linhas.length === 3 ? 56 : 48;
  const alturaLinha = Math.round(tamanhoFonte * 1.18);
  const yInicial = 315 - Math.round(((linhas.length - 1) * alturaLinha) / 2) + Math.round(tamanhoFonte * 0.35);
  const textos = linhas
    .map(
      (linha, i) =>
        `<text x="96" y="${yInicial + i * alturaLinha}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${tamanhoFonte}" font-weight="bold" fill="#ffffff">${escaparXml(linha)}</text>`,
    )
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#061226"/>
      <stop offset="0.55" stop-color="#0a1c36"/>
      <stop offset="1" stop-color="#0d2547"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="0" y="0" width="14" height="630" fill="#c9a548"/>
  <text x="96" y="104" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="bold" letter-spacing="4" fill="#c9a548">${escaparXml(rotulo.toUpperCase())}</text>
  ${textos}
  <text x="96" y="548" font-family="DejaVu Sans, Arial, sans-serif" font-size="32" font-weight="bold" fill="#ffffff">WLF Soluções Fiscais</text>
  <text x="96" y="588" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#a9bacf">wlfsolucoesfiscais.online · 100% online</text>
</svg>
`;
}

/**
 * Rótulo de frescor: há quanto tempo o conteúdo foi revisado, sem
 * prometer atualidade que a data não sustenta.
 */
export function rotuloFrescor(revisaoIso: string, hoje: Date = new Date()): string {
  const revisao = Date.parse(`${revisaoIso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(revisao)) return 'Data de revisão não informada';
  const dias = Math.floor((hoje.getTime() - revisao) / 86_400_000);
  if (dias <= 0) return 'Revisado hoje';
  if (dias === 1) return 'Revisado ontem';
  if (dias < 30) return `Revisado há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? 'Revisado há 1 mês' : `Revisado há ${meses} meses`;
  const anos = Math.floor(meses / 12);
  return anos === 1 ? 'Revisado há 1 ano' : `Revisado há ${anos} anos`;
}
