# Publicação e rollback — Assistente Fiscal em modo protegido

- **Atualizado em:** 18/12/2026
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Estado:** publicação concluída e smoke test pós-deploy aprovado.
- **PR de publicação:** [#57](https://github.com/walisonlf/walisonlf.github.io/pull/57)
- **Merge commit:** `445120dfa745094bab1b03602acadf387348b816`

## 1. Evidência da publicação

| Componente | Execução | Resultado |
|---|---|---|
| Site GitHub Pages | [Workflow #117](https://github.com/walisonlf/walisonlf.github.io/actions/runs/50353591179) | `success` — verificação/construção e publicação concluídas |
| Worker Cloudflare | [Workflow #36](https://github.com/walisonlf/walisonlf.github.io/actions/runs/50353591153) | `success` — testes, integridade das tabelas, deploy e smoke test concluídos |

O smoke test pós-publicação consultou a página pública `/ferramentas/assistente-fiscal` e o endpoint do Worker. Evidências registradas no job:

- Consulta local e leitura local de XML disponíveis sem consentimento de envio.
- Worker rejeita requisições POST enquanto a IA pública está desabilitada, sem chamar o provedor.
- Resultado do teste: **consulta local operacional; XML local sem envio; IA externa bloqueada**.

O build também executou checagem de tipos, testes automatizados, integridade das tabelas, construção do site, verificação de links internos e SEO técnico. No job do Worker, foram aprovados **278 testes**, integridade de **10.516 NCMs** e **191 registros** de classificação IBS/CBS.

## 2. Estado funcional publicado

- **Site:** publicado em `https://wlfsolucoesfiscais.online`.
- **Assistente Fiscal:** disponível em modo protegido, com consulta determinística à base versionada, atividades guiadas, conferência local de XML/CSV/SPED conforme os limites documentados, validação de códigos e relatório imprimível.
- **Worker:** implantado em `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`.
- **IA generativa e pesquisa externa ao vivo para visitantes:** desativadas por decisão de segurança. O Worker mantém `AI_PUBLIC_ENABLED = "false"`; o site é compilado com `PUBLIC_IA_ENABLED=false` e sem endpoint público embutido.
- **Dados enviados:** no modo atual, perguntas e arquivos do Assistente permanecem no navegador; XML, CSV e SPED não são transmitidos.

## 3. O que a publicação não comprova

A aprovação dos workflows comprova o build, os testes automatizados, o deploy e o smoke test descrito acima. Ela não equivale a uma auditoria manual completa de todas as jornadas reais de um visitante, a medições de Core Web Vitals de campo, nem a uma revisão jurídica de conformidade LGPD. Esses itens permanecem como melhoria contínua e devem ser registrados com evidências próprias.

## 4. Condições para reativar a IA pública

Não alterar `AI_PUBLIC_ENABLED` para `true` nem embutir um endpoint no site até que os 20 controles do documento [Plano de reativação da IA](plano-reativacao-ia.md) tenham evidências de conclusão e aprovação formal. Entre as dependências estão proteção antiabuso, rate limit durável/global, quotas, orçamento de tokens/custos, retenção e tratamento de dados, consentimento granular, testes monitorados e rollback. Não habilitar serviços pagos nem presumir que exista credencial válida no Worker.

## 5. Rollback

1. Identificar o problema e preservar os logs da execução correspondente.
2. Preparar um Pull Request de reversão do commit de merge ou dos arquivos específicos afetados; não fazer force-push na `main`.
3. Rodar novamente a suíte `npm run verify` e os testes de privacidade.
4. Após revisão e merge da reversão, aguardar os workflows de Pages e Worker e confirmar os respectivos resultados.
5. Manter o kill switch da IA em `false`. Em incidente envolvendo o Worker, a prioridade é preservar o bloqueio seguro e a disponibilidade do site estático.

## 6. Próximas verificações de qualidade

- Regressão funcional e visual das rotas mais visitadas em desktop e mobile.
- Teste de navegação por teclado e leitor de tela, além dos testes automatizados existentes.
- Monitoramento de disponibilidade e de Core Web Vitals de campo, quando houver dados suficientes.
- Revisão de fontes fiscais, datas de atualização e avisos de limitação.
- Evolução do Assistente para pesquisa externa fundamentada somente após a aprovação dos controles de segurança e privacidade.
