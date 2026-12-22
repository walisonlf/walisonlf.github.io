# Calculadora RTC oficial (ReceitaFederal) — conferência offline

Status em 22/12/2026: **referência oficial de conferência offline/build. Não é API ao vivo deste site.**

- Repositório: https://github.com/ReceitaFederal/calculadora-rtc-regime-regular
- Licença MIT, publicação autorizada pela Portaria Cotec nº 342/2026 (DOU 13/11/2026), versão inicial 1.6.1 com hashes registrados na portaria.
- Tecnologia: Java/Spring Boot com banco local — **não roda no GitHub Pages** e não é chamada pelo navegador do visitante.
- Uso na WLF: rodar localmente (build) para conferir casos-teste do simulador WLF e extrair, de forma auditável e versionada, as tabelas oficiais CST/cClassTrib que fortalecem o plano B da Conformidade Fácil (ver `docs/conformidade-facil-cclasstrib.md`).
- Limites declarados: alíquotas de referência cadastradas só para 2026; sem garantia de suporte/manutenção da Receita; **sem efeito normativo garantido** — a lei e os atos oficiais prevalecem.
- Casos-teste: `docs/casos-teste-calculadora-rtc.json` guarda entradas padronizadas; saídas esperadas só são registradas após execução real do motor oficial, com versão e data — nunca inventadas.
- Extração de tabelas: registrar commit/versão do repositório, data da extração, hash do arquivo gerado e diff contra a tabela versionada atual antes de publicar qualquer troca.

## Fora do site, por decisão registrada
- LightNow/api.mcp.ai e calculadora MCPpedia (mesmo projeto) e Nota Aberta: cálculo fiscal público não depende de endpoint de terceiro.
- Depois: calculadora Simples oficial 0.0.6; mcp-fiscal-brasil só bastidor interno; APIs de Apuração CBS só serviço futuro com procuração do cliente, nunca site público.
