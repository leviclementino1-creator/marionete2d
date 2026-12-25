# 03. Prompts for ChatGPT

These are the requests that worked for us, with everything about the original character removed. Replace what is inside [BRACKETS]. ([Versão em português](03-prompts-chatgpt.md))

Draw **your own** character. Do not ask for "just like X": it is wrong, and it comes out as a bad copy.

## Rules for all of them

- **One part per image.** Crowded sheets come out small and blurry.
- **Always start from the ORIGINAL image**, never from the last result. Every round drifts a little and the skin gets pinker.
- **Say what must NOT change** before you say what changes.
- **Name sides by the picture:** "points to the RIGHT EDGE of the picture". "Her right" is confusing.
- **Use a background colour that is not in the part.** Flat magenta #FF00FF tends to be more reliable than asking for transparency, which sometimes comes back as a painted checkerboard.
- **The request that works best:** send **your own** wrong pose and ask to correct only that, in the same framing.
- Results usually come back about 7% bigger or smaller. Overlay them on the original in the studio before cutting.

Paste this at the end of every part request (**[END]** from here on):

> Same line art, same outline thickness, same colors and same shading as the reference. Closed dark outline all around the whole part. Perfectly flat pure magenta #FF00FF background, no shadow, no glow, no text, nothing else.

---

## 1. Character sheet

**When:** at the start. Everything comes from it.

> Create ONE vertical image: the official 2D design of an original character called [NAME]. [APPARENT AGE, HAIR, EYES, CLOTHES, COLORS, ONE MEMORABLE ACCESSORY]. Pose made for cutting into parts: full body, front view, head straight, looking at the camera, mouth closed in a small smile, arms relaxed and away from the body, legs slightly apart, nothing crossing in front of the face or the torso, everything inside the frame. Clean anime line art, thin and even dark outline, simple cel shading. Plain white background, no text.

**What goes wrong:** arm glued to the body, a lock of hair crossing the shoulder, a hand behind the skirt.

> Same image, same framing. Change only the arms: move both away from the body until background is visible between arm and waist, from shoulders to fingers. Do not change face, hair, clothes or scale.

## 2. One layer at a time

**When:** for each part of the list in [02 (Portuguese)](02-separar-em-camadas.md).

> Edit this image. I need ONE isolated part for a layered 2D puppet: only the [PART]. Keep EXACTLY the same position, size, angle, silhouette and colors. Remove everything else. Complete the areas that were hidden behind [WHAT COVERED IT], as if the part were alone: one continuous surface, no holes, no bits of other parts. [END]

**What goes wrong:** the part comes back with a hole shaped like its neighbour.

> Your last image has an empty area where the [NEIGHBOUR] was. Fill it with the same [FABRIC / HAIR / SKIN], continuous. Everything else stays exactly the same, same background.

**Blank face:**

> Edit this image. Only the face: smooth skin, no eyes, no eyebrows, no nose, no mouth, no hair. The forehead and the sides that the hair was covering are complete, up to a rounded top of the head. Same position and size. [END]

## 3. Back hair

**When:** always. It is what shows when the head turns.

> This is the head of my character. I need ONE part: only the BACK HAIR, the hair mass behind the head and neck. Same framing, scale and position. It starts as a rounded cap at the top of the head, follows the head width and falls behind the neck down to [HEIGHT], ending in strands of different lengths. Completely filled, no face or neck shaped hole. One tone darker than the front hair, because it is in shadow. [END]

**Side locks:**

> Edit this hair part. Keep only the two locks beside the face, exactly where they are. Remove the bangs and the top. The upper end of each lock, which was hidden, finishes as a narrow rounded root rising up to [POINT]. [END]

## 4. 3/4 head

**When:** for the turned bangs and nose.

> Edit the image. Rotate ONLY the head about 20 degrees so that the nose and gaze point toward the RIGHT EDGE of the picture, as a true 3D turn of the same design: same proportions, same face, same eyes, same bangs. The far side gets narrower and the near side shows a bit more of its side. The hair attached to the head turns with it. Neck, shoulders, clothes and background stay identical. Same size and framing.

**What goes wrong:** it turns the other way, or is just mirrored.

> It turned the wrong way. Start again from THIS attached original image. The nose points toward the RIGHT EDGE of the picture. Do not mirror: [DETAIL A] stays on the left half of the head and [DETAIL B] on the right half.

Then use prompt 2 on that turned head to extract the bangs (`hair_front.turned`). For up and down, the engine's own math is enough.

## 5. Eyes and mouths

> Parts sheet of this character's eyes, front view, very large, far apart. Row 1: the two upper lashes, black, with clean tips. Row 2: the two COMPLETE irises, full ovals with a closed outline, nothing cut off at the top or bottom. Row 3: the two eye whites, smooth full shapes with a soft shadow at the top. Row 4: the two closed eyes, a downward curve with lashes. Row 5: the two smiling eyes, an upward curve. No skin around them. [END]

> Mouth sheet for this character: 3 columns by 3 rows, one mouth centered in each cell, all at the same scale, front view. Only the mouth: no face, no skin around, no chin, no numbers, no grid lines. Row 1, closed: gentle smile, wide smile, sad. Row 2, talking: small, medium, wide open. Row 3: round "oh", wide and low "ee" with teeth, flat. Interior [COLOR], lighter tongue, teeth as one single shape. [END]

**What goes wrong:** a patch of skin around the mouth.

> Remove all the skin around the mouths. Only outline, interior, tongue and teeth remain, directly on the magenta background.

Cut it with `python tools/cut_sheet.py sheet.png mouths/ --names mouth_rest mouth_smile mouth_sad ...`.

## 6. Resting arm in two pieces

