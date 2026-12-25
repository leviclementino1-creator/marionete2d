# 05. Movimento: os números que deram vida

Estes valores saíram de tentativa, erro e medição quadro a quadro. São pontos de partida, não leis. Os que já estão no programa aparecem como "embutido".

## Cinco regras

1. **Nada anda sozinho.** Um gesto de braço mexe também o tronco, a cabeça e o olhar. Braço que se mexe num corpo parado parece peça de máquina.
2. **Nada chega junto.** Quadril, tronco, cabeça, braço, cabelo: cada um um pouco depois do anterior.
3. **Nada para seco.** Passa um pouco do ponto, volta e assenta.
4. **Nada se repete igual.** Intervalo fixo vira metrônomo. Sorteie dentro de uma faixa.
5. **Olhe o meio.** Começo e fim quase sempre estão bons. O erro mora nos quadros do meio.

## Molas

`hz` é a rapidez. `damping` é o freio: 1 chega sem passar, .5 balança umas duas vezes.

| Parte | hz | damping |
|---|---|---|
| virar a cabeça | 1.5 | 1 |
| cima e baixo | 1.2 | .8 |
| inclinar a cabeça | .95 | .72 |
| tronco virar | 1 a 1.5 | .95 |
| troca de peso, quadril | .6 | .8 |
| olhos | 6 | .9 |
| sobrancelha | 4 | .7 |
| braço solto: ombro, cotovelo, punho | .85, 1.25, 1.9 | .3 |
| mecha: raiz até ponta | 3.2 até .75 | .5 |
| pano: raiz até ponta | 2.7 até .9 | .4 |

A regra do braço vale para tudo que pende: **quanto mais leve e mais na ponta, mais rápido no braço e mais atrasado no cabelo**.

## Giro da cabeça

- Limite natural: 20 graus para o lado, 11 para cima e para baixo, 8 inclinando. O tronco acompanha com um terço disso.
- Medido em rostos virados 30 graus, em porcentagem da largura do rosto: olho de perto anda 22, olho de longe 11, bochechas 12 a 14, tronco 4, topo da cabeça quase 0, cabelo de trás 8 **no sentido contrário**.
- O lado de longe fica mais estreito. O lado de perto quase não muda.

## Olhar (embutido)

- Olhar pequeno: só os olhos. Olhar grande: os olhos vão antes e a cabeça sai 0,12 a 0,20 s depois. Quando a cabeça chega, os olhos voltam para o centro.
- O corpo só acompanha se a cabeça ficar virada mais de 1 s.
- Cada parada dura de 1 a 4 s. Entre elas, tremidinhas quase invisíveis.
- Falando, olha para a câmera em 72% das vezes. No resto, para cima e para o lado, como quem pensa.

## Piscar (embutido)

Fecha em 0,075 s, segura 0,05, abre em 0,15. Um intervalo sorteado de 1,8 a 5,4 s. Em 18% das vezes pisca duas seguidas. A pálpebra de cima desce quase tudo e a de baixo sobe um pouco. Olho sorrindo entra **dentro** de uma piscada, e ninguém vê a troca.

## Fala

- A boca abre rápido e fecha um pouco mais devagar.
- Não troque de boca todo quadro: só quando o volume muda de faixa (e passaram 0,06 s) ou a cada 0,17 s.
- A mesma boca estica um pouco com o volume. Isso vale mais que ter 20 desenhos.
- A cabeça marca **algumas** sílabas fortes (60%), com pelo menos 0,42 s entre elas. Marcar todas parece pássaro bicando.
- Expressão chega forte e relaxa para uns 65%. Rosto preso em 100% parece máscara.

## Respiração e peso

Respira 0,27 vez por segundo. O peito cresce 1,1% e sobe uns 5 px, e os ombros vão junto. O peso troca de perna a cada 3 a 6 s, com o quadril inclinando ao contrário do tronco.

## Gestos

| Momento | O que acontece |
|---|---|
| 0 a 20% | preparação: o corpo inclina um tiquinho para o lado oposto |
| 20 a 50% | sai devagar e acelera. O ombro puxa, o cotovelo segue, a mão arrasta |
| 50% | instante mais rápido: troca do desenho, em um quadro só |
| 50 a 100% | freia |
| depois | passa uns 3 graus, volta e assenta em 0,4 s |

- Ida de 0,7 a 0,85 s, volta de 0,7 a 0,75 s. Abaixo de meio segundo parece susto.
- Curva da ida: `t³(10 - 15t + 6t²)`. Começa e termina parada, sem tranco.
- Entre ombro, cotovelo e punho, uns 0,06 s de atraso de um para o outro.
- **O braço passa pela frente do corpo, não pelos lados.** Vindo na direção da câmera ele parece mais curto. Encurte o **comprimento**, nunca a grossura.
- Fora isso, nenhum osso abaixo de 85% do tamanho.
- Duas mãos juntas: uma 0,1 s depois da outra.
- Só entortando o braço parado, sem desenho novo, dá para ir até uns 12 graus no ombro e 20 no cotovelo. Mais que isso precisa de desenho.
- Objeto na mão entra por baixo ou pela frente, já junto com a mão.
- Mão que se apoia (cintura, rosto) fica presa ao que toca. O corpo mexe e a mão vai junto.

## Pulo

Altura do corpo no tempo, com 0 parado e positivo para baixo. É a receita de `hopKeys`:

| Tempo | Altura | O que se vê |
|---|---|---|
| 0 | 0 | parado |
| .17 | +62 | agachou: joelho dobra, calcanhar no chão |
| .30 | 0 | esticou: o calcanhar sobe primeiro, a ponta do pé sai por último |
| .45 | -72 | topo |
| .60 | 0 | a ponta do pé toca primeiro |
| .73 | +46 | amortece |
| 1.0 | -4 | sobe um nadinha a mais |
| 1.2 | 0 | parou |

- No ar é uma bola jogada: gravidade constante. Qualquer outra curva parece elevador.
- Em pulos seguidos, uma queda já é o agachamento do próximo. Não pare no meio.
- Visto de frente, joelho dobrado vem para a câmera: a perna encurta e engrossa um pouco. O joelho vai para **dentro**. Para fora vira sapo.
- Quadril, tronco, cabeça, braços e cabelo chegam nessa ordem. Os braços atrasam só um pouco. Aberto demais vira asa.
- A saia abre na descida e fecha na subida.

## Como comparar com uma referência

1. Ponha os quadros lado a lado: `python tools/contact_sheet.py referencia.mp4 folha.png --compare meu.mp4`.
2. Faça o mesmo com o seu, no estúdio, em "Folha de quadros".
3. Compare **sobrepondo**, não lado a lado. O estúdio põe a referência por cima com transparência.
4. Compare uma parte por vez. Em "Mostrar", escolha "só os braços": sem o corpo os erros saltam.
5. Arrumou um lado? Meça o outro também.
6. Veja em câmera lenta e depois com "simular PC lento".

Próximo: [OBS e voz](06-obs-e-voz.md).
