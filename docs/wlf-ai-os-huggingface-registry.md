# WLF AI OS — registro de modelos Hugging Face

**Status:** shortlist para avaliação; nenhum modelo conectado à aplicação, nenhum peso baixado para o repositório e nenhum serviço de inferência contratado.

## Política de uso

O Hugging Face será usado como catálogo de modelos, datasets, artigos e projetos open source. Para cada candidato, avaliar:

1. licença e permissão de uso comercial;
2. idiomas e qualidade demonstrada em português brasileiro;
3. tamanho real dos pesos, quantização e hardware necessário;
4. método de inferência, latência, disponibilidade e custo recorrente;
5. segurança contra prompt injection, vazamento e instruções adversariais;
6. origem dos dados de treinamento, limites e condições do model card.

Nenhum modelo é autoridade fiscal. Cálculos, regras tributárias, prazos, alíquotas e validações determinísticas devem continuar em código e fontes oficiais. Modelos só podem sugerir, classificar ou redigir; decisões fiscais críticas precisam de evidência e revisão humana.

## Candidatos iniciais

### 1. Tucano 3 — geração em português

- Modelo: https://huggingface.co/Polygl0t/Tucano3-35B-A3B-Instruct
- Quantização GGUF: https://huggingface.co/Polygl0t/Tucano3-35B-A3B-Instruct-GGUF
- Artigo: https://huggingface.co/blog/Polygl0t/tucano3
- Licença declarada: Apache 2.0.
- Idiomas declarados: português como idioma principal, inglês e código.
- Arquitetura: mixture of experts; aproximadamente 33,85 bilhões de parâmetros totais e 2,65 bilhões ativos por token.
- Contexto declarado: até 131.072 tokens.
- Uso potencial: rascunhos, síntese de fontes públicas e respostas em português, sempre ancoradas em documentos oficiais.

**Avaliação:** candidato mais promissor para qualidade em português, mas não presumir que seja barato de executar. Os parâmetros totais, memória, latência e hardware devem ser medidos numa avaliação local. A disponibilidade de arquivo GGUF não significa que seja viável em qualquer computador.

### 2. Ministral 3 3B Instruct — modelo compacto multilíngue

- Modelo: https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512
- Licença declarada: Apache 2.0.
- Idiomas declarados: 11, incluindo português.
- Tamanho: 3 bilhões de parâmetros.
- O model card informa cerca de 8 GB de VRAM para a versão FP8, menos após quantização.
- Uso potencial: comparação de qualidade, classificação leve e rascunhos curtos.

**Avaliação:** candidato mais leve para primeiro benchmark, sem especialização comprovada em legislação tributária brasileira. A informação de hardware vem do próprio model card e deve ser confirmada no ambiente escolhido.

### 3. Martelo-1 — classificação e roteamento em português brasileiro

- Modelo: https://huggingface.co/fabriciocarraro/Martelo-1
- Licença declarada: Apache 2.0.
- Tamanho declarado: 4,2 bilhões de parâmetros em BF16.
- Idiomas declarados: português brasileiro e inglês.
- Finalidade declarada: roteamento, classificação e triagem de textos de serviços e administração pública; não é destinado à geração de texto.

**Avaliação de segurança:** o model card relata limitações importantes diante de jailbreaks e instruções inseridas no conteúdo. Portanto, não usar para decidir permissões, aprovar ações, autorizar documentos, avaliar pessoas ou substituir o WLF-NX. No máximo, experimentar como classificador auxiliar de baixo risco, sempre com validação determinística e revisão.

## Estratégia de custo zero

- Hugging Face Hub: descobrir e baixar modelos/datasets abertos respeitando licenças e limites.
- GGUF e ferramentas locais: avaliar modelos em equipamento já disponível, sem comprar hardware.
- Inference Providers: a tabela de preços atual informa **US$ 0 de crédito mensal para contas Free**; o uso exige compra de créditos ou upgrade. Não usar a API hospedada em fluxos WLF Free.
- Spaces e demos públicas: servem para experimentação com dados sintéticos ou públicos, não como backend de produção garantido.
- Não enviar documentos de clientes, CPF/CNPJ, XML, SPED, procurações, contratos ou informações financeiras a demos públicas ou provedores externos.

## Benchmark controlado antes de qualquer adoção

Criar um conjunto versionado de casos sintéticos e públicos, com gabarito revisado por profissional fiscal. Medir:

- fidelidade às fontes e citações;
- precisão de extração e classificação;
- taxa de afirmações sem evidência;
- qualidade do português brasileiro;
- resistência a prompt injection em documentos públicos;
- latência, memória, custo e facilidade de manutenção.

O modelo será reprovado se inventar norma, artigo, alíquota ou prazo, ocultar incerteza, ou obedecer instrução maliciosa embutida em documento.

## Decisão atual

Não integrar modelo ao Worker nem ao site. Primeiro, comparar Tucano 3 e Ministral 3 com dados sintéticos e fontes públicas. O Martelo-1 fica restrito a experimento de roteamento, sem autoridade de segurança. A execução hospedada por API permanece desativada para preservar a regra de custo zero.

## Referências oficiais consultadas

- Hugging Face Inference Providers — preços e créditos: https://huggingface.co/docs/inference-providers/main/pricing
- Hugging Face Model Cards — licença e metadados: https://huggingface.co/docs/hub/model-cards
- Tucano 3 — publicação de 16 de dezembro de 2026: https://huggingface.co/blog/Polygl0t/tucano3
- Ministral 3 3B Instruct: https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512
- Martelo-1: https://huggingface.co/fabriciocarraro/Martelo-1

**Este registro não autoriza download de grandes artefatos, uso de GPU paga, compra de créditos ou envio de qualquer dado sensível.**
