# SayLess: Chrome Web Store listing

Everything to paste into the Chrome Web Store developer dashboard, in the
order the dashboard asks for it, for **version 4.14.0** (the SayLess rename).
The product: a consent screen and Google sign-in first (15 free rewrites a
day) or your own API key; the ⊕ in the page's corner; a card that shows the
rewrite with Replace draft, other styles, versions, save, rating, and the
saved prompts that shaped it.

Assets in this folder:

| File | What it is | Where it goes |
|---|---|---|
| `store-icon-128.png` | 128×128, artwork 96×96 centred with transparent padding, as Google asks | Store listing → Store icon |
| `logo-512.png` | 512×512 version of the mark | Your developer / Google profile picture |
| `promo-small-440x280.png` | Small promo tile | Store listing → Small promo tile (required) |
| `promo-marquee-1400x560.png` | Marquee tile | Store listing → Marquee promo tile (optional) |
| `screenshots/` | The five 1280×800 screenshots | Store listing → Screenshots |
| `video/remotion/out/sayless-store.mp4` | The 16:9 store film | Upload to YouTube, paste the link in Store listing → Video |

The look is "sticker on paper" (see `docs/brand/README.md`): warm paper,
ink outlines, a lime highlighter. The icon, logo and both promo tiles come
from `src/assets.html` (`python docs/store/src/render_assets.py`). The
screenshots are captures of the real `content.js` set on branded slides
(`python docs/store/src/render_screenshots.py`, run with the Python that has
Playwright). The video is in `video/README.md`.

---

## 1. Package

- Build: `python scripts/package_extension.py` → `dist/sayless-4.14.0.zip`.
  `scripts/check_release_zip.py` checks it. Never zip the `extension/` folder
  by hand: it would ship the test harnesses.
- The store takes the **name** and **summary** from the ZIP's manifest, so
  the rename reaches the store with this upload.

## 2. Store listing tab

**Name:** `SayLess: Context-Aware Prompt Enhancer for ChatGPT, Claude & Gemini`
(from the manifest's `name`, 67 of 75 characters; `short_name` is `SayLess`
for the toolbar.)

**Summary** (= manifest `description`, max 132 characters) (128 characters):

> You mumble, we do the heavy lifting. Press ⊕ and your rough draft becomes a clear prompt, with your saved details already in it.

**Description** (plain text; the store does not render Markdown). Google's
advice: an overview paragraph, then a short list of main features; no
superlatives, no competitors named, no symbols that distract. The first
paragraph is what shows before "Read more". You can paste a new description
in the dashboard at any time, without uploading a new ZIP:

```
You mumble. We do the heavy lifting. SayLess is a context-aware prompt enhancer for ChatGPT, Claude, Gemini, Perplexity and Grok. Type half a thought, press the ⊕ button, and it becomes a clear prompt that already includes the details you've saved, like your diet, your budget, your writing style or the tools you use at work. You read it first, then use it or keep your own. Nothing is sent to the chat until you press send.

For example, "plan a goa trip 4 days" becomes a 4-day plan for a vegetarian traveller on your budget, and "why does my python thing keep saying keyerror" becomes a clear question asking for the simplest fix.

HOW IT WORKS
1. Type the way you normally would. A messy draft is fine.
2. Press ⊕ at the bottom corner of the chat, or Ctrl+Shift+E (Command+Shift+E on a Mac).
3. Read the rewrite on the card beside the chat box. Replace your draft with it, or keep your own.

MAIN FEATURES
• Stop repeating yourself: save details once and SayLess adds the ones that fit to your next rewrite. The card shows which saved details it used, and you can leave any of them out and rewrite again.
• Try another version: Shorter, More detail or Open-ended, in one click. Every version stays on the card.
• Keeps your meaning: it rewrites your request rather than answering it, and keeps your names, numbers, code and language (Hinglish included) as you wrote them.
• Your favourite prompts, one // away: type // in any chat to drop in a saved prompt, or highlight text in a chat and choose Save as context.
• Also included: a History of your rewrites, voice input (Alt+Shift+V, or Control+Shift+V on a Mac), and a thumbs up or down on each rewrite so it learns what works for you.

FREE TO START
Sign in with Google for 15 free rewrites a day, with your saved prompts and History on every computer. No card needed. Already have a Groq, Gemini or OpenRouter API key? Use it instead, with or without an account.

YOUR DATA
Nothing is sent until you press ⊕, and the first time, you are told exactly what is sent. Signed in, your draft and a few recent messages from the chat go to our server and an AI provider, and your drafts and rewrites are kept in your History; you can turn chat context off. With your own key and no account, the draft goes straight from your browser to that provider. Prompt tracking is off unless you turn it on.
Privacy policy: https://prompt-engineering-skeleton-seven.vercel.app/privacy

Always read a rewrite before you send it. SayLess was called Prompt Memory until version 4.14. SayLess is independent and is not affiliated with OpenAI, Anthropic, Google, Perplexity or xAI.
```

