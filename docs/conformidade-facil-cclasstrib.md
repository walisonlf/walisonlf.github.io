# Conformidade Fácil (Receita/SVRS) — CST/cClassTrib IBS/CBS

Status em 22/12/2026: **plano B ativo; integração com certificado não ativa.**

- Endpoint informado: `https://cff.svrs.rs.gov.br/api/v1/consultas/classTrib`
- Autenticação: mútua (mTLS) com certificado digital ICP-Brasil.
- Certificado do titular: **BirdID em nuvem**. Certificado em nuvem assina com autorização do titular no provedor; ele não entrega arquivo de chave privada para um coletor agendado usar sozinho em mTLS sem expor senha/credencial. Por isso a coleta automática diária com esse certificado **não é viável sem fluxo seguro aprovado** — e senha nunca é pedida por chat/texto.
- **Plano B ativo:** tabela oficial CST/cClassTrib do Portal DF-e SVRS versionada no site, com vigência, ato e fonte exibidos na ferramenta de busca NCM/cClassTrib. Coleta/atualização controlada por script do repositório, com validação antes de publicar, reforçada pela extração auditável/versionada das tabelas do repositório oficial ReceitaFederal/calculadora-rtc-regime-regular (MIT, Portaria Cotec 342/2026) — ver docs/calculadora-rtc-oficial.md.
- Se um dia houver certificado A1 de arquivo guardado em cofre de segredos aprovado pelo titular, o desenho é: coleta agendada 1x/dia fora do navegador, resultado versionado/cacheado com fonte, data e status. Certificado nunca no navegador nem neste repositório público.
- CST/cClassTrib exibido não confirma enquadramento da operação sem análise humana da legislação e dos anexos.
