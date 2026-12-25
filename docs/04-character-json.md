# 04. O character.json

Todas as medidas são em pixels da tela do personagem (`size`), com o zero no canto de cima à esquerda. `L` e `R` são os lados da **imagem**. O modelo completo é [example/character.json](../example/character.json).

## O menor que funciona

```json
{
  "size": [800, 1200],
  "bones": {
    "hips":  { "at": [400, 900] },
    "chest": { "parent": "hips", "at": [400, 760] },
    "head":  { "parent": "chest", "at": [400, 520], "tip": [400, 200] }
  },
  "turn": {
    "head": { "center": [400, 380], "radius": 160 },
    "body": { "center": [400, 700], "radius": 130, "height": 500 }
  },
  "layers": [
    { "name": "torso", "image": "torso.png", "at": [260, 540], "size": [280, 420], "order": 1, "bone": ["hips", "chest"] },
    { "name": "face",  "image": "face.png",  "at": [240, 200], "size": [320, 350], "order": 2, "bone": "head" }
  ]
}
```

Os ossos `hips`, `chest` e `head` são obrigatórios. `neck` é opcional. Os demais nomes são seus.

## Geral

| Chave | Significado |
|---|---|
| `size` | largura e altura da tela do desenho |
| `view` | `[x, y, largura, altura]` do pedaço que aparece. Dê folga em cima por causa do pulo |
| `bones` | ossos (abaixo) |
| `turn.head` | `center`, `radius` (meia largura do rosto) e os limites em graus: `yaw` 20, `pitch` 11, `roll` 9 |
| `turn.body` | `center`, `radius`, `height` e `yaw` 7. O tronco vira bem menos que a cabeça |
| `idle` | `breath` (respirações por segundo, 0.27), `weight` e `gaze` (`false` desliga) |
| `hop` | `crouch` (quanto agacha), `height` (quanto sobe), `air` (segundos no ar) |
| `motion` | ajuste fino em px ou graus: `sway` 30, `lean` 2.2, `tilt` 2, `breath` 5, `legStretch` 9, `tiptoe` 24, `tuck` 12, `kneeIn` 12 |

## Ossos

`"elbow.L": { "parent": "shoulder.L", "at": [468, 1082], "soft": 60 }`

- `at`: a junta. O osso aponta para o filho dele.
- `tip`: para onde aponta quando não tem filho (mão, pé, cabeça). No pé, ponha **na sola**.
- `soft`: tamanho da dobra em px. Pequeno dobra seco, grande dobra como mangueira.

```json
"arms": { "L": { "bones": ["shoulder.L", "elbow.L", "wrist.L"], "layers": ["arm.L", "hand.L"] } },
"legs": { "L": { "bones": ["hip.L", "knee.L", "ankle.L"] } }
```

Em `arms`, `layers` são os desenhos que somem quando o desenho do gesto entra.

## Camadas

| Chave | Significado |
|---|---|
| `name`, `image` | nome único; caminho a partir do character.json |
| `at`, `size` | canto de cima à esquerda e tamanho do PNG |
| `order` | quem tem número maior fica na frente |
| `bone` | um osso, ou uma lista na ordem do corpo: `["shoulder.L", "elbow.L"]` dobra entre os dois |
| `depth` | distância da pele, em raios da cabeça: 0 pele, .03 boca, .1 franja, .12 nariz, -.5 mecha de trás |
| `mesh` | tamanho do quadradinho da malha em px. Cílio 10, braço 12, cabelo 22, resto 26. Menor custa mais |
| `mask` | nome (ou lista) de camadas: só aparece onde elas têm tinta. A íris usa o branco do olho |
| `blend` | `normal`, `multiply` (sombra) ou `add` (brilho) |
| `opacity`, `hidden` | 0 a 1; `true` esconde |
| `still` | `true` numa camada do tronco: não acompanha o giro |
| `whenTurned` | `{ "side": "R", "order": 38 }`: ao virar para a direita, muda de lugar na pilha (orelha que vai para trás) |

### `chain`: balançar

```json
"chain": { "path": [[600, 868], [582, 960], [578, 1195]], "hz": [2.6, 0.85], "damping": 0.4 }
```

