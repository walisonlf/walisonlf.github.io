# Segurança e privacidade da Pesquisa Tributária WLF

**Estado de arquitetura:** Assistente próprio com pesquisa local determinística e Worker remoto exclusivo de pesquisa pública autorizada. A inferência generativa foi removida do código de produção e da configuração de publicação.

## Dados processados

| Recurso | Onde ocorre | Dados enviados |
|---|---|---|
| Busca na base WLF | Navegador | Nenhum |
| XML de NF-e | Navegador | Nenhum |
| CSV e SPED | Navegador | Nenhum |
| Cálculos e diagnósticos | Navegador | Nenhum |
| Pesquisa pública opcional | Worker e serviço de busca | Somente o texto da pergunta atual, após consentimento explícito |

A pesquisa externa aceita até 400 caracteres. Histórico, arquivos, XML, CSV, SPED e campos adicionais são rejeitados pelo Worker. Consultas com dados pessoais reconhecíveis são recusadas.

## Controles do Worker

- Somente `POST /pesquisar` existe como rota funcional.
- Rotas antigas de geração, smoke de IA e caminhos desconhecidos retornam 404.
- Origem permitida obrigatória e CORS restrito.
- Rate limit persistente por Durable Object/SQLite: 4 consultas por minuto por cliente e 30 por minuto global.
- Identificador do cliente é transformado em SHA-256 antes de ser usado como chave do Durable Object.
- O binding do limitador é obrigatório em produção; indisponibilidade resulta em falha fechada.
- Respostas usam `Cache-Control: no-store`; erros não ecoam pergunta, payload ou segredo.
- A pesquisa retorna até quatro links HTTPS de uma allowlist de fontes oficiais e técnicas. Fontes complementares são identificadas como não oficiais.

## Limitações e riscos residuais

CORS/Origin não é autenticação e não impede clientes externos de chamar o Worker. A proteção contra abuso depende também do rate limit, das configurações Cloudflare e da monitoração operacional.

A WLF não controla disponibilidade, retenção, logs ou políticas do mecanismo de busca e dos sites consultados. A retenção de terceiros não foi auditada nesta revisão. Por isso, a interface deve continuar alertando que apenas a pergunta atual é enviada e que o visitante deve evitar incluir dados pessoais ou sigilosos.

A pesquisa local e as ferramentas de arquivos não substituem validação profissional da legislação, vigência e aplicação ao caso concreto. O Radar distingue fonte oficial de análise jornalística/jurídica complementar.

## Configuração publicada

O `wrangler.toml` não declara binding `AI`, modelo, provedor, endpoint generativo ou chave de inferência. O workflow de publicação não executa testes de geração nem requer segredos de provedores de IA. A observabilidade do Worker permanece desativada na configuração versionada.

## Validação exigida

Antes de qualquer publicação do Worker, o workflow deve executar:
1. verificação de tipos e testes automatizados;
2. integridade das tabelas oficiais;
3. smoke da interface pública e das páginas principais;
4. preflight CORS e rejeição de métodos incorretos;
5. pesquisa real consentida com validação da allowlist;
6. confirmação HTTP 404 para as antigas rotas generativas;
7. confirmação de que XML, CSV e SPED permanecem locais.

O resultado do workflow e o status do deploy devem ser conferidos separadamente. Um build aprovado não comprova, sozinho, que os serviços externos estão disponíveis em todos os momentos.
