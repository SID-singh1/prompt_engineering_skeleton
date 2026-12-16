# Video, way 3: other AI video tools

## Which tool

Ranked for this job (small text that must stay readable, sound wanted). These
details come mostly from third-party reviews that disagree, so check clip length,
frame options and free credits in each tool before you spend credits.

| Tool | Sound with the clip | Use these prompts |
|---|---|---|
| **Gemini Omni** (gemini.google.com; needs a Google AI plan) | Yes (Google's docs) | `GEMINI_OMNI_10S.md`, 10 s |
| **Kling 3** (klingai.com) | Yes, per most reviews | 10 s prompts; 5 s shots if you get 5 s |
| **Seedance 2** (Dreamina, CapCut) | Reviews conflict: test one clip | 10 s prompts; 5 s shots if you get 5 s |
| Hailuo (MiniMax) | Reviews vary | the 5 s shots below |
| Luma Dream Machine, Runway, Pika, Wan | No, per review tables | the 5 s shots below; delete the `Sound:` line |

Whatever the tool, ask for the interface's sounds only (clicks, whooshes), never
music: clips generated one by one bring different songs that jump at every cut.
One music track goes over the whole video at the end.

## 5-second shots

Some tools and most free tiers make **5-second** clips, so the same story as
`GEMINI_OMNI_10S.md` is split here into **ten 5-second shots** (1A, 1B,
2A …). If your tool does 10 s with a first and last frame, use the Gemini
guide's prompts as they are.

## Settings for every shot

- Mode: **image-to-video**. Upload the shot's start frame. If the tool has
  an **end frame / keyframe** option, add the end frame too.
- 16:9, 1080p if free, otherwise 720p. 5 s.
- Motion / creativity slider: **low**. Camera: **static** or "slow push in".
- Sound: **on** if the tool has it, and add the shot's `Sound:` line to the
  prompt; otherwise off (you add the sounds when you compile).
- **Negative prompt** box, if there is one:
  `warped text, garbled letters, morphing UI, flicker, extra buttons, new UI elements, hands, people, mouse cursor, camera shake, watermark, subtitles, logos`
- Add this to the end of every prompt (for tools with no negative box, it
  does the same job):

```
Keep all on-screen text exactly as in the image, sharp and unchanged. No people, no hands, no cursor, no new UI. Static camera, calm smooth motion, dark-theme screen capture. No music, no voice.
```

**30-second cut:** shots 1A, 1B, 3A, 3B, 4A, 4B and 5A. Trim about 1 s off 1A,
3A and 4A (never the B shots, which hold the result) and use 3 s of 5A. The full
ten shots make 50 s.

## The ten shots

Frames are in this folder (1920×1080). "→" means "add as end frame if the
tool allows".

| Shot | Time | Start frame | End frame |
|---|---|---|---|
| 1A | 0-5 s | `frame-1-rough-draft.png` | — |
| 1B | 5-10 s | `frame-1-rough-draft.png` | → `frame-2-rewrite-card.png` |
| 2A | 10-15 s | `frame-2-rewrite-card.png` | — |
| 2B | 15-20 s | `frame-2-rewrite-card.png` | → `frame-2b-replaced.png` |
| 3A | 20-25 s | `frame-3-context-retry.png` | — |
| 3B | 25-30 s | `frame-3-context-retry.png` | → `frame-3b-retried.png` |
| 4A | 30-35 s | `frame-4-save-selection.png` | — |
| 4B | 35-40 s | `frame-5-slash-insert.png` | — |
| 5A | 40-45 s | `frame-6-end-card.png` | — |
| 5B | 45-50 s | optional: hold or slow-mo 5A | — |

**1A** (rough draft, waiting)
```
A dark AI chat app. A rough message sits in the message box at the bottom. Very slow push-in toward the message box. A text cursor blinks at the end of the message. A soft mint glow pulses once around the small "Improve" pill button in the bottom-right corner.
Sound: near silence, with one tiny soft tick as the glow pulses.
```

**1B** (the click, the card appears)
```
A dark AI chat app. The small "Improve" pill in the bottom-right corner flashes mint green once as if clicked. A dark rounded card slides up from just above the message box and settles, and a paragraph of clear text fades in inside it, line by line. Static camera.
Sound: [1s] one soft mouse click; [1.5s] a light airy whoosh as the card slides up.
```

**2A** (other styles)
```
A dark rewrite card above a chat message box. The "Shorter" and "Open-ended" buttons each pulse softly once, left to right, then the green "Replace draft" button glows gently. Very slow push-in on the card. No other motion.
Sound: near silence, two tiny soft ticks as the buttons pulse.
```

**2B** (replaced)
```
The green "Replace draft" button flashes once. The dark card fades and sinks away downward, and its text flows into the message box at the bottom, which grows to three lines. A small dark pill reading "Replaced" with an "Undo" button fades in at the bottom right. Static camera.
Sound: [0.5s] one soft mouse click; [1s] a short soft swish; [3s] a tiny gentle pop.
```

**3A** (the context list)
```
Slow push-in on the list inside the dark card: one row active, two rows dimmed and struck through. The mint "Retry without them" button glows softly and pulses once. Everything else still.
Sound: near silence, one tiny soft tick as the button pulses.
```

**3B** (retry)
```
The mint "Retry without them" button flashes as if clicked. A soft shimmer sweeps across the card's text while it refreshes, and the struck-through rows fold away, leaving one row. The card settles. Static camera.
Sound: [0.5s] one soft mouse click; [1s] a light airy whoosh as the card refreshes.
```

**4A** (save a selection)
```
A dark chat page. A paragraph of the AI's answer is highlighted in blue, with a small dark "+ Save as context" pill below it. The pill scales up gently and flashes mint green once, then the blue highlight fades away. Very slight camera drift to the right.
Sound: [1s] one soft mouse click and a tiny gentle pop.
```

**4B** (// at the cursor)
```
A dark chat app. A small dark list above the message box rises slightly into place and its single row, "Code review template", gets a soft highlight. A text cursor blinks after "//rev" in the message box. Slow push-in toward the message box.
Sound: a tiny gentle pop as the list rises, then quiet typing of two letters.
```

**5A** (end card)
```
A minimal dark end card with a gradient app icon, a white plus inside a white ring. A thin point of mint light travels once around the white ring with a short comet tail and fades. A soft glow breathes once behind the icon. Extremely slow push-in. The words below stay perfectly still and sharp.
Sound: a single warm, soft three-note chime with a gentle reverb tail.
```

## One-shot text-to-video prompt

For a quick 10-15 s teaser (social posts), or any tool without image input.
It will draw its own interface, so don't use it for the store video, which
must show the real product.

```
A 15-second, 16:9 product teaser for a browser extension that turns rough prompts into clear ones inside AI chat apps. A dark, minimal chat interface on a laptop screen, near-black background, light grey text, mint green accent (#50C8A8). Single continuous shot, slow push-in, no people, no hands.
[0-4s] A messy one-line question sits in the chat's message box. A small mint circle-plus button in the bottom-right corner glows.
[4-5s] The button flashes as if clicked.
[5-11s] A sleek dark card slides up above the message box and a clear, well-structured paragraph fades in inside it, line by line. A green button on the card glows.
[11-15s] The paragraph flows down into the message box, replacing the messy question. The camera settles. Calm, premium, soft ambient light, shallow depth of field.
No readable brand names, no logos, no dialogue.
```

## Compiling

Put the ten shots in order, hard cuts or 0.2 s dissolves. Use the same
captions, music and voice-over as `GEMINI_OMNI_10S.md` → Compiling (each
caption pair spans an A and a B shot). Where text warps, lay the real frame
over the first and last half-second of the shot.
