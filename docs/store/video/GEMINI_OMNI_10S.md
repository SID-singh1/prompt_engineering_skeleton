# Video, way 2: Gemini Omni, 10-second clips

(Way 1, the recommended one, is `README.md`: the finished 30-second video
made in code from real recordings. Use this guide to try an AI-generated
version.)

Google's video model in the Gemini app is **Gemini Omni** (Omni 1.1 Flash),
which replaced Veo. It makes 10-second clips with sound, takes images as
input. Google documents first and last frames for its API; the Gemini app
documents up to 5 photos per video, so step 6 covers it ignoring the last frame.
(Gemini 4 "Argon" is Google's reasoning model: it writes text, it does not
make video.) You need a Google AI plan that includes video
(Google has been running a free year for students; check whether it is still
on).

**Keep it to about 30 seconds.** Store videos are watched for a few seconds
before people decide; 30 s is plenty. The 30-second cut uses four of the
five clips below:

| Time | Clip | Keep |
|---|---|---|
| 0:00-0:10 | Clip 1, rough draft → clear prompt | all 10 s |
| 0:10-0:18 | Clip 3, see the context, retry | the last 8 s |
| 0:18-0:26 | Clip 4, save text, reuse it with `//` | the last 8 s |
| 0:26-0:30 | Clip 5, end card | the first 4 s |

Keep the end of clips 3 and 4, because that is where the result appears. In
this cut the clips don't end on the next clip's first frame, so join them with
0.3 s dissolves. Clip 2 (Replace, Undo) is for the longer 50-second cut.

## The frames (all 1920×1080, 16:9, in this folder)

| Clip | Time | First frame | Last frame | Story |
|---|---|---|---|---|
| 1 | 0:00-0:10 | `frame-1-rough-draft.png` | `frame-2-rewrite-card.png` | A rough draft; one click; a clear rewrite appears |
| 2 | 0:10-0:20 | `frame-2-rewrite-card.png` | `frame-2b-replaced.png` | Replace the draft; Undo is there |
| 3 | 0:20-0:30 | `frame-3-context-retry.png` | `frame-3b-retried.png` | See the context; leave some out; Retry |
| 4 | 0:30-0:40 | `frame-4-save-selection.png` | `frame-5-slash-insert.png` | Save text as context; bring it back with `//` |
| 5 | 0:40-0:50 | `frame-6-end-card.png` | `frame-6-end-card.png` | Logo and tagline |

Regenerate the frames after a UI change: serve `extension/` on port 8765
(`python -m http.server 8765 --bind 127.0.0.1` inside `extension/`), then run
`capture_frames.py` and `capture_end_frames.py` here; `capture_end_card.py`
for the end card.

## Step by step