| Chave | Significado |
|---|---|
| `path` | linha no meio do desenho, da raiz à ponta |
| `hz` | rapidez na raiz e na ponta. A ponta sempre mais lenta |
| `damping` | freio: .3 balança muito, .5 cabelo, 1 não passa do ponto |
| `gravity` | 0 a 1: quanto quer pender reto quando a cabeça inclina |
| `wind` | brisa constante |
| `limit` | curva máxima em radianos por trecho |
| `flare` | abre para os lados ao descer (saia): .03 a .06 |
| `drag`, `nodes` | resistência do ar (.15); número de pontos (8) |

### `turned`: desenho 3/4

```json
"turned": { "image": "layers/hair_front.turned.png", "at": [451, 219], "size": [569, 415] }
```

Desenhe a peça **como ela aparece** com a cabeça toda virada para a direita da imagem, na mesma tela. O outro lado sai espelhado. Se o personagem não é simétrico, use `"L": {...}` e `"R": {...}`, cada um com o seu desenho (o de `L` com `"drawnFacing": "L"`), ou `"mirror": false`. `enter` (.55), `leave` (.42) e `time` (.16 s) dizem quando troca e em quanto tempo.

## Rosto

```json
"eyes": {
  "L": { "white": "eye_white.L", "iris": "iris.L", "shine": "shine.L", "lash": "lash.L", "lower": "lower.L", "closed": "eye_closed.L", "happy": "eye_happy.L" },
  "travel": [13, 8]
},
"brows": { "L": "brow.L", "R": "brow.R" },
"mouth": { "rest": "mouth_rest", "small": ["mouth_small"], "mid": ["mouth_o", "mouth_mid", "mouth_wide"], "big": ["mouth_o", "mouth_big"] }
```

- `travel`: quanto a íris anda, em px, para o lado e para cima.
- A pálpebra segue o formato do `white` sozinha.
- `mid` e `big`: ordene do som mais fechado ("ó") ao mais aberto ("i"). O tom da voz escolhe.

### Expressões

```json
"shy": { "open": 0.86, "mouth": "mouth_flat", "smile": 0.5, "brow": { "y": -5, "tilt": 0.18 }, "show": { "blush_strong": 1 }, "head": { "yaw": 0.25, "pitch": -0.35 } }
```

`open` abertura do olho (1 normal, 1.15 susto); `pupil` tamanho da íris; `eyes: "happy"` troca pelo desenho sorrindo; `smile` sobe a pálpebra de baixo; `brow.y` em px (negativo sobe) e `brow.tilt` (positivo triste, negativo bravo); `show` acende camadas; `head` soma `yaw`, `pitch`, `roll` de -1 a 1.

## Gestos

```json
"wave": {
  "in": 0.8, "out": 0.75, "hold": 2.2, "expression": "happy",
  "body": { "sway": -0.5, "roll": 0.35 },
  "loop": { "hz": 1.9, "cycles": 4, "swing": [[0.03, 0], [0.17, 0], [0.12, 0.07]] },
  "arms": { "R": { "image": "layers/arm_wave.R.png", "at": [808, 704], "size": [342, 371], "order": 26, "front": 58,
                   "joints": [[858, 874], [1010, 1036], [1074, 854], [1098, 726]] } }
}
```

| Chave | Significado |
|---|---|
| `in`, `out`, `hold` | segundos para ir, voltar e ficar |
| `expression`, `body` | rosto e corpo que acompanham (`yaw`, `pitch`, `roll`, `sway`, `lean`, `tilt`, `bodyYaw` de -1 a 1) |
| `loop` | repetição. `swing` = [radianos, atraso em s] de ombro, cotovelo e punho |
| `path` | `front` quanto passa pela frente (.7), `side` quanto abre para o lado (.35) |
| `swap`, `settle` | ponto da troca do desenho (.5); quanto passa do ponto e volta (.05) |
| `arms.LADO.joints` | ombro, cotovelo, punho e ponta da mão **no desenho do gesto** |
| `order`, `front` | lugar na pilha; `front` repinta só do cotovelo para a frente nesse outro lugar (mão na frente do cabelo, ombro atrás da gola) |
| `anchor` | osso em que a mão se apoia: mão na cintura usa `"hips"`, e o cotovelo se ajusta |
| `mirror`, `delay` | usa o desenho do outro lado, espelhado; começa um pouco depois |
| `mesh`, `soft`, `girth` | malha; dobra do cotovelo e do punho; grossura de cada parte (`[1, 1, 1]`) |

Próximo: [o movimento](05-movimento.md).
