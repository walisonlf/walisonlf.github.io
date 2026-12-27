# ADR 0040 — Contrato universal de provedores de modelos

- **Status:** Implementado como contrato puro; sem provedor operacional.
- **Data:** 2026-12-27

## Contexto

O WLF AI OS precisa poder avaliar diferentes fornecedores de modelos sem acoplar o protocolo Neuralese, a fila, a persistência ou os agentes a um SDK específico. O repositório já contém contratos de capacidades e de evidência externa assinada; este ADR trata exclusivamente de inferência de modelos e não substitui nem amplia esses contratos.

## Decisão

Definir `WLF-MODEL/1.0` como uma fronteira provider-neutral e determinística, implementada em `wlf-ai-os/model-provider-contract.mjs`.

O contrato estabelece:

- Requisição com protocolo, identificador opaco, mensagens nos papéis `system`, `user` e `assistant`, e parâmetros portáveis de saída.
- Limites explícitos de mensagens, caracteres, tokens, temperatura e formato de resposta.
- Adaptador mínimo com `providerId`, `modelId` e método assíncrono `complete(request, { signal })`.
- Resposta normalizada com conteúdo, motivo de término e uso opcional de tokens; payloads brutos, cabeçalhos e metadados proprietários não atravessam a fronteira.
- Erros reduzidos a códigos seguros, sem propagar mensagens potencialmente portadoras de segredos.
- Cancelamento por `AbortSignal` fornecido pelo host. Timeout, autorização, quotas, orçamento e política de retentativa permanecem responsabilidades do host.

## Isolamento e segurança

- O módulo de contrato é puro: não importa SDK, não chama rede, não lê ambiente, não acessa arquivos, não persiste dados e não possui provedor padrão.
- Nenhuma integração com Worker, Assistente Fiscal, Radar, fila, D1, MCP ou ciclos de agentes é introduzida.
- Nenhuma chave, segredo, credencial, URL de endpoint ou configuração de fornecedor é criada ou consultada.
- O único adaptador desta entrega é uma fixture determinística definida dentro do arquivo de teste. Ela não é exportada, empacotada no runtime nem usada em páginas ou Workers.
- Os testes usam apenas mensagens didáticas sintéticas. Nenhum dado fiscal, pessoal, de cliente ou de produção é usado.
- Não há dependência nova, chamada paga, execução externa ou alteração de infraestrutura.

## Não objetivos

Este contrato não implementa cliente Kimi, OpenAI, Anthropic, NVIDIA, Cloudflare Workers AI, Groq ou qualquer outro provedor. Também não define roteamento multi-modelo, fallback, retry, streaming, ferramentas, embeddings, memória, cache ou execução autônoma. Essas capacidades exigem ADR e autorização próprios, após avaliação de custo, privacidade e governança.

## Validação

- Testes comportamentais exercitam o contrato com adaptador simulado exclusivamente em testes.
- Testes negativos verificam rejeição de campos extras, limites inválidos, payload bruto, contagem inconsistente e erro com mensagem sensível.
- Teste estático confirma ausência de cliente HTTP, leitura de ambiente e referências a credenciais no módulo de produção.
- Executar `npm run test` e `npm run verify`; confirmar CI no SHA exato do PR.
- Nenhum deploy ou publicação é necessário ou autorizado por este ADR.

## Reversão

Remover `wlf-ai-os/model-provider-contract.mjs`, `tests/wlf-ai-os-model-provider-contract.test.ts` e este ADR. Não há migração, configuração, secret, dado persistido ou infraestrutura a reverter.
