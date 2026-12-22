# Avaliação de APIs públicas para a WLF

**Revisão:** 21/12/2026  
**Critério:** utilidade fiscal real, autoridade da fonte, necessidade de credenciais, privacidade, estabilidade e custo operacional.

## Decisão executiva

A WLF não deve integrar uma API apenas porque aparece em um catálogo. Para regras tributárias e classificações, a prioridade é sempre a fonte oficial que publica o dado. Diretórios de APIs servem para descoberta; não garantem que o serviço listado seja gratuito, estável, licenciado para qualquer uso ou apropriado para dados fiscais.

| Fonte | O que oferece | Decisão para a WLF |
|---|---|---|
| [Conecta GOV.BR](https://www.gov.br/conecta/catalogo/) | Catálogo de serviços governamentais, incluindo consulta cadastral de CNPJ e dados de pessoas jurídicas. | Não integrar como consulta pública aberta. Os serviços dependem de credenciamento, autenticação e autorização. A consulta CNPJ pode retornar QSA e dados pessoais; qualquer uso futuro exige finalidade, base legal, minimização e isolamento por cliente. |
| [ChelfoAPI](https://www.chelfoapi.com/#catalogo) | Diretório/curadoria de APIs e links para serviços de terceiros. | Usar somente como ferramenta de descoberta. Antes de qualquer integração, confirmar documentação, domínio oficial, autenticação, limites, licença, política de privacidade e disponibilidade no próprio provedor. |
| [public-apis/public-apis](https://github.com/public-apis/public-apis) | Lista comunitária de APIs organizadas por categoria. | Usar para descobrir ferramentas genéricas, não como fonte de autoridade fiscal. A licença do repositório não concede licença sobre dados, APIs ou serviços de terceiros. |
| [API CNAE do IBGE](https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2) | Consulta pública JSON de códigos e hierarquia CNAE, sem autenticação. | Integrada nesta versão em consulta pontual por código de subclasse. O navegador envia somente os sete dígitos informados; nenhum dado de empresa ou cliente é enviado. |
| [API de Apuração da CBS — Receita Federal](https://docs.receitafederal.gov.br/apuracao-cbs/) | Consulta autenticada de débitos, créditos, pagamentos e demais dados de apuração CBS. | Não ativar em ferramenta pública anônima. Exige credenciais válidas do estabelecimento matriz, token OAuth2, fluxo assíncrono, controle de cotas, proteção de URLs assinadas e segregação por contribuinte. Preparar integração comercial futura somente com autorização e homologação. |

## Integração implementada: CNAE do IBGE

- Consulta pontual: `GET https://servicodados.ibge.gov.br/api/v2/cnae/subclasses/{codigo}`.
- Busca por atividade: `GET https://servicodados.ibge.gov.br/api/v2/cnae/subclasses`, que retorna o catálogo público das subclasses.
- Identificador: subclasse CNAE de sete dígitos.
- Autenticação: não requerida na documentação consultada.
- Resposta: JSON com código, descrição e estrutura hierárquica; inclui notas explicativas e atividades quando disponibilizadas pelo serviço.
- Pesquisa por código: envia somente os sete dígitos ao endpoint de consulta individual.
- Pesquisa por texto: baixa o catálogo de subclasses uma vez e procura palavras na descrição, nas atividades e nas notas explicativas no próprio navegador. O texto digitado não é incluído na URL nem enviado como parâmetro ao IBGE.
- Privacidade: não envia CNPJ, CPF, razão social, endereço, XML, CSV, SPED nem documentos. O catálogo fica apenas em memória durante a página aberta; não é persistido no navegador nem transmitido para a WLF.
- Disponibilidade: timeout, erro HTTP, JSON incompleto e catálogo com menos de 1.000 registros são tratados como falha, para não apresentar busca parcial como se fosse completa.
- Limite de interpretação: CNAE é classificação econômica. A consulta não define Simples Nacional, fator R, MEI, alíquota, benefício fiscal ou enquadramento tributário.

A busca textual é uma ferramenta de localização de códigos, não um classificador jurídico-fiscal. A escolha do CNAE exige comparar a descrição oficial, as atividades abrangidas e a atividade efetivamente exercida.

## API de Apuração da CBS: requisitos antes de ativar

A documentação oficial consultada informa:
- credenciais válidas para o estabelecimento matriz e token OAuth2;
- processamento assíncrono, com prazo máximo documentado de até 240 minutos;
- limite ordinário de quatro requisições por dia, por credencial e por API;
- arquivo de retorno por URL assinada temporária, com validade documentada de 48 horas;
- necessidade de proteger token, URL assinada, dados do contribuinte e logs.

A integração deve permanecer desabilitada até haver credenciamento, contrato técnico confirmado no ambiente de homologação, autorização específica do cliente, armazenamento de segredos exclusivamente no servidor, isolamento por CNPJ/estabelecimento, rate limit, trilha de auditoria e plano de rollback. Nenhum token deve entrar no frontend, repositório ou log.

## Política técnica para novas APIs

1. Dados fiscais oficiais: integrar apenas a fonte primária, mantendo URL, versão/data de consulta, método de coleta, hash quando houver snapshot e limitações conhecidas.
2. Serviços de terceiros: nunca substituir automaticamente uma tabela oficial ou uma regra fiscal; usar no máximo como referência secundária claramente identificada.
3. Privacidade: XML, SPED, CSV, CPF/CNPJ, chaves de acesso e dados de clientes não podem ser enviados a serviços genéricos. Uma integração autenticada de cliente precisa de autorização e isolamento de tenant.
4. Disponibilidade: timeout, tratamento de HTTP 4xx/5xx, resposta vazia, JSON inválido, indisponibilidade e mudança de schema devem ser testados.
5. Segurança: HTTPS obrigatório; nenhum segredo no bundle do navegador; limites de tamanho e frequência; logs sem credenciais nem dados pessoais desnecessários.
6. Governança: nenhuma API nova entra em produção sem documentação, teste automatizado, responsável, data de revisão e descrição explícita do que ela não valida.

## Fontes de documentação

- IBGE: [API CNAE v2](https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2).
- Receita Federal: [Regras comuns das APIs assíncronas da apuração CBS](https://docs.receitafederal.gov.br/apuracao-cbs/guiaapiassincrona.html).
- Receita Federal: [API de débitos CBS](https://docs.receitafederal.gov.br/apuracao-cbs/debito.html).
- Conecta GOV.BR: [Catálogo de APIs](https://www.gov.br/conecta/catalogo/).
- ChelfoAPI: [Catálogo de APIs](https://www.chelfoapi.com/#catalogo).
- GitHub: [public-apis/public-apis](https://github.com/public-apis/public-apis).

## Atualização de prioridades — 21/12/2026

Nova conferência do Portal Nacional da NF-e identificou duas frentes oficiais que devem entrar no próximo ciclo de dados fiscais:

### CFOP — Informe Técnico 2023.002 v.2.10

- Publicação identificada no Portal Nacional da NF-e em 04/09/2026.
- A versão 2.10 acrescenta as colunas **Título** e **Descrição**; a versão 2.00 já havia acrescentado o indicador **indExclBSCBS**, relacionado às operações de NF-e de contribuinte exclusivo de IBS/CBS previstas na NT 2026.007.
- A tabela também contém início/fim de vigência e indicadores de permissão/uso em documentos fiscais eletrônicos (por exemplo, indNFe, indComunica, indTransp, indDevol, indRetor, indAnula, indRemes e indComb).
- As colunas Título e Descrição são informativas: o próprio informe esclarece que não alteram os indicadores nem criam hipóteses de uso. Em divergência textual, prevalece o Convênio SINIEF s/nº e suas alterações.
- **Próxima ação:** obter a planilha oficial associada ao informe, preservar arquivo original, versão, data e SHA-256; conferir cabeçalhos, códigos, datas e indicadores; criar parser com testes e só então substituir qualquer validação parcial de CFOP.
- Até concluir essa cadeia, o Analisador Fiscal deve continuar descrevendo CFOP como verificação estrutural/contextual parcial — nunca como validação integral de existência, vigência e permissão.

### Imposto Seletivo — Informe Técnico 2026.004 v.1.00

- O Portal Nacional da NF-e lista, com publicação em 18/12/2026, as tabelas **cClassTribIS/CSTIS** e **NCMIS**.
- O IT 2026.004 v.1.00 informa homologação prevista para **21/01/2027** e produção prevista para **02/02/2027**. Portanto, em 21/12/2026, essas tabelas devem ser tratadas como referência publicada para preparação, não como validação produtiva já vigente.
- O informe descreve duas planilhas próprias: uma com as abas cClassIS e CSTIS; outra com a aba NCM × EXTIPI.
- A tabela cClassTribIS relaciona hipótese legal, CST-IS, código, descrição, fundamento, NCM aplicável, tipo de alíquota, pIS e pRedIS, entre outros campos.
- A tabela NCMIS identifica os NCM sujeitos ao Imposto Seletivo e deve ser interpretada em conjunto com a classificação tributária e a legislação aplicável.
- **Próxima ação:** baixar as duas planilhas oficiais, verificar estrutura e integridade, mapear relações entre NCMIS e cClassTribIS, registrar hash e metadados, criar validadores de código e vigência com testes. Não inferir incidência, alíquota ou enquadramento apenas pelo prefixo NCM.
- Não publicar classificador automático até haver conferência jurídica e técnica das regras e dos dados; primeiro entregar consulta de referência com fonte, versão, limitações e data de revisão.

### Critério de publicação

Nenhuma tabela será declarada integrada apenas com base no título de uma página ou no texto do informe. A integração exige o arquivo oficial efetivamente obtido, estrutura legível, contagem e unicidade verificadas, hash calculado, amostras conferidas contra a fonte, testes automatizados e monitoramento de atualização. Se o arquivo oficial não puder ser obtido, a página deve informar a limitação e manter o validador parcial existente.

## Atualização — 22/12/2026: APIs públicas com uso fiscal claro

Escopo reforçado: somente área fiscal, custo zero, sem chave e sem dado pessoal.

| Integração | Fonte | Limite | Fallback |
|---|---|---|---|
| Feriados no calendário de obrigações | Classificação legal embutida (Lei nº 662/1949, Lei nº 6.802/1980, Lei nº 14.759/2023; móveis pelo Computus) + conferência BrasilAPI `GET /api/feriados/v1/{ano}` (comunitária, não oficial) | 1 requisição/ano por visita, só o ano na URL, cache em memória de 24h na visita | API fora do ar ou divergente: vale a lista legal; divergência vira aviso. Feriado nunca desloca vencimento sozinho — quem define é a Agenda Tributária oficial. Estadual/municipal marcado como não incluído. Carnaval/Corpus Christi são ponto facultativo federal (a BrasilAPI os classifica como "national"; essa classificação não é usada). |
| Proposições fiscais da Câmara | Dados Abertos da Câmara `GET /api/v2/proposicoes?keywords=…`, palavras-chave fiscais fixas (reforma tributária, IBS, CBS, imposto seletivo), sem autenticação | Coleta server-side no coletor existente do Radar (4×/dia, mesmo workflow), até 5 itens por palavra e 10 exibidos; a API não envia CORS para fetch do navegador | Falha preserva o bloco anterior em `proposicoesFiscaisCamara` no status do Radar, com data da última coleta; sem coleta, a página mostra link para a busca oficial. Cada item é "proposta em tramitação — não é norma aprovada". |
| Cache/fallback compartilhado | `buscarJsonComCache` (timeout, TTL, stale-if-error, validação de formato), aplicado também à consulta CNAE do IBGE | Só memória da visita; nada persistido no navegador | API fora do ar devolve a última resposta válida da visita; sem cache, erro honesto na página. |

Não entra nesta rodada: Banco Central SGS solto (Selic/IPCA/câmbio sem cálculo fiscal concreto), IBGE localidades, BrasilAPI CNPJ/CEP/bancos (CNPJ traz QSA/dado pessoal). Senado/DOU já são cobertos/monitorados pelo Radar sem duplicação.
