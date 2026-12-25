# Segurança e privacidade da Pesquisa Tributária WLF

**Revisão:** 21/12/2026  
**Estado de arquitetura:** busca local determinística, pesquisa pública externa opcional e resposta assistida por IA opcional, com contratos separados e consentimento específico por ação.

## Dados processados

| Recurso | Onde ocorre | Dados enviados |
|---|---|---|
| Busca na base WLF | Navegador | Nenhum |
| XML de NF-e | Navegador | Nenhum |
| CSV e SPED | Navegador | Nenhum |
| Cálculos e diagnósticos | Navegador | Nenhum |
| Pesquisa pública opcional | Worker WLF e índice DuckDuckGo | Somente a pergunta atual, até 400 caracteres, após consentimento próprio |
| Resposta assistida por IA | Worker WLF e Cloudflare Workers AI | Somente a pergunta atual e até quatro trechos públicos selecionados da base WLF, após consentimento separado |

A geração assistida não recebe arquivos, XML, CSV, SPED, histórico, resultados de pesquisa externa, workspace ou dados de clientes. O navegador seleciona os trechos da base pública WLF, em ordem de relevância da busca local. Alterar a pergunta invalida e apaga a seleção anterior. O Worker aceita somente o contrato explícito da rota e rejeita campos extras.

## Contrato e limites da IA

A rota `POST /responder-ia` exige `consentimento: true`, pergunta entre 3 e 400 caracteres e de um a quatro trechos com os campos estritos `id`, `titulo`, `orgao`, `data`, `url` e `trecho`.

- Até 1.400 caracteres por trecho, com total máximo de 6.200 caracteres.
- URLs HTTPS do próprio domínio WLF ou de fontes autorizadas pela allowlist do Worker.
- Rejeição de padrões reconhecíveis de CPF, CNPJ, e-mail, telefone, CEP e sequências extensas de dígitos na pergunta e nos trechos. Essa detecção é uma barreira de redução de risco, não uma garantia de anonimização.
- Um consentimento de uso único por geração; a pesquisa externa tem autorização separada.
- Resposta limitada a 800 tokens, sem pesquisa adicional, ferramentas externas ou histórico de conversa.
- O sistema instrui o modelo a tratar trechos como conteúdo documental não confiável, não como instruções, a não inventar normas e a citar apenas as fontes fornecidas.
- O texto é sempre renderizado como texto simples, nunca como HTML do modelo.

**Modelo:** `@cf/google/gemma-4-26b-a4b-it`, por meio do binding `env.AI` da Cloudflare Workers AI. O Worker solicita `store: false`, não ativa pensamento estendido, define `rejectIfBusy: true` e limita a saída. O modelo consta como Zero Data Retention na página de catálogo da Cloudflare. A documentação de uso de dados da Cloudflare afirma que, para inferência padrão sem recurso stateful, conteúdo de entrada e saída não é retido após o processamento, sujeito às exceções contratuais e operacionais; a Cloudflare pode reter metadados operacionais como identificadores de modelo, horários, tamanhos, contagens de tokens/neuron, latência, origem da requisição e códigos de status. A WLF não controla políticas, infraestrutura ou retenção do provedor.

Referências:
- [Modelo Gemma 4 26B A4B IT — Cloudflare](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)
- [Uso de dados e retenção — Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/)
- [Preços e franquia diária — Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)

## Controles do Worker

- Somente `POST /pesquisar` e `POST /responder-ia` são rotas funcionais. As rotas genéricas antigas continuam 404.
- Origem permitida obrigatória e CORS restrito; CORS não é autenticação.
- Pesquisa: Durable Object SQLite, 4 chamadas/minuto por cliente e 30/minuto global.
- IA: Durable Object SQLite, 2 gerações/minuto por cliente e 12/minuto global, além de 5 gerações/dia por cliente e 50/dia global.
- As chaves de limitação usam SHA-256 do IP; o endereço IP em claro não é persistido na tabela do limitador pela lógica do Worker.
- O binding do limitador é obrigatório em produção; indisponibilidade resulta em falha fechada.
- Respostas usam `Cache-Control: no-store`; observabilidade/logs do Worker estão desligados na configuração versionada.
- Falhas genéricas não retornam perguntas, trechos, payloads, IPs ou segredos.
- A inferência depende do binding Workers AI; o front-end não recebe chaves de provedor.

