/**
 * Gera os ativos oficiais de marca a partir da arte-mestra da WLF.
 *
 * Fonte: src/assets/marca/wlf-logo-falcao-original.jpg (arte oficial, 1600x1600).
 * O falcão, as letras WLF e o descritor são derivados da imagem original por
 * recorte e redimensionamento — nenhum elemento é redesenhado ou substituído.
 *
 * Para os ícones pequenos, apenas o fundo azul-marinho é reconstruído na área
 * onde ficam as letras WLF (abaixo do falcão), de modo que o símbolo apareça
 * centralizado, sem texto cortado.
 *
 * Uso: npm run assets
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publico = path.join(raiz, 'public');
const marcaDir = path.join(publico, 'marca');
const mestre = path.join(raiz, 'src', 'assets', 'marca', 'wlf-logo-falcao-original.jpg');
const versao = '2026-12';

await mkdir(marcaDir, { recursive: true });

const meta = await sharp(mestre).metadata();
if (meta.width !== 1600 || meta.height !== 1600) {
  throw new Error(`Arte-mestra inesperada: ${meta.width}x${meta.height}. Esperado 1600x1600.`);
}

// 1) Logotipo completo oficial (arte inteira, proporção 1:1 preservada).
const logoCompleto = path.join(marcaDir, `wlf-logo-completo-${versao}`);
// Sem PNG do logotipo completo (M3): a versão WebP abaixo é a usada no site
// e pesa ~9x menos. O PNG guardado (329 KB) foi removido do repositório.
await sharp(mestre)
  .resize(800, 800, { fit: 'fill', kernel: 'lanczos3' })
  .webp({ quality: 92, effort: 6 })
  .toFile(`${logoCompleto}.webp`);

// 2) Base limpa para os ícones: mantém o falcão intacto (y 265..933) e
// reconstrói o fundo abaixo de y=942, removendo as letras WLF/descritor.
const { data, info } = await sharp(mestre).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;
const limpo = Buffer.from(data);
const yBase = 941;
const yFundo = 1560;
const suavizarLinha = (origemY) => {
  const linha = new Float64Array(width * channels);
  for (let x = 0; x < width; x++) {
    for (let c = 0; c < channels; c++) {
      linha[x * channels + c] = data[(origemY * width + x) * channels + c];
    }
  }
  // Média móvel em duas passadas (raio 60 px) para remover ruído de JPEG
  // sem apagar o gradiente horizontal suave do fundo original.
  const raio = 60;
  for (let passada = 0; passada < 2; passada++) {
    const copia = linha.slice();
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < channels; c++) {
        let soma = 0;
        for (let k = -raio; k <= raio; k++) {
          const xx = Math.min(width - 1, Math.max(0, x + k));
          soma += copia[xx * channels + c];
        }
        linha[x * channels + c] = soma / (raio * 2 + 1);
      }
    }
  }
  return linha;
};
const rowBase = suavizarLinha(yBase);
const rowFundo = suavizarLinha(yFundo);
for (let y = 936; y < height; y++) {
  const t = Math.min(1, Math.max(0, (y - yBase) / (yFundo - yBase)));
  const mistura = y < 961 ? (y - 936) / 25 : 1;
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * channels;
    const j = x * channels;
    for (let c = 0; c < channels; c++) {
      const alvo = rowBase[j + c] + (rowFundo[j + c] - rowBase[j + c]) * t;
      limpo[i + c] = Math.round(limpo[i + c] * (1 - mistura) + alvo * mistura);
    }
  }
}
const baseLimpa = sharp(limpo, { raw: { width, height, channels } });

// Recorte quadrado centralizado no falcão (centro 751,599; margens seguras).
const tamanhoRecorte = 960;
const recorteFalcao = {
  left: 751 - tamanhoRecorte / 2,
  top: 599 - tamanhoRecorte / 2,
  width: tamanhoRecorte,
  height: tamanhoRecorte,
};

const falcaoMaster = await baseLimpa
  .clone()
  .extract(recorteFalcao)
  .png({ compressionLevel: 9 })
  .toBuffer();

// Sem PNG do falcão (M3): o cabeçalho usa o WebP leve abaixo; o PNG de
// 512 px (220 KB) foi removido do repositório.

// Versão leve para o cabeçalho (44 px, 2x = 88 px; usamos 128 px).
await sharp(falcaoMaster)
  .resize(128, 128, { kernel: 'lanczos3' })
  .webp({ quality: 90, alphaQuality: 100 })
  .toFile(path.join(marcaDir, `falcao-wlf-${versao}.webp`));

// PNG com paleta (M3): ícones bem mais leves, mesma arte e dimensões.
const icone = (tamanho) => sharp(falcaoMaster).resize(tamanho, tamanho, { kernel: 'lanczos3' }).png({ compressionLevel: 9, palette: true, quality: 90 });

await icone(32).toFile(path.join(publico, 'favicon-32.png'));
const png32 = await icone(32).toBuffer();
const png180 = await icone(180).toBuffer();
await writeFile(path.join(publico, 'apple-touch-icon.png'), png180);
await icone(192).toFile(path.join(publico, 'icon-192.png'));
await icone(512).toFile(path.join(publico, 'icon-512.png'));

// favicon.ico: um único quadro PNG 32x32 embrulhado no formato ICO.
const cabecalho = Buffer.alloc(6);
cabecalho.writeUInt16LE(0, 0);
cabecalho.writeUInt16LE(1, 2);
cabecalho.writeUInt16LE(1, 4);
const entrada = Buffer.alloc(16);
entrada[0] = 32;
entrada[1] = 32;
entrada[2] = 0;
entrada[3] = 0;
entrada.writeUInt16LE(1, 4);
entrada.writeUInt16LE(32, 6);
entrada.writeUInt32LE(png32.length, 8);
entrada.writeUInt32LE(22, 12);
await writeFile(path.join(publico, 'favicon.ico'), Buffer.concat([cabecalho, entrada, png32]));

// favicon.svg: falcão da arte oficial embutido em PNG, com cantos arredondados.
const png64 = await icone(64).toBuffer();
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="WLF Soluções Fiscais">
  <defs><clipPath id="r"><rect width="64" height="64" rx="14"/></clipPath></defs>
  <g clip-path="url(#r)">
    <image width="64" height="64" href="data:image/png;base64,${png64.toString('base64')}"/>
  </g>
</svg>
`;
await writeFile(path.join(publico, 'favicon.svg'), faviconSvg);

// 3) Open Graph 1200x630: arte completa preservada em cartão + fundo da marca.
const cardSize = 560;
const card = await sharp(mestre)
  .resize(cardSize, cardSize, { fit: 'fill', kernel: 'lanczos3' })
  .png()
  .toBuffer();
const mascara = Buffer.from(
  `<svg width="${cardSize}" height="${cardSize}"><rect width="${cardSize}" height="${cardSize}" rx="28" fill="#fff"/></svg>`,
);
const cardArredondado = await sharp(card)
  .composite([{ input: mascara, blend: 'dest-in' }])
  .png()
  .toBuffer();
const borda = Buffer.from(
  `<svg width="${cardSize}" height="${cardSize}"><rect x="1" y="1" width="${cardSize - 2}" height="${cardSize - 2}" rx="28" fill="none" stroke="#c9a548" stroke-opacity="0.55" stroke-width="2"/></svg>`,
);
const cardFinal = await sharp(cardArredondado).composite([{ input: borda }]).png().toBuffer();

const fundoOg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#061226"/>
      <stop offset="0.55" stop-color="#0a1c36"/>
      <stop offset="1" stop-color="#0d2547"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#c9a548" stop-opacity="0.20"/>
      <stop offset="0.55" stop-color="#c9a548" stop-opacity="0.06"/>
      <stop offset="1" stop-color="#c9a548" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grade" width="52" height="52" patternUnits="userSpaceOnUse">
      <path d="M52 0H0V52" fill="none" stroke="#c9a548" stroke-opacity="0.05" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#grade)"/>
  <circle cx="600" cy="315" r="330" fill="url(#glow)"/>
  <circle cx="600" cy="315" r="292" fill="none" stroke="#c9a548" stroke-opacity="0.18" stroke-width="1.5"/>
  <circle cx="600" cy="315" r="306" fill="none" stroke="#c9a548" stroke-opacity="0.08" stroke-width="1"/>
</svg>`;

await sharp(Buffer.from(fundoOg))
  .composite([
    {
      input: cardFinal,
      left: Math.round((1200 - cardSize) / 2),
      top: Math.round((630 - cardSize) / 2),
    },
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(publico, `og-wlf-${versao}.png`));

console.log('Ativos de marca gerados a partir da arte oficial:');
console.log(`- public/marca/wlf-logo-completo-${versao}.webp`);
console.log(`- public/marca/falcao-wlf-${versao}.webp`);
console.log('- public/favicon.ico, favicon-32.png, favicon.svg, apple-touch-icon.png');
console.log('- public/icon-192.png, icon-512.png');
console.log(`- public/og-wlf-${versao}.png`);