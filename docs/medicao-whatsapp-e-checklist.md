# Medição de clique no WhatsApp e checklist gratuito (22/12/2026)

Itens 4 e 5 do pacote de melhorias do site, custo zero, sem identificar o
visitante e sem cookie invasivo.

## Item 4 — Quantos cliques chegam ao WhatsApp

O Cloudflare Web Analytics **não** oferece evento customizado nem registra
parâmetros de campanha (UTM/query string): ele conta apenas visualizações de
página, de forma agregada e sem cookies. A alternativa honesta adotada é a
página intermediária:

- Todo botão de WhatsApp do site aponta para `/ir/whatsapp/<contexto>/`
  (ex.: `/ir/whatsapp/geral/`, `/ir/whatsapp/plano-completo/`,
  `/ir/whatsapp/ferramenta-checklist-reforma-2027/`,
  `/ir/whatsapp/checklist-gratuito/`).
- A visualização dessa página é contada pelo Web Analytics e o visitante é
  redirecionado em seguida (cerca de 0,7 s, com botão manual e reserva sem
  JavaScript) para o `wa.me` com a mesma mensagem contextual e o mesmo número
  de sempre.
- Mensagens dinâmicas de ferramentas viajam no fragmento da URL (`#t=...`),
  que nunca é enviado ao servidor do site e é removido do endereço antes da
  medição; essas chegam como `/ir/whatsapp/personalizado/`.

### Como ler o número

Cloudflare → Web Analytics → site `wlfsolucoesfiscais.online` → páginas mais
acessadas → filtrar/ordenar pelos caminhos que começam com `/ir/whatsapp/`.
A soma deles é o total de cliques que saíram do site para o WhatsApp no
período; cada caminho mostra a seção de origem.

### Limites (para não superinterpretar)

- É clique que chegou à página intermediária, **não** conversa iniciada: a
  conversa só existe quando a pessoa envia a mensagem no WhatsApp.
- Quem usa bloqueador que barra o beacon da Cloudflare não é contado
  (subcontagem).
- Dados com mais de 7 dias são agregados/amostrados pela Cloudflare e o
  histórico exibido é de cerca de 6 meses.
- As páginas `/ir/...` são `noindex` e ficam fora do sitemap.

## Item 5 — Checklist gratuito da Reforma com captura de e-mail

Página: `/checklist-reforma-gratuito/` (menu Ferramentas e rodapé).

- O checklist é entregue **aberto na página**, para ler, marcar e imprimir,
  sem cadastro. Ninguém fica refém de formulário para ver o material.
- Quem quer receber pelo e-mail informa nome e e-mail, marca o consentimento
  (não pré-marcado, com finalidade declarada: enviar o checklist e,
  ocasionalmente, avisos fiscais da WLF; sem spam; descadastro respondendo
  SAIR ou pedindo remoção) e confirma pelo WhatsApp: a mensagem chega pronta,
  com os dados, e a própria pessoa envia. Nenhum dado passa por servidor da
  WLF nem por serviço de terceiros.
- Operação: ao receber a mensagem, salvar nome/e-mail na lista de contatos e
  enviar o checklist. Pedido de SAIR/remoção deve ser atendido e o contato
  excluído da lista.

### Se um dia quiser lista de e-mail de verdade (opcional, não feito)

Exigiria conta em provedor gratuito de e-mail marketing criada pelo próprio
titular (não criar em nome dele). Passo exato quando decidir: criar a conta
gratuita no provedor escolhido, criar a lista/audiência, gerar o formulário
ou a chave pública de incorporação e passar esse identificador para embutir
na página no lugar do fluxo de WhatsApp, mantendo consentimento e
descadastro do provedor. Até lá, o fluxo atual já captura com consentimento
e custo zero.
