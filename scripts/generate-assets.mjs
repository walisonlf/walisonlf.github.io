/**
 * Gera os assets rasterizados usados em metadados (Open Graph e ícone iOS).
 *
 * Uso: node scripts/generate-assets.mjs
 * Requer `sharp` (já instalado como dependência transitiva do Astro).
 * Se o texto não renderizar no seu sistema, substitua o SVG por um arquivo
 * exportado do seu editor de design e mantenha os mesmos nomes de saída.
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publico = path.join(raiz, 'public');

const fonte = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a1c36"/>
      <stop offset="0.55" stop-color="#0e2342"/>
      <stop offset="1" stop-color="#081527"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e3c877"/>
      <stop offset="1" stop-color="#b8923a"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>

  <g opacity="0.16" stroke="#c9a548" stroke-width="1">
    <path d="M760 630 L1040 120"/>
    <path d="M820 630 L1100 120"/>
    <path d="M880 630 L1160 120"/>
    <path d="M940 630 L1220 120"/>
  </g>

  <circle cx="1080" cy="90" r="210" fill="none" stroke="#c9a548" stroke-opacity="0.12" stroke-width="1.5"/>

  <rect x="84" y="74" width="92" height="92" rx="20" fill="#0d2240" stroke="#c9a548" stroke-opacity="0.75" stroke-width="1.6"/>
  <text x="130" y="132" text-anchor="middle" font-family="${fonte}" font-size="26" font-weight="800" letter-spacing="1" fill="#ffffff">WLF</text>
  <path d="M104 148 h52" stroke="#c9a548" stroke-width="2.4" stroke-linecap="round"/>

  <text x="204" y="112" font-family="${fonte}" font-size="21" font-weight="700" letter-spacing="4" fill="#c9a548">WLF INTELIG&#202;NCIA FISCAL</text>
  <text x="204" y="146" font-family="${fonte}" font-size="19" font-weight="400" letter-spacing="0.4" fill="#9fb3cc">Consultoria fiscal e tribut&#225;ria</text>

  <text x="84" y="300" font-family="${fonte}" font-size="62" font-weight="700" fill="#ffffff">Fiscalidade com m&#233;todo,</text>
  <text x="84" y="378" font-family="${fonte}" font-size="62" font-weight="700" fill="#ffffff">tecnologia e clareza.</text>

  <rect x="86" y="424" width="96" height="4" rx="2" fill="url(#gold)"/>

  <text x="84" y="492" font-family="${fonte}" font-size="25" font-weight="400" fill="#c7d5e6">Diagn&#243;stico fiscal &#183; Reforma Tribut&#225;ria &#183; Radar Tribut&#225;rio</text>

  <text x="84" y="566" font-family="${fonte}" font-size="19" font-weight="600" letter-spacing="1.4" fill="#8ea4bf">MAPEAR &#183; PRIORIZAR &#183; DECIDIR &#183; AGIR</text>
</svg>`;

const iconeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f2747"/>
      <stop offset="1" stop-color="#081527"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" fill="url(#bg)"/>
  <rect x="4.6" y="4.6" width="54.8" height="54.8" rx="10.5" fill="none" stroke="#c9a548" stroke-opacity="0.8" stroke-width="1.4"/>
  <text x="32" y="37.4" text-anchor="middle" font-family="${fonte}" font-size="17.5" font-weight="800" letter-spacing="0.6" fill="#ffffff">WLF</text>
  <path d="M19 44h26" stroke="#c9a548" stroke-width="2" stroke-linecap="round"/>
</svg>`;

await mkdir(publico, { recursive: true });

await sharp(Buffer.from(ogSvg)).png({ quality: 92 }).toFile(path.join(publico, 'og-wlf.png'));
await sharp(Buffer.from(iconeSvg)).resize(180, 180).png().toFile(path.join(publico, 'apple-touch-icon.png'));

console.log('Assets gerados: public/og-wlf.png, public/apple-touch-icon.png');
