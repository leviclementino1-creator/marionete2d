# 06. OBS e voz

## Pôr no OBS

1. Na pasta do projeto, deixe rodando: `python -m http.server 8000`
2. No OBS: Fontes, "+", **Navegador**.
3. URL: `http://localhost:8000/overlay.html?character=example/character.json`
4. Largura 1080, altura 1920 (ou o tamanho que quiser). O fundo já é transparente.

Abrir o arquivo com dois cliques (`file://`) não funciona: o navegador não deixa uma página dessas ler os outros arquivos.

### Opções do endereço

Junte com `&`.

| Opção | Exemplo | Efeito |
|---|---|---|
| `character` | `meu/character.json` | qual personagem |
| `zoom`, `cx`, `cy` | `zoom=2&cx=700&cy=520` | aproxima, com o centro nesse ponto do desenho |
| `crop` | `crop=300,0,800,1000` | mostra só esse retângulo (x, y, largura, altura) |
| `bg` | `bg=00b140` | cor de fundo. Sem isso, transparente |
| `audio` | `mic`, `ws://localhost:9000`, `fala.mp3` | de onde vem a voz |
| `gain` | `gain=1.5` | aumenta a sensibilidade |
| `fps` | `fps=30` | limita os quadros por segundo |
| `expression` | `expression=happy` | rosto inicial |

## De onde vem a voz

### Microfone

`&audio=mic`. No navegador comum ele pede permissão. **Dentro do OBS a fonte de navegador normalmente não consegue pedir**, então o microfone ali costuma falhar. Duas saídas:

- abrir a página no Chrome ou no Edge e capturar essa janela no OBS (com `bg=00b140` e filtro de chroma key);
- mandar o volume de outro programa pelo WebSocket, abaixo. É o caminho mais firme.

O programa aprende sozinho o que é silêncio e o que é voz alta. Leva uns segundos no começo.

### Um bot ou um programa seu (WebSocket)

O seu programa é o servidor. A página conecta nele e reconecta sozinha se ele cair. Cada mensagem é um JSON, e todos os campos são opcionais:

```json
{ "level": 0.6, "tone": 0.4, "expression": "happy", "gesture": "wave", "hold": 2, "hop": 1, "look": [0.5, 0.2] }
```

- `level`: volume de 0 a 1. Mande de 20 a 60 vezes por segundo. Sem novidade por 0,4 s, a boca fecha.
- `tone`: 0 som fechado ("ó"), 1 som aberto ("i"). Pode faltar.
- `gesture: null` abaixa os braços. `look: null` devolve os olhos à vida própria.

Se a fala já está pronta num arquivo, mande a curva inteira de uma vez, na hora em que o som começa a tocar:

```json
{ "levels": [0, 0.2, 0.7, 0.5, 0.1], "stepMs": 20 }
```

Exemplo em Python (precisa de `pip install websockets`):

```python
import asyncio, json, math, websockets

async def talk(socket):
    await socket.send(json.dumps({"expression": "happy", "gesture": "wave"}))
    for i in range(300):
        await socket.send(json.dumps({"level": abs(math.sin(i * .35)) * .8}))
        await asyncio.sleep(.03)

async def main():
    async with websockets.serve(talk, "localhost", 9000):
        await asyncio.Future()

asyncio.run(main())
```

No OBS: `...overlay.html?audio=ws://localhost:9000`.

Deixe o servidor em `localhost`. Aberto para a rede, qualquer um nela comanda o seu personagem.

### Dentro da sua página

```js
frame.contentWindow.postMessage({ marionete: { level: .6, gesture: 'wave' } }, '*');
```

Ou direto: `lipsync.fromElement(puppet, document.querySelector('audio'))`.

## Boca atrasada ou adiantada

O som que o público ouve passa pela placa de som e pelo OBS, e isso leva tempo. Se a boca vem antes, atrase o envio de `level`, não o som. Grave 10 segundos no OBS, olhe um "pá" quadro a quadro e ajuste. Até uns 0,08 s ninguém nota.

## Peso no computador

Com o Novelo em 1080 x 1920 medimos perto de 1,5 ms por quadro num PC com placa boa. Para 60 quadros por segundo há 16 ms disponíveis. O canto do estúdio mostra o número do seu.

Se pesar: `fps=30`, `mesh` maior nas camadas grandes, PNG no tamanho em que aparece.

Próximo: [erros comuns](07-erros-comuns.md).
