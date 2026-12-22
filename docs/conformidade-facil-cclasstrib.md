# Conformidade Fácil (Receita/SVRS) — CST/cClassTrib IBS/CBS

Status em 22/12/2026: **preparada, aguardando fluxo seguro do certificado. Não está ativa.**

- Endpoint informado: `https://cff.svrs.rs.gov.br/api/v1/consultas/classTrib`
- Autenticação: mútua (mTLS) com certificado digital ICP-Brasil do titular.
- Desenho aprovado: coleta agendada 1x/dia fora do navegador, resultado versionado/cacheado no site com fonte, data da coleta e status. O certificado nunca vai para o navegador nem para este repositório público.
- Exibição: CST/cClassTrib coletado não confirma enquadramento da operação sem análise humana da legislação e dos anexos.
- Bloqueio atual: falta o arquivo do certificado e sua senha por fluxo seguro aprovado pelo titular. Senha nunca por chat/texto. Sem isso, a ferramenta segue usando a tabela oficial versionada do Portal DF-e SVRS já publicada no site, com vigência exibida.
