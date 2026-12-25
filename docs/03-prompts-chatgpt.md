# 03. Prompts para o ChatGPT

São os pedidos que funcionaram, sem nada do personagem de origem. Troque o que está entre [COLCHETES]. ([English version](03-prompts-chatgpt.en.md))

Desenhe o **seu** personagem. Não peça "igual ao fulano": além de errado, sai cópia ruim.

## Regras que valem para todos

- **Uma peça por imagem.** Folha com muita coisa sai pequena e borrada.
- **Parta sempre da imagem ORIGINAL**, nunca do resultado anterior. A cada rodada o desenho muda um pouco e a pele fica mais rosada.
- **Diga o que NÃO muda** antes de dizer o que muda.
- **Diga lados pela imagem:** "aponta para a BORDA DIREITA da imagem". "Direita dela" confunde.
- **Fundo de uma cor que não existe na peça.** Magenta #FF00FF costuma ser mais confiável que pedir transparência, que às vezes vem como um xadrez pintado.
- **O pedido que mais funciona:** mande a **sua** pose errada e peça para corrigir só aquilo, no mesmo enquadramento.
- O resultado costuma voltar uns 7% maior ou menor. Confira por cima do original no estúdio antes de cortar.

Bloco para colar no fim de todo pedido de peça (**[FIM]** daqui para baixo):

> Mesmo traço, mesma grossura de contorno, mesmas cores e mesma pintura da referência. Contorno escuro fechado em volta da peça inteira. Fundo magenta liso #FF00FF, sem sombra, sem brilho, sem texto, sem mais nada.

---

## 1. Ficha do personagem

**Quando:** no começo. Tudo sai dela.

> Crie UMA imagem vertical: o design 2D oficial de um personagem original chamado [NOME]. [IDADE APARENTE, CABELO, OLHOS, ROUPA, CORES, UM ACESSÓRIO MARCANTE]. Pose para recorte: corpo inteiro, de frente, cabeça reta, olhando para a câmera, boca fechada com sorriso pequeno, braços soltos e afastados do corpo, pernas um pouco separadas, nada cruzando na frente do rosto nem do tronco, tudo dentro do quadro. Traço limpo de anime, contorno escuro fino e constante, pintura em poucas camadas de cor. Fundo branco liso, sem texto.

**Dá errado:** braço colado no corpo, mecha cruzando o ombro, mão atrás da saia.

> Mesma imagem, mesmo enquadramento. Mude só os braços: afaste os dois do corpo até aparecer fundo entre o braço e a cintura, dos ombros aos dedos. Não mude rosto, cabelo, roupa nem escala.

## 2. Uma camada de cada vez

**Quando:** para cada peça da lista em [02](02-separar-em-camadas.md).

> Edite esta imagem. Preciso de UMA peça isolada para um boneco 2D em camadas: somente [PEÇA]. Mantenha EXATAMENTE a mesma posição, tamanho, ângulo, silhueta e cores. Remova todo o resto. Complete as partes que estavam escondidas atrás de [O QUE COBRIA], como se a peça estivesse sozinha: superfície contínua, sem buracos, sem pedaços de outras peças. [FIM]

**Dá errado:** a peça volta com um buraco no formato do vizinho.

> Na sua última imagem ficou um vazio onde estava [VIZINHO]. Preencha com o mesmo [TECIDO / CABELO / PELE], contínuo. O resto fica exatamente igual, mesmo fundo.

**Rosto vazio:**

> Edite esta imagem. Somente o rosto: pele lisa, sem olhos, sem sobrancelhas, sem nariz, sem boca, sem cabelo. A testa e as laterais, que o cabelo cobria, ficam completas, até um topo de cabeça arredondado. Mesma posição e tamanho. [FIM]

## 3. O cabelo de trás

**Quando:** sempre. É o que aparece quando a cabeça vira.

> Esta é a cabeça do meu personagem. Preciso de UMA peça: somente o CABELO DE TRÁS, a massa que fica atrás da cabeça e do pescoço. Mesmo enquadramento, escala e posição. Ele começa como uma touca arredondada no topo da cabeça, acompanha a largura dela e cai atrás do pescoço até [ALTURA], com as pontas em mechas de tamanhos diferentes. Completamente preenchido, sem buraco no formato do rosto ou do pescoço. Um tom mais escuro que o cabelo da frente, porque está na sombra. [FIM]

**Mechas laterais:**

> Edite esta peça de cabelo. Fique só com as duas mechas ao lado do rosto, exatamente onde estão. Tire a franja e o topo. A ponta de cima de cada mecha, que estava escondida, termina numa raiz estreita e arredondada, subindo até a altura de [PONTO]. [FIM]

## 4. Cabeça em 3/4

**Quando:** para a franja e o nariz virados.