**When:** the sleeve is thick or has a print and you want it cut at the elbow. With a simple sleeve, ask for the whole straight arm and skip this.

> Parts sheet of the arm on the [LEFT/RIGHT] side of the picture. 2 SEPARATE pieces with wide empty space between them. PIECE 1: UPPER ARM ONLY, sleeve hanging straight down, shoulder to elbow, rounded shoulder top; at the elbow it ends in a clean ROUNDED closed end, a full half circle with complete outline. PIECE 2: FOREARM ONLY, starting at the elbow with a big clean ROUNDED closed end, so it can rotate over piece 1 like a paper-doll joint, then the sleeve, the cuff and the relaxed hand. The sleeve has the SAME thickness on both pieces. [END]

**What goes wrong:** forearm too thin (almost always).

> The forearms came out too thin. Use the attached sheet as the exact base: the SAME thickness as the upper sleeve, same folds, same cuff, same hand. Change only that.

## 7. Hands

> Parts sheet: HANDS ONLY, no sleeve, no cuff, no bracelet. Image 1 is the original style: same skin, same shading, same outline, same fingers. 4 separate, very large hands. All of them belong to the arm on the [RIGHT] side of the picture. Every hand ends in a long, straight, bare wrist stump, so it can slide under the cuff. HAND 1: open, waving, palm to the camera, fingers up. HAND 2: pointing with the index finger. HAND 3: resting on the hip. HAND 4: relaxed, hanging. Five fingers. [END]

**Fingers in layers** (only if they will move one by one; usually not worth it):

> Take this exact hand apart, exploded view: 1 piece with the back of the hand and wrist WITHOUT any finger, its knuckle side rounded, no holes, no stubs; and 5 separate fingers, each complete, with the root about 30 percent longer than what is visible and ending ROUNDED, so it can rotate over the hand. Same drawing, same angle, same relative size. [END]

**Check the thumb.** Palm to the camera, fingers up: the thumb points toward the body. Back of the hand: it points outward. If it is wrong:

> The hand is REVERSED. In this pose we see the [PALM / BACK] of the hand, so the thumb is on the [LEFT/RIGHT] side of the picture, [near the body / away from the body]. Redraw only the hand. Same sleeve, same angle, same size.

## 8. Gesture: the whole arm in one drawing

**When:** for every gesture. Two requests: first the pose on the character, then the part.

> The image is my original 2D character. Redraw it in the EXACT same framing, scale and position of head, hair, torso, legs and of the arm on the [LEFT] side of the picture. Change ONLY the arm on the [RIGHT] side: [DESCRIBE: elbow bent near the waist, forearm going up and slightly out, open hand at face height, palm to the camera, thumb on the side of the head]. PROPORTION MATTERS MOST: the sleeve keeps the same thickness, the hand is the same size as the other one and comes from INSIDE the cuff, shoulder to elbow is as long as elbow to wrist. White background, no text.

> That is the pose. Now give me ONLY the arm of that same image: the complete sleeve from shoulder to cuff and the hand, in the same place, same scale, same framing. Remove everything else. Complete the shoulder that was hidden behind the collar, rounded and closed. Do not change the drawing, the thickness or the hand. [END]

**What goes wrong:** a necklace, ribbon or lock of hair comes along and shows up twice during the gesture.

> Remove the [ACCESSORY] from this part and complete the sleeve under it. Everything else stays exactly the same.

## 9. Key poses: learning the motion

**When:** before animating something difficult. **Do not put these frames in the puppet**; use them to measure where elbow and wrist are at each moment.

> Frame by frame animation sheet of this same character, same line art, same clothes. Motion: [FROM THE RESTING POSE TO CROSSED ARMS]. 6 frames in a 3x2 grid, numbered, all in front view, same scale, same foot position, from head to thighs, plain light gray background. 1 resting; 2 [START]; 3 [MIDDLE]; 4 [MIDDLE]; 5 [ALMOST]; 6 final pose. Only the arms, the hands and the reaction of the clothes change. In the final pose the hands really touch [WHERE], not floating. Show the folds at the elbow and the fabric being pulled.

**What goes wrong:** the scale changes between frames. Measure everything against the face of each frame, not in sheet pixels.

## 10. Fix the proportion using YOUR pose

**When:** the gesture looks off and you do not know why. Take a picture from the studio and send it.

> This is my 2D character, in the MIDDLE of [MOTION]. The arms are WRONG: [WHAT YOU SEE: short forearm, elbow stuck on top, thin shoulder]. Make ONE image with exactly the SAME framing, scale and position of head, hair, torso and legs, correcting ONLY the two arms and how the clothes connect to them. Human proportion: shoulder to elbow equals elbow to wrist, same sleeve thickness on both parts, naturally bent elbow with folds on the inner side. White background, no text.

Load the answer as the reference in the studio (50% opacity, "só os braços", arms only) and change `joints` until they match.

**To understand instead of redrawing:**

> Image 1 is my puppet and image 2 is the reference. Do not generate an image. Compare only the arms and list the differences as a percentage of the face width: sleeve thickness, length of each part, hand size, elbow and wrist angle.

## 11. Seasonal outfit, in pieces

**When:** a hat, a coat, a costume. First on the whole character, then one part at a time.

> Edit image 1. Keep EXACTLY the same framing, position, scale, face, hair, colors and line art. Change only this: [NEW ITEM], fitting the character's head/body size, leaving [BANGS / ACCESSORIES] visible. Same style. White background.

Then use prompt 2 to separate: the **front** (over the hair), the **back** (the inside, behind the hair) and whatever **swings** (tip, pompom, tassel), with its complete root.

**What goes wrong:** the part brings along the hair that was under it.

> There is still hair in this part. Remove all the hair and complete the [ITEM] underneath, up to its inner edge.
