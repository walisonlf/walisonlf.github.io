# Avaliação de novas ferramentas — dezembro/2026

Esta avaliação registra a decisão sobre as ferramentas candidatas identificadas na
auditoria: **NCM/cClassTrib**, **comparador de cenários**, **formação de preços**,
**riscos fiscais** e **relatório 2027**. Nenhuma ferramenta nova foi publicada neste
ciclo. O critério é evitar regra fiscal controversa, classificação automática sem base
oficial versionada e promessa de resultado antes de aprovação e validação técnica.

| Ferramenta candidata | Situação | Cobertura atual | Decisão e justificativa |
|---|---|---|---|
| NCM x cClassTrib | Não implementada como consulta/classificador | Checklist de ERP e cadastro (NCM, CEST, CFOP, CST, cClassTrib), guia de cadastro fiscal e glossário | Depende de tabelas oficiais vigentes (NCM/TIPI e cClassTrib), descrição detalhada do produto e regulamentação em evolução. Um classificador automático pode induzir a erro de classificação. Implementar somente com fonte oficial versionada, escopo aprovado e aviso de que não substitui análise técnica. |
| Comparador de cenários | Parcialmente coberta | Simulador CBS/IBS x margem (atual x hipotético e preço para manter lucro) e Calculadora de Split Payment (otimista, base, pessimista e sensibilidade) | Um comparador genérico lado a lado de múltiplos cenários salvos exigiria definir premissas, limites e escopo de cada tributo. Pendente de aprovação de escopo; as comparações essenciais já existem nas duas ferramentas. |
| Formação de preços | Parcialmente coberta | Página `/precificacao-2027`, simulador de margem e conteúdo sobre formação de preço | Uma calculadora completa de formação de preço (custos, tributos, créditos, markup) envolve base de cálculo e créditos com regras em transição. Sem premissas aprovadas, poderia gerar preço enganoso. Pendente de aprovação de escopo e premissas. |
| Riscos fiscais | Parcialmente coberta | Diagnóstico guiado (mapa de exposição em sete dimensões e prioridades), Método WLF (mapa de riscos), Checklist de Saúde Fiscal e Radar de Complexidade Operacional | Uma matriz de riscos isolada (probabilidade x impacto) se sobrepõe ao diagnóstico guiado. Pode ser evoluída depois, com critérios de risco validados, sem duplicar ferramenta nem criar escala sem base. Pendente de aprovação. |
| Relatório 2027 | Parcialmente coberta | Checklist Reforma 2027, relatório executivo do diagnóstico guiado e bloco de metodologia/limitações/fontes na impressão das ferramentas | Um relatório consolidado multi-ferramenta exigiria compartilhar dados entre ferramentas no navegador e definir escopo. A exportação atual é a impressão do navegador ("Salvar como PDF"), sem backend. Pendente de aprovação de escopo. |

## Critérios para aprovação futura

1. Premissas explícitas e limitações visíveis na página e na impressão.
2. Fonte oficial versionada e datada para toda regra ou tabela citada.
3. Nada de backend, cadastro ou envio de dados: processamento no navegador.
4. Nenhuma conclusão automática de classificação fiscal, crédito ou economia
   tributária; resultado sempre educativo e sujeito a conferência.
5. Testes unitários das fórmulas, validação de limites/NaN, teste de impressão e
   revisão técnica registrada na data real.
6. Aprovação prévia do responsável quando houver regra fiscal controversa, mudança
   de preço, de escopo ou de promessa comercial.