> Edite a imagem. Gire SOMENTE a cabeça uns 20 graus, de modo que o nariz e o olhar apontem para a BORDA DIREITA da imagem, como um giro 3D de verdade do mesmo desenho: mesmas proporções, mesmo rosto, mesmos olhos, mesma franja. O lado de longe fica mais estreito e o de perto mostra um pouco mais da lateral. O cabelo preso à cabeça gira junto. Pescoço, ombros, roupa e fundo ficam idênticos. Mesmo tamanho e enquadramento.

**Dá errado:** vira para o lado contrário, ou só espelha.

> Virou para o lado errado. Comece de novo DESTA imagem original em anexo. O nariz aponta para a BORDA DIREITA da imagem. Não espelhe: [DETALHE A] continua na metade esquerda da cabeça e [DETALHE B] na metade direita.

Depois use o pedido 2 nessa cabeça virada para tirar só a franja (`hair_front.turned`). Para cima e para baixo a conta do programa basta.

## 5. Olhos e bocas

> Folha de peças dos olhos deste personagem, vistos de frente, bem grandes, bem separados. Linha 1: os dois cílios de cima, pretos, com pontas limpas. Linha 2: as duas íris COMPLETAS, ovais inteiras com contorno fechado, nada cortado em cima nem embaixo. Linha 3: os dois brancos dos olhos, formas lisas e cheias, com uma sombra suave no alto. Linha 4: os dois olhos fechados, uma curva para baixo com os cílios. Linha 5: os dois olhos sorrindo, uma curva para cima. Nenhuma pele em volta. [FIM]

> Folha de bocas para este personagem: 3 colunas por 3 linhas, uma boca no centro de cada espaço, todas na mesma escala, de frente. Só a boca: sem rosto, sem pele em volta, sem queixo, sem números, sem linhas de grade. Linha 1, fechadas: sorriso leve, sorriso largo, triste. Linha 2, falando: pequena, média, aberta grande. Linha 3: redonda de "ó", larga e baixa de "i" com dentes, reta. Interior [COR], língua mais clara, dentes numa forma só. [FIM]

**Dá errado:** uma mancha de pele em volta da boca.

> Remova toda a pele em volta das bocas. Fica só o contorno, o interior, a língua e os dentes, direto no fundo magenta.

Corte com `python tools/cut_sheet.py folha.png bocas/ --names mouth_rest mouth_smile mouth_sad ...`.

## 6. Braço parado, em duas peças

**Quando:** a manga é grossa ou tem estampa e você quer o braço cortado no cotovelo. Com manga simples, peça o braço inteiro e reto e pule esta parte.

> Folha de peças do braço do lado [ESQUERDO/DIREITO] da imagem. 2 peças SEPARADAS, com muito espaço vazio entre elas. PEÇA 1: SÓ A PARTE DE CIMA, manga pendurada reta, do ombro ao cotovelo, com o topo do ombro arredondado; no cotovelo termina numa ponta ARREDONDADA e fechada, meio círculo completo com contorno. PEÇA 2: SÓ O ANTEBRAÇO, começando no cotovelo com uma ponta ARREDONDADA grande e fechada, para girar por cima da peça 1 como boneco de papel, depois a manga, o punho e a mão relaxada. A manga tem a MESMA grossura nas duas peças. [FIM]

**Dá errado:** antebraço fino demais (quase sempre).

> Os antebraços saíram finos demais. Use a folha em anexo como base exata: a MESMA grossura da manga de cima, mesmas dobras, mesmo punho e mesma mão. Só mude isso.

## 7. Mãos

> Folha de peças: SOMENTE MÃOS, sem manga, sem punho, sem pulseira. A imagem 1 é o estilo original: mesma pele, mesmo sombreado, mesmo contorno, mesmos dedos. 4 mãos separadas, bem grandes. Todas são do braço que fica do lado [DIREITO] da imagem. Cada mão termina num toco de pulso reto e nu, comprido, para entrar por baixo do punho da manga. MÃO 1: aberta, acenando, palma para a câmera, dedos para cima. MÃO 2: apontando com o indicador. MÃO 3: apoiada na cintura. MÃO 4: relaxada, pendurada. Cinco dedos. [FIM]

**Dedos em camadas** (só se eles vão mexer um a um; na maioria dos casos não compensa):

> Desmonte esta mesma mão em peças, como vista explodida: 1 peça com as costas da mão e o pulso, SEM nenhum dedo, com a borda dos nós arredondada, sem buracos nem tocos; e 5 dedos separados, cada um completo, com a raiz uns 30% mais comprida que o visível e terminando ARREDONDADA, para girar por cima da mão. Mesmo desenho, mesmo ângulo, mesmo tamanho entre as peças. [FIM]

**Conferir o polegar.** Palma para a câmera, dedos para cima: o polegar aponta para o corpo. Costas da mão: aponta para fora. Se veio errado:

