# Descoberta e confiança editorial

Como o site é encontrado e como o leitor confere quem assina o conteúdo.
Tudo custo zero, sem conta nova e sem manutenção manual recorrente.

## Confiança editorial

- `/autor/` — página do autor e responsável técnico (nome, CRC, experiência
  confirmada, LinkedIn, sem foto), com dados estruturados `ProfilePage`.
- `/politica-editorial/` — política editorial e de correções pública:
  fontes oficiais primeiro, revisão, correções registradas e limites.
- Selo de revisão (`src/components/SeloRevisao.astro`) em guias e
  ferramentas: data, frescor ("revisado há X"), responsável e link para a
  política. Nas notícias do Radar, as datas de publicação/coleta e o estado
  de verificação já aparecem na própria página.
- Dados do autor e da política têm fonte única em `src/config/editorial.ts`.

## Feeds (RSS)

- Radar Tributário: `/radar-tributario/rss.xml` (e por tema em
  `/radar-tributario/rss/<tema>.xml`).
- Guias abertos: `/guias/rss.xml` — a data de cada item é a revisão
  editorial do guia, nunca a data do deploy.
- Os dois feeds são anunciados no `<head>` de todas as páginas
  (`src/components/SEO.astro`) e linkados na página do autor e na política.

## Imagem de compartilhamento por página

- Guias: `/og/guias/<slug>.png`; ferramentas: `/og/ferramentas/<slug>.png`.
- Geradas no build a partir do título (`src/lib/compartilhamento.ts`),
  1200x630, azul-marinho com dourado no detalhe e texto branco.
- Guia ou ferramenta nova ganha imagem automaticamente; o restante do site
  segue com a imagem institucional `/og-wlf-2026-12.png`.
- Botões de compartilhar leves (`src/components/Compartilhar.astro`):
  WhatsApp, LinkedIn, X, e-mail e copiar link, sem SDK nem contador.

## IndexNow (Bing e parceiros)

Sem conta: o protocolo pede só uma chave pública hospedada no domínio.

- Chave em `public/cb8dba0da1727d085d1b377699e4495f.txt` (conteúdo = a chave).
- Depois de um deploy com páginas novas/atualizadas, rode:

  ```bash
  node scripts/indexnow.mjs
  ```

  O script lê o sitemap publicado e envia as URLs públicas do site.
  Resposta 200/202 = recebido. Não é garantia de indexação nem de posição.
- Google não usa IndexNow: lá vale o sitemap no Search Console (já verificado).

## Breadcrumbs e conteúdo relacionado

- Breadcrumb visual + `BreadcrumbList` vêm do `PageHero` (trilha) em guias,
  ferramentas, autor e política.
- Guias linkam Radar relacionado, datas, hub, ferramenta e os outros guias;
  ferramentas linkam conteúdo relacionado e outras ferramentas.
