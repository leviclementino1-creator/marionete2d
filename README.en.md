# marionete2d

**A 2D puppet that breathes, looks around, talks, waves and hops in the browser, made of layered drawings.** For VTubers, stream characters, mascots or talking bots. Nothing to install besides Python, no build step, no dependencies.

[![Novelo is built layer by layer, turns its head, waves, talks, hops and puts its hands on its hips](docs/novelo.gif)](docs/novelo.mp4)

[Watch the full-quality video](docs/novelo.mp4)

*Novelo, the bundled example. Its art is free (CC0). [Português](README.md)*

## See it move

1. Download this folder.
2. Inside it, run `python -m http.server 8000`
3. Open http://localhost:8000/studio/

The studio (in Portuguese) has a button for each gesture and expression, sliders for everything, slow motion and a seam magnifier.

## What it does

- Turns the head with a 3D feel and dissolves to a 3/4 drawing halfway through.
- Hair, scarf and skirt swing, and do not explode on a slow computer.
- Blinks, moves the eyes, changes expression, and shapes the mouth from the loudness of the voice.
- Gestures use a redrawn whole arm. You do not see the swap.
- Lives on its own when nobody commands it: breathes, shifts its weight, looks around.
- Hops with the feet planted until the legs are straight.
- Voice from the microphone, a file, or another program (WebSocket).
- Goes into OBS with a transparent background.

## Make yours

1. **Draw in layers.** Yourself, an artist, or ChatGPT with our [prompts](docs/03-prompts-chatgpt.en.md). Every PNG has the same canvas size and is named by its role; the list is in [docs/02](docs/02-separar-em-camadas.md) (Portuguese).
2. **Build.** `python tools/build_character.py layers/ mine/` writes a first `character.json`.
3. **Check.** `python tools/check_character.py mine/character.json` lists the problems (messages in Portuguese).
4. **Tune** it in the [studio](studio/index.html) by opening the `mine/` folder.
5. **Use** it in OBS: `overlay.html?character=mine/character.json`

The tools were tested with Python 3.11 and need `pip install pillow numpy`.

## In your code

```js
import { Puppet } from './engine/index.js';

const p = await Puppet.load(canvas, 'example/character.json');
p.run();
p.gesture('wave');
p.expression('happy');
p.speak(.6);        // loudness 0 to 1, many times per second
p.hop(2);
```

WebSocket and `postMessage` take plain JSON: `{"level": 0.6, "expression": "happy", "gesture": "wave", "hop": 1, "look": [0.5, 0.2]}`. Every field is optional.

## What it is not

- **Not Live2D**, and it does not open `.moc3` or `.model3.json` files.
- **It does not draw for you.** The art must be split into layers, with the hidden areas painted too. That is the hard part.
- **No webcam face tracking.** The controls are there (`p.set('yaw', .4)`), but nobody has plugged a tracker into them yet.
- The head turns up to about 20 degrees. No profile, no back view.
- Each new gesture needs a new drawing of the arm.
- The mouth follows loudness and tone; it does not read phonemes.
- Fine tuning is done by hand in the JSON. The studio shows, but does not save.

Most of the documentation is in Portuguese. Translations are welcome.

## Contributing

`node --test tests/` must pass (tested with Node 24). Touching motion? Send the contact sheets from before and after. Please do not send art of characters that are not yours.

## License

Code: [MIT](LICENSE). Novelo's art: [CC0](example/ART-LICENSE.md). Your character is yours.
