# ADR 0006 — Leitura limitada e somente leitura de snapshots WLF-AUDIT no D1 local

- **Status:** Aceito (efetivo a partir do merge do PR #320). A aceitação não produz efeito antes da incorporação à `main`.
- **Data:** 2026-12-25
- **Escopo:** adaptador de leitura para testes e diagnóstico de snapshots no runtime D1 local; não habilita integração remota.

## Contexto

O ADR 0005 separou o verificador puro do acesso ao armazenamento. Para validar o contrato completo — incluindo a cabeça persistida — no runtime D1 real, é necessário um adaptador que carregue eventos e cabeça de forma coordenada, sem incluir escrita, endpoints ou provisionamento.

## Alternativas

### A. Permanecer apenas com fixtures em memória
- **Vantagens:** menor superfície de código e testes rápidos.
- **Desvantagens:** não exercita o mapeamento do esquema SQL real nem confirma o comportamento do binding D1.

### B. Conectar o Worker administrativo ao D1 remoto
- **Vantagens:** permitiria observação de dados persistidos em ambiente remoto.
- **Desvantagens:** exigiria provisionamento, binding, autenticação, autorização, retenção, privacidade, avaliação de custo e superfície operacional adicional. É prematuro e permanece fora do escopo.

### C. Adaptador limitado, somente leitura, exercitado no D1 local — escolhida
- **Vantagens:** valida o contrato contra o esquema e runtime reais sem acesso remoto, endpoints ou efeitos colaterais.
- **Desvantagens:** não fornece monitoramento de produção e requer indisponibilidade explícita quando a cadeia excede o limite ou a leitura está incompleta.

## Decisão

1. Implementar `readD1AuditSnapshot(db, options)` com três consultas fixas `SELECT`: cabeça, eventos ordenados por `rowid ASC` e contagem.
2. Executar as três consultas numa única chamada `D1.batch([...])`, para que o D1 as execute em uma transação SQLite e preserve o alinhamento da leitura.
3. Definir limite padrão de 5.000 registros, com máximo absoluto de 10.000; buscar no máximo um registro a mais para detectar truncamento.
4. Não devolver uma cadeia parcial como verificável. Truncamento, divergência de contagem, cabeça ausente ou erro de leitura resultam em estado não válido/indisponível.
5. Separar a leitura SQL do verificador puro `inspectAuditSnapshot`; o adaptador de alto nível `inspectD1AuditSnapshot` apenas compõe ambos e não expõe detalhes internos do banco.
6. Exercitar o adaptador no smoke de runtime D1 local, comparando o estado antes/depois da inspeção para comprovar ausência de mutação.
7. Não adicionar endpoint ao Worker administrativo, binding remoto, D1 remoto, agente, executor, segredo, integração externa ou dependência.

## Consequências

### Positivas
- O mapeamento de colunas do esquema SQL para WLF-AUDIT passa a ser testado contra D1 local real.
- A cabeça, a contagem e os eventos são lidos em um único batch transacional.
- Limites e falhas são tratados fail-closed.
- Não há custo de infraestrutura ou serviço externo nesta decisão.

### Negativas e limitações
- O leitor não é exposto pela aplicação e não mede a integridade de produção.
- O limite impede verificação de cadeias acima de 10.000 eventos numa única leitura; nesses casos o resultado é indisponível, não parcialmente válido.
- A leitura coordena os statements no batch, mas não cria uma âncora externa nem protege contra reescrita privilegiada do banco.
- O smoke local é evidência de compatibilidade do adaptador, não evidência de que um D1 remoto exista ou esteja íntegro.

## Segurança e privacidade

- O adaptador aceita apenas o binding D1 e um limite inteiro dentro do intervalo definido.
- SQL é estático e todos os parâmetros são vinculados; não existe SQL dinâmico derivado de entrada.
- As únicas operações são `SELECT`; não há `run`, `INSERT`, `UPDATE`, `DELETE`, endpoint ou transmissão.
- Nenhum payload, documento fiscal, CPF/CNPJ, XML, SPED, token, segredo ou texto livre é lido.
- Falhas do armazenamento são expostas apenas como códigos determinísticos, sem mensagens internas.

## Validação e reversão

- Testes unitários cobrem mapeamento, leitura em batch, cadeia íntegra, cadeia adulterada, ausência de cabeça, truncamento, limites e falhas sanitizadas.
- Smoke de runtime D1 local verifica a cadeia íntegra, truncamento fail-closed e igualdade do estado persistido antes/depois da inspeção.
- Executar `npm run test`, `npm run verify` e `npm run wlf-ai-os:d1:runtime:smoke`.
- Reversão: reverter os commits desta PR; não há infraestrutura remota para remover.

## Referências
- [ADR 0005 — Diagnóstico puro da auditoria](0005-integridade-auditoria-read-only.md)
- [Fila e adaptadores D1](../wlf-ai-os-queue.md)
- [Documentação oficial de D1 — batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)
