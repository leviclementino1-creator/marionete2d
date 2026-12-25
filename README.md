# marionete2d

**Um boneco 2D que respira, olha, fala, acena e pula no navegador, feito com desenhos separados em camadas.** Para VTuber, personagem de live, mascote ou bot com voz. Sem instalar nada além do Python, sem etapa de compilação e sem dependências.

[![O Novelo se monta camada por camada, vira a cabeça, acena, fala, pula e põe as mãos na cintura](docs/novelo.gif)](docs/novelo.mp4)

[Ver o vídeo em qualidade cheia](docs/novelo.mp4)

*Novelo, o exemplo que vem junto. A arte dele é livre (CC0). [English](README.en.md)*

## Ver funcionando

1. Baixe esta pasta.
2. Dentro dela, rode `python -m http.server 8000`
3. Abra http://localhost:8000/studio/

O estúdio tem um botão para cada gesto e expressão, controles para mexer em tudo, câmera lenta e lupa.

## O que ele faz

- Vira a cabeça com sensação de 3D e troca para o desenho 3/4 no meio do giro.
- Cabelo, cachecol e saia balançam e não explodem nem em PC lento.
- Pisca, mexe os olhos, muda de expressão e faz a boca pelo volume da voz.
- Gestos com o braço inteiro redesenhado. A troca não aparece.
- Tem vida própria quando ninguém manda: respira, troca o peso de perna, olha em volta.
- Pula com o pé preso no chão até a perna esticar.
- A voz vem do microfone, de um arquivo ou de outro programa (WebSocket).
- Entra no OBS com fundo transparente.

## Faça o seu

1. **Desenhe em camadas.** Você mesmo, um artista ou o ChatGPT. Leia [como separar](docs/02-separar-em-camadas.md) e os [prompts](docs/03-prompts-chatgpt.md).
2. **Monte.** `python tools/build_character.py camadas/ meu/` escreve o primeiro `character.json`.
3. **Confira.** `python tools/check_character.py meu/character.json` aponta os problemas em português.
4. **Ajuste** no [estúdio](studio/index.html), abrindo a pasta `meu/`.
5. **Use** no OBS: `overlay.html?character=meu/character.json`

As ferramentas foram testadas com Python 3.11 e precisam de `pip install pillow numpy`.

## No seu código

```js
import { Puppet } from './engine/index.js';

const p = await Puppet.load(canvas, 'example/character.json');
p.run();
p.gesture('wave');
p.expression('happy');
p.speak(.6);        // volume de 0 a 1, várias vezes por segundo
p.hop(2);
```

## Documentação

1. [Como funciona](docs/01-como-funciona.md)
2. [Separar em camadas](docs/02-separar-em-camadas.md)
3. [Prompts para o ChatGPT](docs/03-prompts-chatgpt.md) ([in English](docs/03-prompts-chatgpt.en.md))
4. [O character.json](docs/04-character-json.md)
5. [Movimento: os números](docs/05-movimento.md)
6. [OBS e voz](docs/06-obs-e-voz.md)
7. [Erros comuns](docs/07-erros-comuns.md)

## O que ele não é

- **Não é Live2D** e não abre arquivos `.moc3` ou `.model3.json`.
- **Não desenha por você.** A arte precisa estar separada em camadas, com o que fica escondido também pintado. Essa é a parte trabalhosa.
- **Não segue o seu rosto pela webcam.** Os controles existem (`p.set('yaw', .4)`), falta quem ligue um rastreador neles.
- A cabeça vira até uns 20 graus. Perfil e costas não existem.
- Cada gesto novo precisa de um desenho novo do braço.
- A boca segue volume e tom, não lê fonemas.
- O ajuste fino é no JSON, à mão. O estúdio mostra, mas não salva.

## Participar

`node --test tests/` precisa passar (testado com Node 24). Mexeu em movimento? Mande a folha de quadros de antes e a de depois. Não envie arte de personagem que não é seu.

## Licença

Código: [MIT](LICENSE). Arte do Novelo: [CC0](example/ART-LICENSE.md). O seu personagem é seu.
