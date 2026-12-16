# SayLess: the videos

## The promo set

Three videos for three places, all in `remotion/out/` and all edited in
`remotion/src/Promo.tsx` from the same real recordings of the extension.

| Video | File | Shape, length | Use it for |
|---|---|---|---|
| **Store film** | `sayless-store.mp4` | 16:9, 1920×1080, 31 s | Chrome Web Store (upload to YouTube, paste the link), the homepage, Product Hunt, a pinned post |
| **Vertical** | `sayless-vertical.mp4` | 9:16, 1080×1920, 16 s | Instagram Reels, YouTube Shorts, TikTok, Stories |
| **Square loop** | `sayless-square.mp4`, `.gif` | 1:1, 1080×1080, 9 s | X, LinkedIn and Reddit posts, the Product Hunt gallery; the GIF for the README or an email |

**Store film:** a hook (a rough draft gets struck out, then "You mumble. We do
the heavy lifting."),
then four numbered parts, each with a headline beside a floating browser
window whose camera follows the action: 01 Rewrite (type, press ⊕, the
rewrite streams in, Replace draft), 02 Styles (Shorter, Open-ended, every
version kept), 03 Context (leave saved prompts out, retry), 04 Library (save
a selection, bring a prompt back with `//`). It ends on the logo, the tagline, "Add to
Chrome, free" and the five sites. Everything is in SayLess's "sticker on
paper" look (`docs/brand/README.md`): paper, ink outlines, lime highlighter,
Bricolage Grotesque, loaded from Google Fonts by `src/fonts.tsx`.

**Vertical:** starts on the action, with big headlines that change as it
happens: "Type it rough." → "Click once." → "Get a clear prompt." →
"Replace. Send." → "Saved prompts, one // away." → the logo and "Free on the
Chrome Web Store". Everything that matters sits clear of the top and bottom
strips the apps cover with their own buttons.

**Square loop:** "You mumble. We lift." over the one moment that sells it: a
rough draft, one click, a clear prompt, replaced. It fades through the backdrop at both ends, so it
loops.

What is real and what is not: every interface shot is the real extension
(4.14.0 `content.js`) recorded in real time, then sped up 1.2-1.9x and
framed. It runs on the repo's test chat page, so no chat site's branding
appears, and the server and AI provider are faked, so the rewrites are the
harness's own sample texts, not live model output.

### Posting

- **Chrome Web Store:** upload the store film to YouTube as Public, then
  paste the link in Store listing → Video.
- **Reels / Shorts / TikTok:** upload the vertical as it is. The apps can
  swap in a trending sound; the video's own sound is quiet enough to sit
  under one.
- **X / LinkedIn / Reddit:** the square loop autoplays muted in feeds, and it
  reads without sound. Put the store link in the post, not the video.
- Captions to start from:
  - "You mumble. We do the heavy lifting. SayLess turns half a thought into
    a clear prompt, right inside ChatGPT, Claude, Gemini, Perplexity and
    Grok. Free for Chrome."
  - "Type it rough. Click once. Send a clear prompt."
  - "Stop retyping your best prompts. Save them once, type // to bring them
    back in any AI chat."

### Rebuild after a UI change

Needs Python with Playwright, Chrome, Node, and ffmpeg (on PATH, or
`pip install imageio-ffmpeg`).

```bash
python docs/store/video/record_promo.py
```

```bash
cd docs/store/video/remotion && npm install && python make_sounds.py && python render.py
```

`record_promo.py` records six scenes at 2x into `remotion/public/rec/`, with
`meta.json`: each scene's cues (card open, rewrite ready, ...), the boxes of
the composer, pill and card, and the time of every click and keystroke. The
edit's camera and sounds read that file, so a re-recording keeps them in
step. `python render.py Vertical` renders one video; `npm run studio`
previews. Headlines, pacing and camera moves are at the top of `Promo.tsx`.

### Music

The promo set uses a light 100 BPM beat that `make_sounds.py` synthesises
(nothing to license): `beat-music.wav` (pad, plucked arpeggio, bass) and
`beat-drums.wav` (soft kick, snap, hat), so the drums can sit out the hook
and the outro. To use a real track instead, put it in
`remotion/public/audio/`, name it in `MUSIC` at the top of `Promo.tsx`, set
`DRUMS` to `null`, and render again. Where to find tracks: see **Sound**
below.

## Earlier cuts

**The plain cut:** `remotion/out/sayless-30s.mp4`, 29 s, 1920×1080, 30 fps,
with sound (see **Sound** below). Every interface shot is the real extension (4.13.0 `content.js`
on the repo's test chat page, with the server and AI provider faked), recorded
in real time and then framed, sped up slightly and captioned in code.

| Time | Shows | Caption |
|---|---|---|
| 0:00-0:10 | A rough draft typed, Improve clicked, the rewrite streams in, Replace draft | You know what you mean. → One click. A clear prompt. |
| 0:10-0:17 | The context list: two saved prompts left out, Retry without them, the new rewrite (2 of 2) | See what shaped it. Leave out what doesn't fit. |
| 0:17-0:25 | Part of an answer selected and saved as context; `//rev` typed; the saved prompt inserted | Save what matters. → Bring it back anywhere with // |
| 0:25-0:29 | End card: logo, "Better prompts, one click.", the five sites | |

**Second video, the showcase cut:** `remotion/out/sayless-showcase.mp4`,
~27 s, 1920×1080, with sound (`remotion/src/Showcase.tsx`). It uses the same
real recordings, played in a floating, tilted browser window on a moving
gradient, with big headlines beside it. It opens on a hook ("You know what you
mean. The AI doesn't always."), then Rewrite, Context and Library, and ends on
an "Add to Chrome, free" outro. Good for the homepage and social posts, or as
the store video if you prefer it.

## Ways to make it, compared

| Tool | Kind | Verdict for this video |
|---|---|---|
| **Remotion** (used) | Video as React code; renders with headless Chrome | **Best fit.** A UI product video is web pages, and Remotion is a web page per frame: real recordings, exact captions, camera moves, and a rebuild in one command after a UI change. AI coding tools write it well because it is ordinary React. Check its licence terms at remotion.dev for your situation; I couldn't confirm them from Remotion's own pages. |
| **Playwright + ffmpeg** (used for the footage) | Browser automation, screen recording | Records the real extension in real time; the footage under the edit. Alone it gives raw clips with no captions or framing. |
| Motion Canvas | TypeScript animation library with an editor | Good for animated explainers drawn from shapes; weaker at editing recorded footage. Worth trying for a stylised, fully animated version. |
| HyperFrames, Revideo | HTML/React-to-video, Remotion-like | Newer alternatives; same approach, smaller ecosystems. |
| Manim | Python maths animation | Not a fit: built for equations and graphs. |
| Gemini Omni (`GEMINI_OMNI_10S.md`) | AI image-to-video, 10 s clips | Pretty camera motion, but it redraws the interface, so small text can warp and the result may not match the product exactly. Fine for social teasers; risky for the store. |
| Kling, Hailuo, Luma, Pika, Runway, Wan (`OTHER_TOOLS.md`) | AI image-to-video; clip lengths and sound vary | Same trade-off as Omni. |

The store's own rule is that the video must show what the extension does,
so real footage (way 1) is the safe choice for the listing. Use the AI
tools for social posts if you like.

## Rebuilding the earlier cuts

Needs Python with Playwright, Chrome, ffmpeg and Node.

```bash
python docs/store/video/record_scenes.py
```

```bash
cd docs/store/video/remotion && npm install && python make_sounds.py && python render.py PromptMemory Showcase
```

`record_scenes.py` re-records the three scenes into `remotion/public/scenes/`;
`render.py` writes `remotion/out/sayless-30s.mp4` and the showcase. To change
captions, pacing or the camera, edit `remotion/src/Video.tsx` (each scene
has a playback rate, a length in frames, camera keyframes and captions) and
preview live with `npm run studio`.

## Sound

**What's in it now:** sounds made by `remotion/make_sounds.py`. They're
synthesised, so there's nothing to license:

| Sound | Where | Volume |
|---|---|---|
| Soft click | Every real click in the recording (Improve, Replace draft, Use/Don't use, Retry, Save as context, Enter) | medium |
| Key tick | Every keystroke, very quiet | low |
| Airy whoosh | The card sliding up; the card refreshing after Retry | low |
| Gentle pop | The "Saved to your library" toast; the `//` list rising | low |
| Three-note chime | The end card, as the logo lands | medium |
| Music bed (`pad.wav`) | Under everything: soft Cmaj7 → Am7 → Fmaj7 → G6 chords at 104 BPM, resolving on C at the end card | low, fades in and out |

The sounds land on the exact frames where things happen, because
`record_scenes.py` logs every click, keystroke and pop-up to
`scenes/events.json` and `Video.tsx` places a sound on each one. The render
then normalises the mix to −16 LUFS, the level YouTube and social sites expect.

**Use real music instead of the pad** (recommended once you've found a
track you like):

1. Pick a track: light, modern electronic or lo-fi, 95-115 BPM, no vocals,
   with a calm start and a small lift around 0:15-0:20. Search terms that
   work: "tech product", "corporate minimal", "upbeat lo-fi", "inspiring
   electronic".
2. Free places with clear licences:
   - **YouTube Audio Library** (YouTube Studio → Audio Library): free for
     YouTube videos; some tracks ask for credit in the description.
   - **Pixabay Music**: free, no credit needed.
   - **Uppbeat**: free with a credit line.
   - AI music: **Suno** or **Udio**. Check the plan: commercial use usually
     needs a paid plan.
3. Save it as `remotion/public/audio/music.mp3` and set
   `const MUSIC = "audio/music.mp3";` in `remotion/src/Video.tsx`. If it
   drowns the clicks, lower `MUSIC_VOLUME` (0.15-0.3).
4. `python render.py PromptMemory` in `remotion/`.

**More or different UI sounds:** free effects are on Pixabay Sound
Effects and Mixkit (search "ui click", "soft whoosh", "notification pop"),
or make them with ElevenLabs Sound Effects from a text description. Drop the
files in `public/audio/` and point the `SFX` table in `Video.tsx` at them.

**Voice-over (optional):** one line per scene, about 2.5 words a second:
1. "You know what you mean. One click, and the AI does too."
2. "See what shaped the rewrite, and leave out what doesn't fit."
3. "Save what matters, and bring it back with two slashes."
4. "SayLess. Better prompts, one click."

Record it yourself (phone, quiet room) or use a text-to-speech service.
ElevenLabs is the most natural; check that your plan allows commercial use.
Then drop the file in with an `<Audio>` at frame 0, and lower
`MUSIC_VOLUME` to about 0.12.

**In an editor instead** (CapCut, Clipchamp, DaVinci Resolve): put the video
on the timeline, drag the music onto the audio track below it, set the music
to about −18 dB (−8 dB with no voice), and add a 1 s fade-in and a 2 s
fade-out. Put effects on their own track, lined up with the clicks.

## Before uploading

- Upload to YouTube as Public and paste the link in Store listing
  → Video.
