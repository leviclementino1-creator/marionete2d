# 02. Separar em camadas

É aqui que o resultado se decide. Código nenhum salva uma arte mal separada.

## A regra

**Se uma peça se mexe, o que está atrás dela aparece.** Então tudo que fica escondido precisa ser pintado: a testa atrás da franja, o tronco atrás do braço, a coxa atrás da saia, o pescoço atrás do queixo.

Pense em cada peça como se ela estivesse sozinha na mesa: completa, com contorno fechado em volta, sem buraco no formato do vizinho.

## Antes de começar

- **Pose neutra:** corpo inteiro, de frente, braços soltos e afastados do corpo, pernas um pouco separadas, nada cruzando o rosto.
- **Uma tela só para tudo.** Exemplo: 1400 x 2000. Cada camada é um PNG transparente **desse mesmo tamanho**, com a peça no lugar certo. Assim ninguém precisa anotar posição.
- **Tamanho:** o rosto com pelo menos 400 px de largura se você vai mostrar em 1080p.
- **L e R são os lados da imagem**, não os do personagem: `.L` é a esquerda de quem olha.

## A lista

De trás para a frente. Só `face` é obrigatória para o `build_character.py`; o resto entra conforme o seu personagem tem.

| Arquivo | O que é | O que pintar além do visível |
|---|---|---|
| `hair_back` | massa do cabelo atrás da cabeça | a touca inteira, sem buraco de rosto ou pescoço |
| `lock_back.L/R` | mechas soltas de trás | a raiz arredondada, subindo atrás da cabeça |
| `skirt_back` | forro da saia, lado de dentro | a faixa inteira, de lado a lado |
| `leg.L/R` | perna inteira numa peça | a coxa até bem dentro da roupa |
| `boot.L/R` | sapato e meia | o cano por cima do tornozelo |
| `scarf_back`, `neck` | gola de trás e pescoço | o pescoço subindo até trás do queixo |
| `torso` | tronco **sem braços** | ombros e laterais fechados |
| `skirt` | saia ou quadril | a cintura por baixo do tronco |
| `hand.L/R` | mão parada | um toco de pulso para entrar no punho |
| `arm.L/R` | braço inteiro (ombro ao punho), **reto** | a bola do ombro por trás da gola |
| `scarf_tail.1`... | pontas que balançam | a raiz por baixo do nó |
| `scarf`, `scarf_knot` | gola da frente | tudo |
| `face` | rosto **vazio**, sem olho, boca ou nariz | testa e bochechas completas atrás do cabelo |
| `blush`, `nose` | bochecha rosada, nariz | |
| `mouth_*` | uma imagem por boca | |
| `hair_shadow` | sombra da franja na testa | |
| `eye_white.L/R` | branco do olho, forma cheia | o que a pálpebra cobre |
| `iris.L/R` | íris **completa**, um oval inteiro | em cima e embaixo, onde a pálpebra corta |
| `shine.L/R` | brilho do olho | |
| `lash.L/R`, `lower.L/R` | cílio de cima e risco de baixo | |
| `eye_closed.L/R`, `eye_happy.L/R` | olho fechado e olho sorrindo | |
| `lock_front.L/R` | mechas ao lado do rosto | a raiz arredondada, por baixo da franja |
| `hair_front` | franja e topo | |
| `brow.L/R` | sobrancelha, por cima da franja | |
| `arm_wave.R`... | braço inteiro de um gesto: `arm_NOME.LADO` | igual ao braço parado |
| `hair_front.turned` | a franja com a cabeça virada para a **direita da imagem** | |

Bocas: `mouth_rest`, `mouth_small`, `mouth_mid`, `mouth_big` já falam. Acrescente `mouth_o` (som de "ó"), `mouth_wide` (som de "i"), `mouth_smile`, `mouth_sad`, `mouth_flat`.

## Como cortar certo

- **Junta que dobra: ponta redonda.** Se o braço vier em duas peças, cada uma termina num meio círculo fechado no cotovelo, como boneco de papel. Corte reto abre um dente quando gira. Melhor ainda é o braço inteiro numa peça só: a malha dobra sozinha.
- **Nunca termine em degradê.** Uma ponta que vai sumindo vira mancha ou buraco no encaixe. A peça vai opaca até a borda.
- **Sobra de 30 a 60 px** por baixo do vizinho em toda emenda.
- **Contorno em volta de tudo.** No lado escondido também: ninguém vê, e no dia em que aparecer está pronto.
- **Íris nunca cortada.** Quem corta é a máscara, na hora.
- **Acessório é peça à parte.** Se o brinco estiver desenhado no rosto e também numa camada, ele aparece duas vezes.
- **Nada de sombra do vizinho pintada na peça.** A sombra fica parada quando o vizinho sai.

## Da imagem à camada

Folha de peças com fundo liso ou transparente:

```
python tools/cut_sheet.py folha.png pecas/ --names lash.L lash.R iris.L iris.R
```

Uma peça só, já no lugar certo da tela, com fundo de uma cor:

```
python tools/cut_sheet.py face.png camadas/ --whole
```

Todas as camadas na mesma pasta e na mesma tela:

```
python tools/build_character.py camadas/ meu_personagem/ --name "Fulano"
python tools/check_character.py meu_personagem/character.json
```

O primeiro escreve um `character.json` com um chute de cada junta. O segundo procura erro e explica em português. Depois abra o [estúdio](../studio/index.html), use "Abrir uma pasta do computador" e olhe as emendas com a lupa, **no fundo claro e no escuro**. Contorno branco só aparece no escuro.

## Quer ver uma arte pronta?

As camadas do Novelo estão em [example/layers](../example/layers), e o programa que as desenhou em [example/art](../example/art/draw_novelo.py). `python example/art/draw_novelo.py --canvas pasta/` gera as camadas no formato "todas na mesma tela" descrito acima.

Próximo: [prompts para o ChatGPT](03-prompts-chatgpt.md).
