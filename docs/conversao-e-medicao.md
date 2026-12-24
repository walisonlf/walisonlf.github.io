# Conversão e medição — WLF Soluções Fiscais

Como funcionam o agendamento, a qualificação, o teste A/B de CTA e a leitura
do Google Search Console. Tudo custo zero, sem conta nova, sem cookie invasivo
e sem coletar dado sensível. Preços, WhatsApp e atendimento 100% online não
mudam por nada aqui. Backup e reversão já estão documentados em
`docs/automacao-e-reversao.md` (PR #205) e não foram duplicados.

## Agendamento da conversa inicial (diagnóstico)

Na página `/diagnostico-reforma-2027/`, seção **Agendar a conversa inicial**
(`src/components/AgendarDiagnostico.astro`):

- A pessoa responde três perguntas curtas — regime tributário, faixa de
  faturamento anual e ERP/sistema fiscal — e escolhe a janela preferida
  (manhã ou tarde de dia útil, ou qualquer janela).
- O botão monta a mensagem pronta e abre o WhatsApp pelo caminho contado
  `/ir/whatsapp/agendamento-diagnostico/#t=...`. O texto vai no fragmento da
  URL, que nunca é enviado ao servidor do site; nada é salvo no site.
- A janela é **preferência, não reserva**: a confirmação do horário acontece
  na conversa. Não há agenda externa, conta nova nem promessa de horário.
- Anti-spam sem captcha: campo-armadilha (honeypot) invisível e tempo mínimo
  de 3 segundos antes de abrir o WhatsApp. O mesmo par foi aplicado ao
  formulário do checklist gratuito (`/checklist-reforma-gratuito/`).

## Página do parceiro comercial

`/parceiro-comercial/` apresenta o sócio comercial com as regras do teste
aprovadas em 22/12/2026: o parceiro traz clientes e vende, a WLF entrega o
trabalho fiscal, **30% dos contratos que o parceiro trouxer**, **teste de 90
dias com meta de 2 clientes pagantes**, **sem exclusividade** e **o cliente é
da WLF**. O CTA usa o contexto contado `/ir/whatsapp/parceiro-comercial/`.
A página está ligada no rodapé (Institucional → Parceria comercial).

## Teste A/B do CTA do diagnóstico — como ler

O botão principal do topo da página do diagnóstico alterna dois rótulos
(`src/components/CtaTesteAB.astro`):

- **Variante A:** "Quero o Diagnóstico Completo" →
  `/ir/whatsapp/cta-diagnostico-a/`
- **Variante B:** "Agendar conversa sobre o diagnóstico" →
  `/ir/whatsapp/cta-diagnostico-b/`

As duas levam à mesma conversa e à mesma mensagem; muda só a chamada.
O sorteio é 50/50 a cada carregamento, **sem cookie, sem localStorage e sem
identificador** — a mesma pessoa pode ver as duas variantes em visitas
diferentes, e é por isso que a leitura é aproximada.

**Como ler o resultado** (Cloudflare Web Analytics, dimensão de páginas):

1. Anote as visualizações de `/ir/whatsapp/cta-diagnostico-a/` e de
   `/ir/whatsapp/cta-diagnostico-b/` no período (são os cliques de cada
   variante que chegaram à página intermediária).
2. Anote as visualizações de `/diagnostico-reforma-2027/` no mesmo período.
   A taxa aproximada de cada variante é
   `cliques da variante ÷ (visualizações da página ÷ 2)`.
3. Compare as duas taxas só com volume: abaixo de algumas dezenas de cliques
   somados, a diferença é ruído. Quem bloqueia o beacon não é contado, e a
   divisão real das variantes não é exatamente metade.
4. Decidida a vencedora, fixe o rótulo dela no componente e encerre o teste
   (remover o sorteio), registrando período e números neste documento.

Os demais contextos contados seguem o mesmo padrão: cada CTA do site passa
por `/ir/whatsapp/<contexto>/` e a contagem é a visualização agregada dessa
página. Clique contado não é conversa iniciada: a conversa só existe quando
a pessoa envia a mensagem.

## Funil do recomendador de planos — medição agregada

A partir do ajuste de conversão, a home encaminha o botão **Encontrar meu plano**
pela página intermediária `/ir/quiz-plano-iniciar/`. A visualização dessa rota
no Cloudflare Web Analytics conta uma **entrada no quiz**: um clique chegou à
página de passagem e seguiu para o questionário.

Depois de responder às três perguntas e ver uma recomendação, o botão de
WhatsApp usa um contexto exclusivo por resultado:

- `/ir/whatsapp/quiz-plano-essencial/`
- `/ir/whatsapp/quiz-plano-completo/`
- `/ir/whatsapp/quiz-plano-correcao/`

Essas visualizações contam **cliques no WhatsApp a partir de uma recomendação**,
separados dos cliques nos cards de preço. A mensagem também informa qual plano
foi recomendado, dando contexto à conversa.

**Leitura no Cloudflare Web Analytics → páginas mais acessadas:**

1. `/ir/quiz-plano-iniciar/` = entradas no questionário pelo atalho da home.
2. Os três caminhos `/ir/whatsapp/quiz-plano-.../` = cliques no WhatsApp depois
   de ver a recomendação, por plano indicado.
3. A soma dos três contextos de WhatsApp dividida pelas entradas no quiz é
   uma **taxa agregada aproximada de clique para contato**. Não é uma taxa de
   conclusão individual do quiz nem uma taxa de conversas iniciadas.

**Limite importante:** o Cloudflare Web Analytics gratuito não oferece
eventos personalizados. Portanto, não registra a conclusão do questionário
quando a pessoa vê o resultado e sai sem clicar no WhatsApp. Também não permite
vincular a entrada e o clique à mesma pessoa. Não chamar entradas de conclusões,
nem cliques de conversas; bloqueadores de beacon podem gerar subcontagem.
O questionário continua processado localmente, sem enviar as respostas ao
servidor e sem guardar dados no navegador.

## Funil de clique no WhatsApp no resumo diário

A contagem de clique já existe desde 22/12/2026 (página intermediária
`/ir/whatsapp/<contexto>/`, ver `docs/medicao-whatsapp-e-checklist.md`): a
visualização agregada dessa página no Cloudflare Web Analytics é o clique,
por contexto de origem (`plano-essencial`, `plano-completo`,
`plano-correcao`, `ferramenta-<slug>`, `radar`, `geral` etc.), sem cookie e
sem identificar o visitante. Não há Worker novo nem custo: o Worker
`wlf-assistente-fiscal` não participa dessa contagem.

Desde 24/12/2026 o resumo diário de visitas (rotina das ~09:56, registro em
`visitas-site-registro.md` fora do repositório) traz, além de visitas e
páginas: **cliques no WhatsApp de ontem, total e por contexto**, lidos da
dimensão de páginas do Web Analytics filtrando os caminhos
`/ir/whatsapp/...`. Zero é reportado como zero. Linha de base conferida em
24/12/2026: **0 cliques registrados entre 22 e 24/12** em todos os
contextos — ou ninguém clicou ainda, ou o beacon se perdeu no
redirecionamento de 0,7 s; o resumo diário é o instrumento para distinguir
isso ao longo dos dias. Clique contado não é conversa iniciada, e quem
bloqueia o beacon não é contado (subcontagem conhecida).

## Segurança no HTML (GitHub Pages + Cloudflare)

O GitHub Pages não permite definir cabeçalhos HTTP próprios. O que dá para
declarar no HTML foi declarado no `BaseLayout` (vale para todas as páginas):

- `Referrer-Policy: strict-origin-when-cross-origin` (via meta `referrer`);
- Content-Security-Policy via meta, compatível com o que o site já usa:
  scripts/estilos inline do Astro, beacon do Cloudflare Web Analytics,
  imagens externas do Radar, conexões `https:` (Worker do Assistente Fiscal
  e beacon), iframe `youtube-nocookie` do vídeo semanal, `object-src 'none'`
  e `base-uri 'self'`.

O que **não** funciona via meta e depende do painel da Cloudflare (regra de
transformação de cabeçalhos de resposta, plano gratuito): `frame-ancestors` /
`X-Frame-Options`, `Strict-Transport-Security` (HSTS) e
`X-Content-Type-Options`. É um passo manual de Walison no painel, uma única
vez; sem ele, o site segue como está, apenas sem essas três proteções extras.

## Acessibilidade e velocidade no CI

- Acessibilidade: já entrou no CI pelo PR #205
  (`scripts/check-acessibilidade.mjs`, encadeado no `check:seo`).
- Velocidade/peso: `scripts/check-velocidade.mjs` entrou na mesma cadeia do
  `check:seo`, então roda na verificação de PR e na publicação sem editar
  workflow. É orçamento de peso pós-build (HTML ≤ 750 KB, JS ≤ 500 KB,
  CSS ≤ 300 KB por arquivo), com os arquivos mais pesados no log para
  acompanhar a tendência. Não mede Core Web Vitals de campo.

## Google Search Console: acompanhar e virar pauta (sem rotina nova)

A propriedade foi verificada em 22/12/2026; os dados de desempenho levam
alguns dias para aparecer e amadurecer. Quando houver dado, a leitura cabe no
ritmo que já existe (guia semanal e resumo de visitas), sem rotina nova:

1. **Onde olhar:** Search Console → Desempenho → Consultas. Comece por
   períodos de 28 dias; nos primeiros dias, os números são pequenos e
   instáveis — não decidir nada com eles.
2. **O que procurar:** consultas com muitas impressões e poucos cliques
   (título/descrição podem melhorar), consultas com posição média entre 5 e
   20 (perto da primeira página: reforçar a página que já aparece) e
   consultas reais que o site ainda não responde bem (pauta nova).
3. **Transformar busca em pauta de guia:** cada consulta relevante vira um
   tema candidato do guia semanal, nesta ordem: (a) a dúvida é fiscal e do
   público da WLF (Lucro Real/Presumido, Reforma, ERP, cadastro)? (b) já
   existe página/guia respondendo? Se sim, melhorar aquela página (título,
   abertura, FAQ) antes de criar outra. Se não, o tema entra na fila do guia
   semanal, com fontes oficiais conferidas e aprovação de Walison, como já
   é o fluxo.
4. **Registrar:** anotar consulta, impressões, cliques e posição no momento
   da decisão, e reler depois de 28 dias para saber se a mudança ajudou.
   Busca real manda na pauta; volume sem clique não é sucesso, conversa
   qualificada é.
5. **Limites honestos:** o Search Console mostra só buscas do Google, com
   atraso e amostragem; consulta sem dado não significa consulta inexistente.
   Nenhuma decisão de preço, promessa ou conteúdo fiscal nasce só do número:
   a verificação em fonte oficial continua obrigatória.