No user counts, testimonials or "10x better" claims: reviewers reject
unsupported claims.

**Category:** Productivity → Tools.

**Language:** English.

**Store icon:** `store-icon-128.png`

**Screenshots** (1280×800, 24-bit PNG, no alpha, up to 5): `screenshots/`, in
this order. Every card in them is the real extension; the server is faked, so
the rewrite texts are sample texts.

1. `01-rewrite-1280x800.png`: "You mumble. We do the heavy lifting." A rough Python question becomes a clear prompt.
2. `02-context-1280x800.png`: "Stop repeating yourself to AI." The saved prompts that shaped the rewrite, two left out.
3. `03-slash-1280x800.png`: "Your saved prompts, one // away." The // list.
4. `04-save-1280x800.png`: "Save any text as context." Saving part of an answer.
5. `05-library-1280x800.png`: "Every prompt, one library." The saved prompts library.

**Small promo tile:** `promo-small-440x280.png`
**Marquee promo tile:** `promo-marquee-1400x560.png` (optional)
**Video:** upload `video/remotion/out/sayless-store.mp4` to YouTube (Public or
Unlisted), then paste its link. The store only takes YouTube links.
**Homepage URL:** `https://prompt-engineering-skeleton-seven.vercel.app/`
**Support URL:** the homepage URL (the support email `hello.promptmemory@gmail.com` is in the site's footer).
**Mature content:** No.

## 3. Privacy practices tab

**Single purpose:**

> SayLess rewrites the draft a user has typed into a supported AI chat's message box into a clearer prompt when they press its button, and lets them save and reuse their own prompts there.

**Permission justifications:**

- `storage`: Keeps the user's settings, their consent, their sign-in session and, if they add one, their own AI provider API key on this device.
- `scripting`: When the extension is installed or updated, adds its button to supported chat tabs that are already open, so the user does not have to reload them.
- Chat sites (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `www.perplexity.ai`, `grok.com`, `x.com/i/grok*`): Places the button on the chat page, reads the text in the message box when the user presses it, writes the rewrite into the box when they choose Replace, and, when signed in, reads the last few messages of the open chat for context.
- `siddhm11-prompt-engine.hf.space`: SayLess's own server: rewrites, Google sign-in, voice transcription, saved prompts and History.
- `api.groq.com`, `generativelanguage.googleapis.com`, `openrouter.ai`: Only when the user adds their own API key for that provider, to send the draft directly to it.

**Remote code:** No. (All JavaScript ships in the package.)

**Data collected** (tick these):

| Category | Tick | Why |
|---|---|---|
| Personally identifiable information | Yes | Email address, from Google sign-in |
| Health / Financial / Location / Web history | No | |
| Authentication information | Yes | Sign-in token; the user's own API key is forwarded with a request when they are also signed in |
| Personal communications | Yes | Recent chat messages sent as context when signed in |
| User activity | Yes | Ratings and feedback; prompts sent to the chat only if Prompt tracking is turned on |
| Website content | Yes | The draft in the message box when the user presses ⊕; voice recordings when they use voice |

**Certify all three:** not sold; not used for unrelated purposes; not used
for creditworthiness or lending.

**Privacy policy URL:** `https://prompt-engineering-skeleton-seven.vercel.app/privacy`
(deploy the website first; the page should say SayLess and "Last updated:
October 20, 2026").

## 4. Distribution tab

- **Visibility:** Unlisted (link-only) while testing; Public when ready.
- **Regions:** All regions. **Pricing:** Free.

## 5. Test instructions (for the reviewer)

Give them a spare Google account; the main path needs sign-in.

```
1. Install. A tab opens explaining what is sent. Choose Agree and continue, then Continue with Google (test account below). Alternatively choose "I have my own API key" and add a Groq key.
2. Open https://chatgpt.com (or claude.ai, gemini.google.com). Type a harmless draft in the message box, for example: explain caching to a beginner. Do not send it.
3. Press the ⊕ button at the bottom corner of the page, or Ctrl+Shift+E (Command+Shift+E on a Mac). A card shows the rewrite. Choose Replace draft to put it in the message box, or try Shorter / Open-ended. Nothing is sent to the chat site.
4. To delete the test account: toolbar icon → Delete account and data → type DELETE.
Test account: <email> / <password>
```

## 6. After approval

Later uploads are reviewed again (usually hours to a few days) and installed
copies update themselves, so existing users see the new name and icon
without doing anything.

## Checklist before Submit

- [ ] Website deployed from `main`; `/privacy` opens logged out and says SayLess.
- [ ] ZIP built with `scripts/package_extension.py` (`dist/sayless-4.14.0.zip`), checked with `scripts/check_release_zip.py`, loaded unpacked from the extracted ZIP in a clean Chrome profile, and tried on ChatGPT, Claude and Gemini.
- [ ] Store listing: new description pasted, five screenshots and both promo tiles replaced, video link pasted.
- [ ] A test Google account for the reviewer.
