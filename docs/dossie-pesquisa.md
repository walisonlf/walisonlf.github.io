# Dossiê de Pesquisa Fiscal — armazenamento local

## Finalidade

O Dossiê de Pesquisa Fiscal reúne referências públicas escolhidas pelo visitante na
Pesquisa Tributária WLF. Ele organiza títulos, trechos, origem, links e termos
correspondentes para conferência e impressão.

Não é um prontuário de cliente, sistema de gestão documental, parecer fiscal ou
repositório de arquivos.

## Dados armazenados

O módulo guarda somente os campos abaixo:

- identificador técnico da referência;
- título e origem;
- URL HTTPS da fonte ou caminho interno da WLF;
- tipo/categoria da referência;
- trecho público exibido na pesquisa (até 1.100 caracteres);
- termos correspondentes (até 10);
- contexto de recuperação, quando disponível;
- data/hora da consulta externa, quando fornecida pelo serviço (identificada como data da consulta, não de publicação);
- categoria (base WLF ou pesquisa pública);
- data/hora em que a referência foi adicionada.

O módulo não persiste pergunta de pesquisa, histórico de conversa, XML, CSV, SPED,
anexos, documentos de clientes, dados pessoais ou conteúdo digitado em outros módulos.
A camada de persistência seleciona explicitamente os campos permitidos; propriedades
adicionais recebidas não são gravadas.

## Onde e por quanto tempo

- Armazenamento: `localStorage` do navegador e perfil/dispositivo atual.
- Limite: 50 referências por dossiê.
- Importação: arquivos JSON de até 250 KB; itens inválidos, duplicados ou além do limite são ignorados.
- Não há sincronização automática entre dispositivos, conta de usuário, API ou envio à WLF.
- Exportação/importação JSON é manual, iniciada pelo usuário; o arquivo é criado/lido localmente e nunca enviado a servidor.
- Os dados permanecem até o visitante removê-los, limpar o dossiê ou apagar os dados
  locais do navegador.
- Em computador compartilhado, outras pessoas com acesso ao mesmo perfil do navegador
  podem visualizar o dossiê. Limpe-o ao terminar.

## Segurança e validação

- Links externos aceitos somente com HTTPS, host válido e sem credenciais embutidas.
- Links internos precisam ser caminhos relativos do próprio site, sem protocolo relativo,
  barras invertidas ou espaços.
- O conteúdo é renderizado como texto, não como HTML.
- Falha de acesso/quota do armazenamento não interrompe a Pesquisa Tributária.
- A ação “Limpar dossiê” remove o conjunto armazenado no navegador atual.

## Uso

1. Pesquise uma referência na Pesquisa Tributária.
2. Selecione “Adicionar ao dossiê” no cartão desejado.
3. Abra o Dossiê de Pesquisa para revisar, copiar a citação de uma fonte, remover itens ou imprimir/salvar em PDF.
4. Use Exportar JSON para criar uma cópia local ou Importar JSON para mesclar referências de outra cópia; itens inválidos e duplicados são ignorados e o limite de 50 continua valendo.
5. Confira sempre o texto integral, a versão e a vigência na fonte original antes de
   aplicar qualquer conclusão fiscal.

O documento impresso é um conjunto de referências e trechos de apoio. Não substitui
análise técnica, apuração oficial ou parecer profissional.
