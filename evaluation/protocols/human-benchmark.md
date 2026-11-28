# Protocolo do benchmark humano

**Estado atual**. Nenhum participante, sessão ou tempo humano coletado. Use a [ficha CSV](../templates/benchmark-collection.csv) e as [oito famílias, com três variantes cada](../dataset/benchmark-tasks.json). Este estudo compara estratégias sobre o mesmo catálogo do commit `f7de65c` e a mesma identidade demo de colaborador.

## Condições

| Estratégia | Acesso permitido |
| --- | --- |
| A · Diretório convencional controlado | Três CSVs sintéticos abertos em planilha com localizar, ordenar e filtrar. Use o nome, áreas, projetos, tecnologias, mentoria e contribuições fornecidos. |
| B · Exploração visual | Sessão YouGraph no Universo. Use grafo, filtros, lista, perfis e páginas de projetos ou carreira. Mantenha o assistente fechado. |
| C · Busca assistida | Mesma tela e permissões. Comece com uma consulta no YouGraph AI e use evidências, ações do grafo e perfis quando precisar verificar. Registre o modo exibido. |

A é uma referência construída para o experimento. Antes da coleta, abra os CSVs produzidos por `python evaluation/scripts/oracle.py --csv evaluation/work/diretorio`. Use o mesmo computador, navegador, viewport e rede. Garanta que B e C veem o catálogo sintético de uma base local exclusiva. Verifique GPT-OSS 20B real e cota disponíveis antes de tentar C. Se C estiver em modo demo, anote `demo` e trate como outra condição analítica. Registre interrupções da rede, primeira consulta e condição de aquecimento observável.

Use IDs pseudônimos, por exemplo P01. Registre familiaridade ordinal (0 nunca usou, 1 usou ferramenta semelhante, 2 conhece o YouGraph), ambiente, tamanho da tela e condição da IA. O moderador lê a tarefa e tem o gabarito. O participante vê apenas o enunciado. A pessoa pode responder com nomes e projetos. O moderador transcreve os IDs depois, fora do cronômetro.

## Sequência

1. Reserve 5 minutos para apresentação e uma tarefa de treino diferente das oito famílias. Vá ao Universo sem pesquisas anteriores e limpe filtros dos CSVs. Em C, comece cada tarefa com conversa nova.
2. Faça três blocos de oito tarefas. Use as famílias B01–B08 na mesma ordem em cada bloco, com variantes diferentes. Para P01, use ordem A–B–C e variantes 1–2–3 nos blocos. Para P02, B–C–A e 1–2–3. Para P03, C–A–B e 1–2–3. Se houver mais participantes, use A–C–B, B–A–C e C–B–A, e repita o ciclo. Nos três primeiros, cada estratégia recebe cada variante em uma posição diferente.
3. Comece a cronometrar quando o enunciado estiver visível e a pessoa disser que pode começar. Pare ao confirmar a resposta, declarar ausência ou atingir 75 s. Guarde o limite como tempo observado de tentativa e marque `tempo_esgotado`. Se falha técnica impedir continuação, use `interrompida` e registre o tempo parcial. Evite orientar durante a execução.
4. Planeje 30–40 minutos para os 24 ensaios. Se só houver uma pessoa, é um piloto individual exploratório. Um teste curto com oito tarefas distribuídas por métodos pode testar a ficha, porém deixa a comparação pareada incompleta.

## Contagem e pontuação

Uma interação é uma ação de navegação ou consulta. Exemplos incluem abrir perfil, projeto, painel, aba ou lista, aplicar filtro, enviar pergunta, acionar o grafo, arrastar uma vez ou fazer uma sequência contínua de zoom. Clique e Enter equivalem. Uma sequência contínua de digitação em uma busca conta no momento da consulta. Alterações de tecla que não mudam o estado, animações automáticas, rolagem incidental e ações do moderador ficam fora. Conte consultas iniciadas, inclusive malsucedidas. Conte cada abertura de perfil, inclusive revisitas. A mesma ação pode contar como interação e consulta.

Use `correção = relevantes entregues / IDs entregues` e `completude = min(1, relevantes entregues / mínimo pedido)` nos casos positivos. Uma resposta positiva vazia tem correção zero para a pontuação humana. Para ausência, só recebe sucesso quem indica ausência de registro e entrega lista vazia. Adote os mesmos critérios de conclusão em A, B e C. Use `respondida`, `sem_registro`, `tempo_esgotado` ou `interrompida` na ficha. Separe IDs com ponto e vírgula dentro de `answer_ids`.

O [script de análise](../scripts/benchmark.py) descreve tentativas e sucessos e calcula diferenças A→B, A→C e B→C por participante, rodada e família. Compare tempo e contagens apenas entre sucessos em ambas as estratégias e publique também as taxas de sucesso em todas as tentativas pareadas. Para cada par, publique os tempos absolutos e `100 × (referência − observado) / referência`. Exclua referência zero da redução relativa. O P95 usa o posto mais próximo e é descritivo em amostras pequenas. Tempo da IA é parte do esforço da tarefa. Ordem, aprendizado, familiaridade, equivalência imperfeita das variantes e interrupções limitam a interpretação.

```sh
mkdir -p evaluation/work
cp evaluation/templates/benchmark-collection.csv evaluation/work/coleta.csv
# Após preencher a ficha
python evaluation/scripts/benchmark.py evaluation/work/coleta.csv > evaluation/work/benchmark.json
```
