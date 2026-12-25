# 07. Erros comuns

Todos aconteceram de verdade. Primeiro passo, sempre: `python tools/check_character.py meu/character.json`.

## Rosto

| Sintoma | Causa | Conserto |
|---|---|---|
| Olho todo branco ou boca sumida, às vezes | mola explodiu com o PC lento | passos fixos (já embutido). Se mexeu em `spring.js`, ligue "simular PC lento" e deixe um minuto |
| Íris não aparece nunca | `mask` com o nome errado, ou íris atrás do branco | confira `mask` e `order` |
| Olho some no meio da piscada | falta o desenho de olho fechado | faça `eye_closed.L/R` |
| Cílio rasgado nos cantos ao piscar | malha grossa demais | `mesh` 10 no cílio e no branco |
| Duas bocas, uma em cima da outra | uma boca que nenhuma expressão usa ficou sempre ligada | use em alguma expressão ou ponha `"hidden": true` |
| Boca treme na fala | troca de desenho a cada quadro | mande o volume suavizado; o programa já segura cada boca |
| Bochecha, brinco ou nariz em dobro | está pintado no rosto **e** numa camada | apague do rosto |

## Giro da cabeça

| Sintoma | Causa | Conserto |
|---|---|---|
| Fantasma: dois cabelos transparentes | o desenho 3/4 tem outra silhueta | ajuste a borda do desenho 3/4 à da frente virada: ponha uma como referência sobre a outra no estúdio |
| Lado de longe amassado | ângulo grande demais, ou `depth` exagerado | máximo 20 graus; franja em .1, não mais |
| Buraco entre rosto e cabelo | não há cabelo pintado atrás | complete `hair_back`, com a touca inteira |
| Cabelo de trás vai junto com o rosto | `depth` 0 | mechas de trás em -.5, massa de trás em -.6 |
| Parece um cartão girando | todas as camadas com o mesmo `depth` | nariz .12, franja .1, boca .03, pele 0 |

## Braços e gestos

| Sintoma | Causa | Conserto |
|---|---|---|
| O braço pula na troca | o ombro do gesto está em outro lugar | iguale o primeiro ponto de `joints` ao ombro parado |
| O braço engorda ou afina na troca | desenhos com mangas de grossuras diferentes | corrija o desenho, ou `girth`. O `check_character.py` mede isso |
| Cotovelo de mangueira | `soft` muito grande | 40 a 60 px numa manga larga |
| Dente ou rasgo no cotovelo | peça com corte reto, ou malha grossa | ponta redonda; `mesh` 12 |
| Braço de espantalho, aberto para o lado | o caminho vai direto de uma pose à outra | aumente `path.front`, diminua `path.side` |
| Dois braços meio transparentes | troca feita por dissolução | troca seca, no instante mais rápido (é como o programa faz) |
| Ombro na frente da gola | `order` do gesto alto demais | abaixe `order` e use `front` para a mão |
| Mão some atrás do cabelo | falta `front` | `"front"` acima do `order` do cabelo |
| Punho quebrado | o ponto do punho está fora do lugar | ponha no meio do punho da manga, no eixo do antebraço |
| Mão solta da cintura quando respira | a mão segue o tronco | `"anchor": "hips"` |
| Polegar do lado errado | o desenho veio trocado | regra: **palma** para a câmera e dedos para cima, o polegar aponta para o corpo. **Costas** da mão, aponta para fora |
| Acessório duplicado só durante o gesto | veio desenhado junto com o braço | peça o braço sem ele |

## Corpo, cabelo e pano

| Sintoma | Causa | Conserto |
|---|---|---|
| Pé escorrega | a ponta (`tip`) do tornozelo não está na sola | ponha a 1 ou 2 px do fim do sapato |
| Flutua no pulo | pé saiu do chão antes de a perna esticar | não anime a perna à parte: mude só `crouch`, `height` e `air` |
| Joelho de sapo | joelho abrindo para fora | `kneeIn` maior que zero |
| Cabelo em forma de S | correções empilhadas uma em cima da outra | tire todas e comece pelo `path` no meio da mecha |
| Mecha gira em volta do nada | raiz do `path` fora do desenho | ponha o primeiro ponto dentro da mecha |
| Mecha parece borracha | `damping` baixo ou `hz` igual na raiz e na ponta | .5; raiz 3.2, ponta .8 |
| Tudo balança no mesmo ritmo | mesmos números em todas as mechas | varie `hz` uns 10% entre elas |
| Parece um metrônomo | intervalos fixos | sorteie |

## Imagem

| Sintoma | Causa | Conserto |
|---|---|---|
| Contorno branco no fundo escuro | sobra do fundo antigo na borda | `python tools/cut_sheet.py peca.png saida/ --whole` a partir do original com fundo |
| Pontinho perdido na roupa | furinho na textura ou traço que escapou | lupa no estúdio, com fundo de cor forte |
| Sombra ou mancha numa emenda | peça que termina em degradê | peça opaca até a ponta |
| Imagem serrilhada quando pequena | sem versões menores da textura (mipmaps) | já embutido |
| Nada aparece, erro 404 | caminho da imagem errado; maiúsculas contam no servidor | confira o nome |
| Nada aparece, abriu com dois cliques | página em `file://` | `python -m http.server` |
| Número inválido no canto do estúdio | alguma conta deu errado | quase sempre `size` ou `at` faltando numa camada |

## Erros de método

- **Conferir só o começo e o fim.** Tire a folha de quadros do movimento inteiro.
- **Comparar lado a lado.** Sobreponha. O olho perdoa muita coisa lado a lado.
- **Arrumar um lado e não olhar o outro.** Os dois braços quase nunca têm o mesmo defeito.
- **Insistir na conta quando falta desenho.** Se entortou três vezes e ainda está feio, peça o desenho.
- **Mudar dez números de uma vez.** Um de cada vez, com a mesma folha antes e depois.