1. Open **gemini.google.com**, start a **new chat** for each clip (a fresh
   chat stops one clip's look leaking into the next), and switch to
   video creation (or open gemini.google.com/veo directly).
2. Click **+** → upload the clip's **first frame**, then its **last frame**,
   in that order.
3. Paste the clip's prompt from below. Every prompt says which image is
   first and which is last, sets 16:9, and asks for no dialogue.
4. Generate. Watch the result at full screen and check three things: the
   text on screen did not melt, nothing new appeared, the clip ends on the
   last frame.
5. If one thing is off, **don't regenerate from scratch**: reply in the same
   chat with one fix, ending with "Keep everything else the same." Examples:
   - `The card's text warps at 6 seconds. Keep all text perfectly still and sharp. Keep everything else the same.`
   - `Remove the extra button that appears top right. Keep everything else the same.`
   - `Make the camera completely still. Keep everything else the same.`
6. If it ignores the last frame, try once more; if it still does, drop the
   last image, generate from the first frame only, and cut the clip at the
   moment it looks closest to the next clip's first frame.
7. Download each clip (⋮ → Download) as `clip-1.mp4` … `clip-5.mp4`.
8. Cut them together (see **Compiling** at the end).

**Sound:** Omni makes an audio track by default. Ask each clip for the
interface's sounds only (typing, clicks, a whoosh), never music: five clips
would bring five different songs that jump at every cut. Lay one music track
over the whole video when you compile (see `README.md` → Sound).

### Add this paragraph to the end of every prompt

```
Single continuous shot, no scene cuts. 16:9. Keep all on-screen text exactly as in the images: do not rewrite, blur or add any text. No people, no hands, no mouse cursor, no logos. Nearly still camera, calm smooth motion, crisp dark-theme screen capture. No music, no dialogue, no voice-over.
```

---

## Clip 1 (0:00-0:10): a rough draft becomes a clear prompt

Upload `frame-1-rough-draft.png`, then `frame-2-rewrite-card.png`.

```
Image 1 is the first frame and image 2 is the last frame. Animate the transition between them as one 10-second shot of a dark AI chat app.
[0-3s] Hold on image 1: a rough message sits in the message box at the bottom, "hw do i sort a list of dicts by a key in python, some dont have the key". In the bottom-right corner a small pill button labelled "Improve" with a mint circle-plus icon glows softly once. Very slow push-in toward the message box.
[3-4s] The "Improve" pill flashes mint green as if clicked.
[4-7s] A dark rounded card slides up from just above the message box and settles. Its header reads "REWRITE · DEEP". The rewritten prompt fades in line by line inside it.
[7-10s] The card settles into exactly the layout of image 2, with the green "Replace draft" button and the "Shorter" and "Open-ended" buttons beneath the text. Hold still on image 2.
Sound: [3s] one soft mouse click; [4s] a light airy whoosh as the card slides up; then near silence.
```

Caption: **You know what you mean.** (0-4 s) → **One click. A clear prompt.** (4-10 s)

## Clip 2 (0:10-0:20): replace the draft, undo any time

Upload `frame-2-rewrite-card.png`, then `frame-2b-replaced.png`.

```
Image 1 is the first frame and image 2 is the last frame. One 10-second shot of a dark AI chat app.
[0-3s] Hold on image 1: the dark rewrite card above the message box. The "Shorter" and "Open-ended" buttons each pulse softly once, left to right.
[3-4s] The green "Replace draft" button flashes as if clicked.
[4-7s] The card fades and sinks away downward. The rewritten prompt flows into the message box at the bottom, replacing the rough text, and the box grows to three lines.
[7-10s] In the bottom-right corner a small dark pill appears reading "Replaced" with an "Undo" button and thumbs-up and thumbs-down icons. Hold still on image 2.
Sound: [3s] one soft mouse click; [4s] a short soft swish as the card leaves; [7s] a tiny gentle pop as the pill appears.
```

Caption: **Use it, or try another style.** (0-5 s) → **Undo any time.** (5-10 s)

## Clip 3 (0:20-0:30): see what shaped it, leave out what doesn't fit

Upload `frame-3-context-retry.png`, then `frame-3b-retried.png`.

```
Image 1 is the first frame and image 2 is the last frame. One 10-second shot of a dark AI chat app.
[0-4s] Hold on image 1, with a very slow push-in on the list inside the card: "Code review template" is active; "Bug report triage" and the past prompt below it are dimmed and struck through, each with a green "Use" link. Below them: "2 left out. Nothing is searched again."
[4-5s] The green "Retry without them" button flashes as if clicked.
[5-7s] A soft shimmer passes across the card's text while it refreshes.
[7-10s] The card settles into exactly the layout of image 2: a slightly different rewrite, only "Code review template" in the list, a small grey line "Left out: Bug report triage, Past prompt: sort dicts python", and "2 of 2" in the header. Hold still on image 2.
Sound: [4s] one soft mouse click; [5s] a light airy whoosh as the card refreshes; then near silence.
```

Caption: **See what shaped it.** (0-5 s) → **Leave out what doesn't fit. Retry.** (5-10 s)

## Clip 4 (0:30-0:40): save anything, reuse it with //

Upload `frame-4-save-selection.png`, then `frame-5-slash-insert.png`.

```
Image 1 is the first frame and image 2 is the last frame. One 10-second shot of a dark AI chat app.
[0-2s] Hold on image 1: the last paragraph of the AI's answer is highlighted in blue, and a small dark pill "+ Save as context" sits just below it.
[2-3s] The pill flashes mint green as if clicked, then the blue highlight fades away.
[3-5s] The camera glides gently down to the empty message box at the bottom.
[5-8s] The words "Before I merge, can you //rev" type into the message box at a natural pace.
[8-10s] A small dark list rises above the message box with one highlighted row, "Code review template", exactly as in image 2. Hold still on image 2.
Sound: [2s] one soft mouse click and a tiny gentle pop; [5-8s] quiet keyboard typing; [8s] a tiny gentle pop as the list rises.
```

Caption: **Save what matters.** (0-5 s) → **Bring it back anywhere with //.** (5-10 s)

## Clip 5 (0:40-0:50): end card

Upload `frame-6-end-card.png` once (it is both first and last frame).

```
This image is both the first and the last frame. One 10-second shot. A dark, minimal end card: a rounded-square app icon with a mint-to-blue-to-violet gradient and a white plus inside a white ring, the words "Prompt Memory", "Better prompts, one click." and "Free on the Chrome Web Store". Extremely slow push-in. At about 3 seconds a thin point of mint light travels once around the white ring with a short comet tail, then fades. A soft mint glow breathes once behind the icon. The words never move, change or blur. Premium, calm. Sound: a single warm, soft three-note chime at 3 seconds with a gentle reverb tail, then silence. No music, no voice.
```

No caption: the text is in the image. Trim to 5-6 s if you want a 45-second video.

---

## Compiling (CapCut, DaVinci Resolve or Clipchamp, all free)

1. Put the clips on one track in order. In the full 50-second cut, clips 1
   and 2 join on the same frame; use 0.3 s dissolves everywhere else.
2. Mute the clips' own audio (or keep it very low for the clicks).
3. Add the captions above in the editor, never in the generator: clean
   sans-serif (Inter), white, key words in mint `#50C8A8`, lower third, fade
   in 0.2 s.
4. Music: light modern electronic, 100-110 BPM, no vocals, a small lift at
   0:30, resolve on the logo. Use the editor's royalty-free library or
   YouTube Audio Library.
5. Voice-over (optional), one line per clip:
   1. "You know what you mean. The AI doesn't always."
   2. "Replace your draft with one click, or try another style."
   3. "See what shaped the rewrite, and leave out what doesn't fit."
   4. "Save anything worth keeping, and bring it back with two slashes."
   5. "Prompt Memory. Better prompts, one click."
6. Export 1080p MP4, upload to YouTube as Public, paste the link
   in the store listing's **Video** field.

## If the text keeps warping

Interface text is the weak point of every video model. Two fixes that always
work: in the editor, put the real frame (`frame-*.png`) on top for the
first and last second of each clip so readable text is never AI-drawn; or
screen-record the real extension doing the same steps (Win+G on Windows,
Cmd+Shift+5 on a Mac) and use Omni only for clip 5.