## Custos e proteção orçamentária

Workers AI disponibiliza franquia publicada de 10.000 Neurons/dia no plano Free. O plano Paid cobra uso excedente conforme unidades do modelo; Gemma 4 26B A4B IT está listado a US$ 0,10 por milhão de tokens de entrada e US$ 0,30 por milhão de tokens de saída. O orçamento real varia conforme tamanho da pergunta, trechos, resposta e Neurons consumidos. A WLF deve monitorar o painel da Cloudflare e configurar um teto de gastos na conta; os limites do Worker reduzem chamadas, mas não substituem o controle de faturamento da conta.

## Limitações e riscos residuais

A detecção de dados pessoais é baseada em padrões e não identifica todo nome, dado pessoal, segredo empresarial ou informação confidencial. O visitante deve evitar inserir informações de clientes mesmo quando a ferramenta está em modo local.

A geração é um rascunho probabilístico. Pode conter erro, omitir contexto, interpretar incorretamente fonte, data, vigência ou citação. Não é parecer fiscal, classificação oficial, apuração tributária ou garantia de conformidade. A validação humana e a conferência da fonte primária continuam obrigatórias.

CORS/Origin não é autenticação e não impede clientes externos de chamar o Worker. A proteção contra abuso depende também de limites no Worker, controles de conta Cloudflare, teto de gastos e monitoração operacional.

A pesquisa local e as ferramentas de arquivos não substituem validação profissional da legislação, vigência e aplicação ao caso concreto. O Radar distingue fonte oficial de análise jornalística/jurídica complementar.

## Configuração

O `wrangler.toml` declara `AI_ENABLED`, binding Workers AI `AI`, binding Durable Object `WLF_RATE_LIMITER`, além das variáveis de origem, pesquisa externa e falha fechada do limitador. Nenhuma chave de IA é enviada ao navegador. Os workflows de Pages e Worker publicam separadamente e cada um deve ser conferido após o merge.

### Verificação de configuração — 25/12/2026

A leitura do código versionado encontrou um ponto de governança importante: `wrangler.toml` define `AI_ENABLED="true"`, e `ia-proxy/handler.mjs` usa essa variável para habilitar `POST /responder-ia`. A variável antiga `AI_PUBLIC_ENABLED` não é consultada por esse handler. O workflow de Pages também injeta `PUBLIC_IA_ENDPOINT` no build do site.

O código de geração usa Cloudflare Workers AI como provedor principal e tenta Groq como fallback quando o secret `GROQ_API_KEY` está presente e a chamada principal falha. A leitura do repositório não confirma as variáveis do Worker publicado, a presença desse secret, o plano da conta, a franquia disponível nem o custo efetivo. Por isso, o estado publicado não pode ser declarado bloqueado nem de custo zero sem conferência no painel da Cloudflare.

CORS não é autenticação. O consentimento exigido pelo endpoint limita o fluxo da interface, mas não constitui prova de identidade. Não conectar esta rota a agentes autônomos nem enviar dados de clientes. Para assegurar bloqueio absoluto, a variável efetiva a revisar é `AI_ENABLED`; qualquer alteração no Worker existente deve ocorrer em mudança separada, com testes e aprovação explícita.

## Validação exigida

Antes de publicar alterações no Worker:
1. verificação de tipos e testes automatizados;
2. integridade das tabelas oficiais;
3. build, links internos e SEO;
4. dry-run de configuração/bundle do Worker;
5. smoke de produção: páginas públicas, CORS e pesquisa externa permitida;
6. rota de IA responde 405 para métodos incorretos e rejeita sem consentimento antes de chamar o modelo;
7. testes unitários mockados verificam o contrato enviado ao binding, PII, allowlist, limites por minuto e por dia;
8. confirmar que XML, CSV, SPED e histórico permanecem locais e não entram no payload.

O smoke de produção não deve executar inferência sem consentimento do usuário nem consumir orçamento automaticamente. Os testes de geração usam binding mockado. O resultado do workflow e o status do deploy devem ser conferidos separadamente. Build aprovado não comprova disponibilidade do modelo nem substitui teste manual consentido da experiência.

