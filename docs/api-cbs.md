# API de Apuração Assistida da CBS — arquitetura, contratos e bloqueio

**Status atual:** `BLOQUEADO POR CREDENCIAL` — nenhuma chamada real ou simulada é
apresentada como consulta oficial. A integração está preparada apenas no nível de
contratos internos, validação local e testes unitários, sem rede.

## 1. Referência investigada

- Documentação oficial indicada na missão: <https://docs.receitafederal.gov.br/apuracao-cbs/>
- A API de Apuração da CBS exige **autenticação e autorização próprias** (credenciamento
  do contribuinte/representante). Não existe integração anônima.
- O contrato oficial (endpoints, payload, autenticação, códigos de retorno e limites)
  **não foi incorporado** ao repositório porque depende do credenciamento e da validação
  em ambiente de homologação. Nenhum campo oficial foi presumido.

## 2. O que existe no repositório

| Arquivo | Conteúdo |
|---|---|
| `src/lib/cbs/contratos.ts` | Módulo puro: tipos, leitura sanitizada de configuração, kill switch, validação de competência, solicitação de rascunho e cliente fail-closed. |
| `tests/cbs-contratos.test.ts` | 4 testes unitários sem rede: token nunca exposto, HTTPS obrigatório, bloqueio por credencial, ausência de transporte e validação de competência. |

### Garantias do módulo

- **Sem rede:** o módulo não usa `fetch`, não importa SDKs e não lê `process.env` por conta
  própria; a configuração é recebida por parâmetro.
- **Fail-closed:** `criarClienteCbsPreparacao().consultarApuracao(...)` nunca chama o
  transporte opcional recebido, mesmo quando todas as variáveis estão presentes.
- **Token protegido:** `lerConfiguracaoCbs` expõe apenas `tokenPresente: boolean`; o valor
  do token não é copiado para o objeto de configuração, estado ou resultado.
- **Sem simulação oficial:** os únicos retornos possíveis são `BLOQUEADO POR CREDENCIAL`,
  `VALIDACAO` (competência inválida) ou `CONTRATO_INTERNO_VALIDADO` (rascunho local, com
  `chamadaRealizada: false` e aviso explícito de que o contrato oficial não foi validado).
- **Contrato interno identificado:** `CONTRATO_INTERNO_CBS = "wlf-cbs-preparacao-v0
  (rascunho interno, não oficial)"`; não é apresentado como contrato da Receita Federal.

## 3. Variáveis de ambiente previstas (não configuradas)

| Variável | Papel | Estado |
|---|---|---|
| `CBS_API_ENABLED` | Kill switch explícito da integração (precisa ser `true`). | Ausente |
| `CBS_API_URL` | URL base HTTPS fornecida no credenciamento. | Ausente |
| `CBS_API_TOKEN` | Credencial de autenticação fornecida no credenciamento. | Ausente |
| `CBS_API_AMBIENTE` | `homologacao` ou `producao`. | Ausente |

Nenhuma variável foi criada em Cloudflare, GitHub ou arquivos locais de ambiente nesta
missão. Quando a integração for aprovada, o token deverá ficar **somente no servidor**
(Cloudflare Worker secret), nunca no HTML, no bundle do navegador ou no repositório.

## 4. Requisitos para liberar a integração no futuro

1. Credenciamento formal e obtenção de credenciais de homologação e produção.
2. Revisão da documentação oficial vigente e definição do contrato técnico real
   (endpoints, autenticação, payload de débitos, créditos, pagamentos, recolhimentos e
   apuração).
3. Implementação do transporte em módulo isolado no Worker, com timeout, limite de
   tentativas e tratamento de erros sem vazar credencial.
4. **Isolamento por empresa e estabelecimento contribuinte:** cada consulta deve ser
   vinculada ao CNPJ/estabelecimento autorizado e nunca misturar dados entre sessões ou
   tenants.
5. Testes com credenciais reais em homologação, controlados e sem dados de terceiros.
6. Logs de auditoria sem PII desnecessária, retenção definida, rate limit e plano de
   rollback.
7. Aprovação separada antes de ativar em produção.

## 5. Bloqueios declarados

- **BLOQUEADO POR CREDENCIAL:** ausência de `CBS_API_TOKEN`, `CBS_API_URL`,
  `CBS_API_AMBIENTE` e autorização formal de acesso.
- **NÃO IMPLEMENTADO:** transporte HTTP, autenticação real, mapeamento do contrato oficial,
  integração no Worker e interface de consulta.
- Nenhuma chamada à API foi feita; nenhum resultado de apuração foi simulado como oficial.
