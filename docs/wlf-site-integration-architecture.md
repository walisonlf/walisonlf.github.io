# Integração do WLF AI OS ao site principal

## Estado verificado

- Domínio público: `https://wlfsolucoesfiscais.online`.
- O domínio está registrado/gerenciado na Hostinger (conforme informado pelo proprietário).
- Registrar e provedor DNS são funções diferentes. O registro pode continuar na Hostinger enquanto a zona DNS usa Cloudflare.
- O site é Astro estático e publicado pelo GitHub Pages após integração na branch `main`.
- `/gestao-wlf/` é uma página informativa estática, sem autenticação.
- O Worker do Assistente Fiscal é independente do Worker administrativo.

## Arquitetura decidida

### Site público
O site principal continua estático e público. Pode exibir notícias aprovadas, ferramentas públicas, conteúdo institucional e métricas agregadas. Não deve conter tarefas administrativas, sessões, auditoria privada, referências internas, credenciais ou dados de clientes.

### Painel privado
O plano de controle terá Worker próprio, separado do Assistente Fiscal, proposto em `gestao.wlfsolucoesfiscais.online`.

O Worker deve ser invocado diretamente após autenticação Cloudflare Access e validar `ctx.access.getIdentity()` + allowlist server-side `WLF_OWNER_EMAIL` antes de devolver qualquer HTML, CSS, JavaScript ou JSON.

**Não usar Workers Static Assets neste Worker.** A documentação Cloudflare informa que o roteador interno de Static Assets não repassa `ctx.access` para o Worker do usuário. A primeira casca entrega os arquivos da interface por respostas do próprio Worker para manter o contexto de Access disponível em cada chamada.

A configuração `wrangler.wlf-ai-os.toml`:
- usa Worker separado;
- define `workers_dev = false`;
- não contém rotas nem custom domain;
- não configura D1;
- não contém e-mail, token ou segredo;
- possui dry-run no CI.

### Hostinger + Cloudflare DNS

A Cloudflare exige uma zona ativa para Custom Domains de Workers. O fato de o domínio estar registrado na Hostinger não impede isso: o registro pode permanecer lá. Para usar DNS autoritativo Cloudflare em setup completo, a delegação de nameservers deve ser alterada na Hostinger.

Antes de mudar nameservers:
1. obter/exportar o inventário DNS atual completo;
2. copiar A/AAAA/CNAME e todos os subdomínios necessários;
3. copiar MX e TXT (SPF, DKIM, DMARC e verificações) sem alterações;
4. confirmar qualquer serviço de e-mail, hospedagem, verificação e integração que use o domínio;
5. importar os registros para Cloudflare e comparar um por um;
6. só então mudar os nameservers na Hostinger e validar site, HTTPS, e-mail e DNSSEC.

Não alterar ou remover registros MX/TXT ou nameservers por tentativa. Não presumir que o DNS atual esteja na Hostinger apenas porque o domínio foi registrado ali. A alteração de nameservers muda a gestão de toda a zona e pode interromper e-mail se os registros não forem copiados corretamente.

O hostname administrativo só será ativado depois de:
- zona Cloudflare ativa;
- aplicação Access criada e política Allow restrita ao proprietário;
- secret `WLF_OWNER_EMAIL` configurado no Worker;
- testes de identidade e bloqueio aprovados;
- rota/custom domain configurado;
- teste externo de acesso não autenticado bloqueado e acesso do proprietário permitido.

## WLF-Learn e Radar
A etapa atual do WLF-Learn mede prontidão de rótulos humanos. Não treina modelo nem interfere no classificador do Radar. A revisão humana futura deve guardar rótulo, revisor, data e URL de evidência oficial. Benchmark posterior deve ser offline, temporal, comparado ao baseline determinístico e permanecer em modo sombra.

## Dados, custo e ações
- Não inserir CPF/CNPJ, XML, SPED, documentos fiscais, credenciais ou dados de clientes no repositório, logs, artifacts ou datasets públicos.
- D1, se usado, inicialmente só poderá guardar metadados operacionais não sensíveis.
- Preferir ferramentas gratuitas; não ativar créditos, serviços ou plano pago sem autorização.
- Agentes podem preparar e sugerir. Decisões de risco, aprovação, envio, publicação, DNS, provisionamento e deploy exigem aprovação explícita.

## Critério de sucesso
A central estará pronta quando o subdomínio exigir Access, o Worker validar proprietário em cada requisição, as operações administrativas estiverem auditadas e o site principal continuar público sem expor conteúdo privado. "Perfeito" significa segurança verificável, rastreabilidade, testes e recuperação — não promessa de ausência absoluta de falhas.
