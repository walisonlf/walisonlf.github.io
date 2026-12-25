# ADR 0005 — Diagnóstico de integridade da auditoria sem efeitos colaterais

- **Status:** Aceito (efetivo a partir do merge do PR #319). A aceitação não produz efeito antes da incorporação à `main`.
- **Data:** 2026-12-25
- **Escopo:** verificação determinística de snapshots WLF-AUDIT já carregados por um chamador confiável.

## Contexto

O WLF AI OS já cria eventos encadeados por SHA-256 e mantém uma cabeça persistida com hash e versão. A função `verifyAuditChain` valida os registros em memória, mas não compara o resultado com a cabeça persistida. É necessário identificar também divergência entre o último evento, o hash da cabeça e sua versão.

## Alternativas

### A. Manter somente a validação da cadeia em memória
- **Vantagens:** nenhuma lógica adicional.
- **Desvantagens:** não detecta uma cabeça persistida desatualizada ou divergente quando os registros e a cabeça são fornecidos juntos.

### B. Conectar agora o Worker administrativo ao D1 remoto
- **Vantagens:** permitiria diagnóstico do estado persistido em um ambiente remoto.
- **Desvantagens:** exigiria provisionamento, binding, credenciais, política Access, superfície de leitura adicional, retenção e avaliação de custo. O D1 remoto ainda não está provisionado; esta ampliação é prematura.

### C. Diagnóstico puro de snapshot, sem acesso ao armazenamento — escolhida
- **Vantagens:** compara registros e cabeça, localiza a primeira falha indexada e funciona em testes isolados sem dependências ou infraestrutura.
- **Desvantagens:** só verifica o snapshot recebido; não consulta D1, não monitora continuamente e não prova a integridade do banco remoto.

## Decisão

1. Adicionar `inspectAuditSnapshot(records, head)`, função pura que reutiliza `verifyAuditChain`.
2. Validar a versão da cabeça como contagem de eventos e o hash da cabeça como hash do último evento; para cadeia vazia, exigir versão zero e hash nulo.
3. Retornar estado `valid`, `invalid` ou `unavailable`, erros determinísticos, índice da primeira falha de registro e comparação da cabeça.
4. Não ler nem gravar D1, não criar endpoint, não armazenar snapshots e não expor dados de clientes.
5. Manter a integração de leitura com D1 fora desta decisão, condicionada a ambiente isolado, revisão de segurança/custo e aprovação específica.

## Consequências

### Positivas
- A divergência entre eventos e cabeça persistida passa a ser detectável quando ambos estão disponíveis.
- A primeira posição inválida é informada sem alterar a cadeia.
- A implementação não adiciona pacotes, serviços ou custos.

### Negativas e limitações
- O resultado não é diagnóstico ao vivo: depende de snapshot carregado por chamador confiável.
- A função não autentica o chamador e não deve ser exposta diretamente como endpoint público.
- SHA-256 encadeado comprova consistência interna do snapshot, não resistência absoluta contra administrador privilegiado capaz de reescrever registros e cabeça.
- Não há histórico, alerta, correção automática ou reparo da cadeia.

## Segurança e privacidade

- A entrada aceita apenas os registros tipados já definidos em WLF-AUDIT e o par hash/versão da cabeça.
- Nenhum texto livre, payload, documento fiscal, CPF/CNPJ, XML, SPED, token ou segredo é produzido.
- A função não realiza I/O, não altera argumentos e não inicia execução.

## Validação e reversão

- Testes cobrem cadeia vazia, cadeia íntegra, divergência de hash, divergência de versão, índice da primeira falha, cabeça indisponível/inválida e ausência de mutação.
- Executar `npm run test`, `npm run verify` e os smokes WLF AI OS da CI.
- Reversão: reverter os commits desta PR; não há infraestrutura para remover.

## Referências
- [Arquitetura WLF-NX](../wlf-ai-os-neuralese.md)
- [Fila, D1 e auditoria](../wlf-ai-os-queue.md)
- [ADR 0001 — Persistência WLF AI OS](0001-persistencia-wlf-ai-os.md)