> A mão saiu AO CONTRÁRIO. Nesta pose vemos [a PALMA / as COSTAS] da mão, então o polegar fica do lado [ESQUERDO/DIREITO] da imagem, [perto do corpo / longe do corpo]. Refaça só a mão. Mesma manga, mesmo ângulo, mesmo tamanho.

## 8. Gesto: braço inteiro num desenho só

**Quando:** para todo gesto. São dois pedidos: primeiro a pose no personagem, depois a peça.

> A imagem é meu personagem 2D original. Redesenhe no EXATO mesmo enquadramento, escala e posição de cabeça, cabelo, tronco, pernas e do braço do lado [ESQUERDO] da imagem. Mude SOMENTE o braço do lado [DIREITO]: [DESCREVA: cotovelo dobrado perto da cintura, antebraço subindo um pouco para fora, mão aberta na altura do rosto, palma para a câmera, polegar do lado da cabeça]. PROPORÇÃO É O MAIS IMPORTANTE: a manga mantém a mesma grossura, a mão tem o mesmo tamanho da outra e sai de DENTRO do punho, ombro ao cotovelo do mesmo comprimento que cotovelo ao punho. Fundo branco, sem texto.

> Essa é a pose. Agora me dê SOMENTE o braço dessa mesma imagem: a manga completa do ombro ao punho e a mão, no mesmo lugar, mesma escala, mesmo enquadramento. Remova todo o resto. Complete o ombro que estava escondido atrás da gola, arredondado e fechado. Não mude o desenho, a grossura nem a mão. [FIM]

**Dá errado:** colar, laço ou mecha vem junto e aparece em dobro no gesto.

> Remova [ACESSÓRIO] desta peça e complete a manga por baixo. O resto fica exatamente igual.

## 9. Poses-chave: aprender o movimento

**Quando:** antes de animar algo difícil. **Não é para usar os quadros no boneco**, é para medir onde ficam cotovelo e punho em cada momento.

> Folha de animação quadro a quadro deste mesmo personagem, mesmo traço e mesmas roupas. Movimento: [ELE SAI DA POSE PARADA E CRUZA OS BRAÇOS]. 6 quadros em grade 3x2, numerados, todos de frente, mesma escala, mesma posição dos pés, da cabeça até a coxa, fundo cinza claro liso. 1 parado; 2 [COMEÇO]; 3 [MEIO]; 4 [MEIO]; 5 [QUASE]; 6 pose final. Só mudam os braços, as mãos e a reação da roupa. Na pose final as mãos encostam de verdade em [ONDE], sem flutuar. Mostre as dobras no cotovelo e o tecido sendo puxado.

**Dá errado:** a escala muda de quadro para quadro. Meça tudo em relação ao rosto de cada quadro, não em pixels da folha.

## 10. Corrigir proporção a partir da SUA pose

**Quando:** o gesto está estranho e você não sabe por quê. Tire uma imagem do estúdio e mande.

> Este é meu personagem 2D, no MEIO do movimento de [MOVIMENTO]. Os braços estão ERRADOS: [O QUE VOCÊ VÊ: antebraço curto, cotovelo encaixado por cima, ombro fino]. Gere UMA imagem com exatamente o MESMO enquadramento, escala e posição de cabeça, cabelo, tronco e pernas, corrigindo SOMENTE os dois braços e como a roupa liga neles. Proporção humana: ombro ao cotovelo igual a cotovelo ao punho, manga com a mesma grossura nas duas partes, cotovelo dobrado de forma natural, com pregas do lado de dentro. Fundo branco, sem texto.

Ponha a resposta como referência no estúdio (opacidade 50%, "só os braços") e mude `joints` até casar.

**Para entender em vez de redesenhar:**

> A imagem 1 é meu boneco e a imagem 2 é a referência. Não gere imagem. Compare só os braços e liste as diferenças em porcentagem da largura do rosto: grossura da manga, comprimento de cada parte, tamanho da mão, ângulo do cotovelo e do punho.

## 11. Roupa de época, em pedaços

**Quando:** chapéu, casaco, fantasia. Primeiro no personagem inteiro, depois uma peça por vez.

> Edite a imagem 1. Mantenha EXATAMENTE o mesmo enquadramento, posição, escala, rosto, cabelo, cores e traço. Mude só isto: [PEÇA NOVA], que serve no tamanho da cabeça/corpo dele, deixando [FRANJA / ACESSÓRIOS] visíveis. Mesmo estilo. Fundo branco.

Depois, com o pedido 2, separe: a parte da **frente** (acima do cabelo), a de **trás** (o lado de dentro, atrás do cabelo) e o que **balança** (ponta, pompom, franja), com a raiz completa.

**Dá errado:** a peça vem com o pedaço de cabelo que estava embaixo.

> Nesta peça ainda há cabelo. Remova todo o cabelo e complete [A PEÇA] por baixo, até a borda de dentro.
