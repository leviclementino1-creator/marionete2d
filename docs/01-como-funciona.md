# 01. Como funciona

A ideia é a de uma marionete de papel: cada parte do corpo é um desenho separado, e o programa entorta, gira e troca esses desenhos 60 vezes por segundo. Não existe modelo 3D. Tudo que parece 3D é desenho bem recortado e um pouco de conta.

## O caminho de um quadro

1. **Intenção.** O "diretor" (`engine/director.js`) decide para onde olhar, quando trocar o peso de perna, quando balançar a cabeça na fala. Se você mandou algo (`lookAt`, `gesture`...), a sua ordem ganha.
2. **Molas.** Nenhum valor pula direto. Cada controle (virar, inclinar, olhos) é uma mola que corre atrás da intenção. É a mola que dá peso.
3. **Ossos.** Quadril, tronco, pescoço, cabeça, braços e pernas. Um osso é só um ponto (a junta) que sabe girar.
4. **Mechas e panos.** Cabelo, cachecol e saia são correntes de pontos. A raiz obedece, a ponta atrasa.
5. **Malha.** Cada desenho é coberto por uma grade de triângulos. Mexer nos cantos dos triângulos entorta o desenho sem rasgar.
6. **Pintura.** As camadas são pintadas de trás para a frente pela placa de vídeo (WebGL2).

## Quem faz o quê

| Arquivo em `engine/` | Trabalho |
|---|---|
| `math.js` | curvas e continhas |
| `spring.js` | molas e mechas |
| `turn.js` | giro da cabeça |
| `skeleton.js` | ossos e dobra das juntas |
| `mesh.js` | grade de triângulos e formato das pálpebras |
| `arm.js` | braço solto e gestos |
| `face.js` | piscar, boca, sobrancelha, expressão |
| `director.js` | vida própria e pulo |
| `rig.js` | junta tudo, sem depender do navegador |
| `render.js` | desenha na tela |
| `lipsync.js` | de onde vem a voz |
| `puppet.js` | carrega e recebe as ordens |

Nada ali conhece um personagem. Tudo que é de um personagem está no `character.json` dele.

## Os cinco truques que fazem diferença

**1. A cabeça vira por profundidade.** Imagine o rosto como uma bola mole. O nariz está mais perto da câmera, então anda mais quando ela vira. O cabelo de trás está mais longe, então anda menos, e para o outro lado. Cada camada tem um número, `depth`, que diz a distância. Funciona até uns 20 graus. Depois disso a bola denuncia o truque.

**2. O desenho 3/4 entra no meio do giro.** A franja vista de lado é outro desenho. Ele entra por dissolução, mas os dois passam pela **mesma deformação**, então coincidem e não aparece fantasma. A dissolução acontece no tempo (0,16 s) e não pelo ângulo. Se fosse pelo ângulo, uma cabeça parada no meio do caminho mostraria os dois desenhos para sempre.

**3. Gesto é um desenho só.** Ombro, manga, mão e objeto vêm num desenho único, já na pose. O braço parado viaja até perto da pose, e no instante mais rápido do movimento o programa troca um pelo outro, de uma vez. A troca não aparece porque os dois desenhos estão vestidos no **mesmo esqueleto**: mesmo ombro, mesmo cotovelo, mesmo punho.

**4. O pé é dono do chão.** Quando o corpo desce, quem encurta é a perna. O pé só sai do chão quando a perna já esticou inteira: primeiro o calcanhar, por último a ponta.

**5. O relógio é fixo.** As molas rodam sempre em passos de 1/240 de segundo. Num PC lento o programa dá mais passos por quadro, nunca um passo maior. Passo grande faz mola explodir, e aí o olho some ou o cabelo voa.

## Usando no seu código

```js
import { Puppet, lipsync } from './engine/index.js';

const p = await Puppet.load(document.querySelector('canvas'), 'example/character.json');
p.run();                              // liga; p.stop() desliga

p.lookAt(.5, .2);                     // -1..1: direita da tela, um pouco para cima. lookAt(null) solta
p.expression('happy');
p.gesture('wave');                    // {hold: Infinity} segura até p.gesture(null)
p.hop(2);
p.speak(.7);                          // volume de 0 a 1; chame várias vezes por segundo
p.set('roll', .5);                    // segura um controle; p.set('roll', null) solta
await lipsync.fromMicrophone(p);      // ou fromElement, fromFile, fromMessages, fromSocket
```

Para mandar no relógio você mesmo (gravar vídeo, teste), não chame `run()`. Use `p.step(1 / 30); p.draw();`.

Próximo: [separar o desenho em camadas](02-separar-em-camadas.md).
