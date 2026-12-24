# Medição do funil — Mapa de Preparação Fiscal

A medição utiliza somente o Cloudflare Web Analytics já instalado no site. Não há ferramenta adicional, plano pago, banco de dados, cookie próprio, identificador de visitante ou envio das respostas do formulário para um servidor da WLF.

## Etapas no painel do Cloudflare

Consulte Web Analytics do domínio wlfsolucoesfiscais.online, na dimensão de páginas/URLs:

| Indicador | URL contabilizada | Interpretação |
|---|---|---|
| Visitas à ferramenta | /radar-tributario/mapa-de-preparacao/ | Visualizações da página de entrada |
| Inícios | /radar-tributario/mapa-de-preparacao/iniciado/ | Navegações registradas quando a pessoa toca em “Começar meu mapa” ou seleciona uma resposta |
| Conclusões | /radar-tributario/mapa-de-preparacao/concluido/ | Navegações registradas quando o roteiro é efetivamente gerado |
| Cliques para WhatsApp | /ir/whatsapp/mapa-preparacao/ | Aberturas da página intermediária exclusiva do CTA do mapa |

As rotas iniciado e concluido também existem como páginas estáticas de fallback, mas estão marcadas como noindex e excluídas do sitemap. Isso permite atualizar ou recarregar o endereço sem gerar erro 404.

## Como interpretar

- Taxa aproximada de início: visualizações de iniciado divididas pelas visualizações da página principal.
- Taxa aproximada de conclusão: visualizações de concluido divididas pelas visualizações de iniciado.
- Taxa aproximada de clique no WhatsApp: visualizações de /ir/whatsapp/mapa-preparacao/ divididas pelas visualizações de concluido.

Essas razões são indicadores agregados de páginas, não conversões individuais deduplicadas. O Cloudflare Web Analytics não oferece eventos personalizados e não correlaciona um visitante entre todas as etapas. Repetições, retorno pelo histórico, bloqueadores e restrições de navegador podem alterar as contagens.

**O que o número não significa:** a visualização da página intermediária não confirma que a pessoa enviou a mensagem ou iniciou uma conversa no WhatsApp. Ela mede somente a abertura do redirecionamento.

## Privacidade

O roteiro continua sendo calculado localmente. O endereço muda por History API (pushState) apenas para registrar as etapas como navegações SPA; nenhum regime, atividade, resposta, CNPJ, faturamento ou texto do resultado entra na URL. As informações só são incluídas na mensagem do WhatsApp depois do clique voluntário do visitante, e o texto continua editável antes do envio.
