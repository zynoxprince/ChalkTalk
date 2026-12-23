<div align="center">

# ChalkTalk

**Learn anything on a whiteboard.**
Type a topic, watch a two-minute lesson drawn and narrated just for you, and raise your hand at any moment — the tutor answers out loud, on the same board.

**[▶ Live demo](https://chalktalk-delta.vercel.app)** · [How it works](#how-it-works) · [Run it locally](#run-it-locally) · [Architecture notes](docs/ARCHITECTURE.md)

<img src="docs/images/lesson.png" alt="A ChalkTalk lesson about photosynthesis: on a whiteboard titled 'Inside the Green Leaf', a live chloroplast takes in sunlight, water and carbon dioxide and gives out oxygen and sugar, next to four hand-drawn labels: catch light, split water, build sugar, free oxygen; below are word-highlighted captions, playback controls with chapter markers, and the tutor panel with the lesson's chapters and follow-up topics" width="900">

</div>

---

## Why

When you hit a concept you don't get — photosynthesis, binary search, compound interest — the best explanation is usually a teacher at a whiteboard: short, spoken, drawn step by step. Chatbots answer with walls of text. Videos are visual, but they can't answer *your* question at the moment you get lost, and there may be no video for your exact topic and level.

ChalkTalk combines the three things a great teacher does:

1. **Explains while drawing** — narration and drawings are generated together, and every stroke starts on the word that introduces it.
2. **Can be interrupted** — pause anywhere, point at anything on the board, and ask. The tutor answers by annotating the board you're looking at, then picks up where it stopped.
3. **Checks understanding** — a three-question quiz at the end; wrong answers link straight back to the part that explains it.

It's built for self-directed learners (high-school and university students, and curious adults) and works best for conceptual "how / why" topics.

## Features

- **Chat-first**: type any topic, pick Beginner / Intermediate / Advanced, or open a ready-made lesson that starts instantly. Recent topics are remembered in your browser.
- **~2-minute lessons**: a hook, three short chapters (one whiteboard each) and a recap — written live by an LLM.
- **A real whiteboard**: a marker (chalk or a stylus on the dark boards) travels from drawing to drawing, lifts, and puts down one stroke after another, and a felt eraser wipes the board clean between chapters. Hand-drawn, colour-hatched boxes and circles, sticky notes, 230 drawings (174 of them living illustrations, see below), the tutor's **own sketches** (figures built from simple shapes when no ready-made drawing fits, like sun rays hitting the ground straight on or at a slant), arrows, step-by-step flows, cycles, timelines, function plots, bar and pie charts, comparison tables and key numbers, plus annotations (highlight, circle, underline, cross out, tick, callouts, pulse).
- **Demonstrations, not just diagrams**: things move the way they do in real life. The Earth travels round the sun, an apple drops, bounces and comes to rest on whatever is below it, a gear turns, two answers trade places, a sprout comes up out of the ground.

  <img src="docs/images/board-demos.gif" alt="Demonstrations on the board: the Earth travels round the sun on a dashed circle, an apple drops and bounces to a stop, gears turn, two boxes saying Summer and Winter swap places and a sprout grows out of the soil" width="600">
- **A board that moves**: a camera follows the pen without ever jolting, keeps what belongs together in the picture and pulls back to show the whole board; light runs along arrows so you see which way things go; things travel across the board (water up to the leaf, coins from year to year); bars grow, pie slices sweep open and numbers count up. A steady 60 fps, and calm with reduced motion.

  <img src="docs/images/board-motion.gif" alt="The board in motion: a pie chart is drawn and coloured in slice by slice with its legend, a Plants versus Animals comparison table fills in row by row, and a timeline is drawn underneath" width="640">
- **174 living illustrations**: people, animals, plants, food, machines, money, weather, space. A heart beats, a hammer hits its nail, a coin drops into the piggy bank, a volcano erupts, somebody sleeps. They're drawn for this board in code, so they stay crisp at any size and work in every theme.

  <img src="docs/images/illustrations.gif" alt="A grid of small animated illustrations: an egg hatching, a robot, a cell, a bee flapping its wings, a volcano erupting, a hammer striking a nail, a piggy bank catching coins, a cow, a pizza slice, breathing lungs, a rocket, a train and more" width="640">
- **54 live simulations**: working models the tutor can put on a board and talk you through. A beating heart with its ECG, a four-stroke engine, natural selection among beetles, light bending round a black hole (real paths, worked out from general relativity), a rocket dropping its stages, DNA copying itself, an epidemic and its curve, a language model paying attention, encryption, a shortest-route search, Fourier's circles, supply and demand, and many more. Pause and press **Explore live** (<kbd>E</kbd>) to take the controls yourself: the interest rate, the voltage, the height of the sun, the launch angle. The **Sim Lab** (`/playground?mode=lab`) has them all.

  <img src="docs/images/sim-lab.gif" alt="A reel of live simulations on a dark board: a beating heart with an ECG monitor, a four-stroke engine, birds picking pale beetles off dark bark, light bending round a black hole, attention arcs between words, a rocket lifting off and dropping its boosters, a search spreading through a maze, and planets circling a star that dents space" width="640">
- **Board themes**: classic **Paper**, a green **Chalk** board or a dark **Studio** board (<kbd>T</kbd> to switch, remembered between visits), with soft backdrops that match the subject.

  <img src="docs/images/themes.png" alt="The same 'Learning Loop' board shown in the three themes side by side: light Paper, green Chalk and dark Studio" width="900">
- **Voice in sync with the board**: each drawing is tied to a cue phrase in the narration; captions highlight the words as they're spoken.
- **Full playback control**: play, pause, resume, seek (chapter markers, keyboard, or click any line of the transcript), restart, playback speed (0.75×–2×), mute and fullscreen. Pausing mid-stroke freezes the stroke half-drawn — the board is exact at every moment. Quiet motion sound effects accompany the drawing (on by default; <kbd>S</kbd> to toggle).
- **Keep and share**: save the current board as a PNG, or copy a link that opens the same topic and level.
- **Raise your hand**: questions get a spoken answer drawn on top of the current board (or a fresh mini-board), with the lesson context and what's on the board at that moment. Click any element on the board to ask about it.
- **Honest AI**: live and ready-made content is labelled, low-confidence answers say so, and unsafe topics are declined politely.

<table>
  <tr>
    <td width="68%"><img src="docs/images/answer.png" alt="The learner clicked “$110 Year 1” on the board and asked about it; the tutor adds a callout “10% of $110 = $11” pointing at it and answers out loud and in the chat"><br><sub><b>Raise your hand:</b> click anything on the board and ask — the answer is drawn right on it.</sub></td>
    <td width="32%"><img src="docs/images/mobile.png" alt="ChalkTalk on a phone: the board, captions, controls and the tutor panel stacked vertically"><br><sub><b>Phones too:</b> same lesson, stacked layout.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/landing.png" alt="The ChalkTalk home page: a theme switcher, a topic box, level chips, topic ideas and ready-made lessons"><br><sub><b>Chat-first:</b> type a topic and pick a level, or start a ready-made lesson instantly.</sub></td>
  </tr>
</table>

## A two-minute tour

1. Open the [demo](https://chalktalk-delta.vercel.app) and click a **ready-made lesson** — it starts instantly.
2. Drag the seek bar (or press <kbd>←</kbd>/<kbd>→</kbd>), pause in the middle of a drawing, open the **Transcript** tab and click a sentence.
3. Click something on the board (e.g. a label) and send the suggested question — watch the answer appear on the board, then press **Back to the lesson**.
4. Go back and type your own topic — the tutor starts talking about a second later, while the rest of the lesson is still being written.
5. At the end, take the quiz.

Keyboard: <kbd>Space</kbd> play/pause · <kbd>←</kbd>/<kbd>→</kbd> ±5 s · <kbd>&lt;</kbd>/<kbd>&gt;</kbd> speed · <kbd>/</kbd> ask · <kbd>E</kbd> explore a simulation · <kbd>F</kbd> fullscreen · <kbd>T</kbd> theme · <kbd>M</kbd> mute · <kbd>S</kbd> sound effects · <kbd>C</kbd> captions · <kbd>R</kbd> restart · <kbd>H</kbd> all shortcuts · <kbd>Esc</kbd> back to the lesson.

## What's live and what isn't

| Part | How it's produced |
| --- | --- |
| Lesson plan, narration, drawings, recap, quiz | **Live** — generated per request by an LLM (default `google/gemini-4-hydrogen` via OpenRouter) |
| Narration audio | **Live** — synthesised per line by Gemini TTS (`google/gemini-3.8-flash-lite-tts`, voice `Sulafat`) via OpenRouter, with an OpenRouter audio model (`openai/gpt-audio-mini`) as the backup voice |
| Answers to your questions | **Live** — generated with the lesson and the current board as context, then voiced |
| The whiteboard drawing | Rendered by ChalkTalk's own engine from the model's board instructions (deterministic code, not images) |
| "Ready-made lessons" on the home page | **Prepared**: script, narration and quiz come from the same pipeline; the boards were finished by hand to show what the engine can do. Stored as static JSON + MP3 files, so they start instantly and work even if the AI service is down. They're labelled "Sample". |
| Captions-only playback | Fallback when a line can't be voiced; the lesson continues with captions |

## How it works

```mermaid
flowchart LR
  subgraph Browser
    S[Lesson session] -->|segments + audio| T[Timeline compiler]
    T --> P["Player<br/>Web Audio clock"]
    P -->|time t| B["Board renderer<br/>frameAt(t) → SVG"]
    P --> C["Captions · transcript"]
  end
  subgraph API["Next.js API routes on Vercel"]
    O["/api/lesson/outline<br/>opener · hook ∥ plan + chapter 1, streamed"]
    CH["/api/lesson/chapter ×2<br/>streamed segments"]
    R["/api/lesson/recap<br/>recap + quiz"]
    A["/api/ask<br/>answer with board context"]
    V["/api/tts<br/>signed narration → MP3"]
  end
  S --> O & CH & R & A & V
  O & CH & R & A -->|strict JSON schema| L[("LLM via OpenRouter")]
  V --> M[("Audio model via OpenRouter")]
```

**1. A board language, not coordinates.** The model writes a small "board script": narration split into one-to-two-sentence segments, each with drawing actions such as `{ kind: "flow", items: [...], at: {col, row, w, h}, cue: "two-step process" }`. It decides *what* to draw and *when* (the cue phrase); ChalkTalk decides *where* and *how*. The schema is enforced with structured outputs, then a repair pass makes every action sensible (speakable narration, valid ids and references, known icons, cues that really occur in the narration).

**2. A layout engine.** Elements are placed on a 12 × 6 grid under the title. Overlaps are resolved by moving elements to the nearest free cells, text is fitted with font metrics measured from the handwriting font, and arrows attach to facing edges (two arrows between the same pair run side by side; elements too close for a straight arrow get a curved one around the side). Composites (lists, flows, cycles, timelines, plots, bar and pie charts, tables) are laid out by code. The model's own sketches are parsed from numbers into fresh paths, so nothing it writes reaches the page as markup. Strokes and colour hatching come from rough.js with a fixed seed per element, so the sketchy look never "boils" between frames; its loose fragments are joined into continuous strokes, so a pen can draw them the way a hand would. A planned virtual camera (a pure function of time, like everything else) glides in on whatever is being drawn and back out to the whole board.

**3. The board is a function of time.** A timeline compiler turns segments + measured audio durations into absolute start times for every stroke. Within a segment, a cue's time is estimated from its position in the text, weighted for the pauses punctuation adds. The renderer is a pure function, `frameAt(timeline, t)`, evaluated every animation frame. Time comes from the **audio hardware clock** (compensating for output latency), paced by the display: the audio clock alone only ticks every 23 ms in Chrome, which makes motion judder at 60 fps however fast it's drawn. Demonstrations and simulations are functions of `t` too: an orbit, an engine or an epidemic is computed for the moment being shown, never stepped along. Pause, seek, restart, background tabs and Bluetooth delay can't drift out of sync because nothing runs on timers.

**4. No waiting.** The tutor's first words don't wait for any model: a short opening built from your topic is voiced the moment you click, and it starts with a greeting that's voiced on its own and cached (0.9 s to the first word, next to nothing once it has been said before). Meanwhile two model calls run in parallel: a tiny "hook" (the opening question and a hero drawing) and one call that writes the lesson plan *and then* chapter 1. The plan is sent to the browser the moment its part of the JSON closes, which starts chapters 2 and 3 right away, while chapter 1 keeps streaming from the same call. Each line's narration goes out as soon as its text is written, before its drawings, so it's being voiced while the model is still drawing. Lines are voiced in lesson order (the next ones to be heard jump the queue, and seeking re-prioritises the queue at once) and travel as small MP3s (25–75 KB each); the speech route keeps recent lines in memory, so replays and retries come back instantly. The player plays up to the "ready" edge and waits there only if it catches up. In production the tutor starts talking 4–5 s after you click (3.7 s on a connection throttled to 3 Mbps, 5.2 s at 1.6 Mbps), every chapter is voiced within about 35 s, long before playback reaches it, and a full lesson traced at 1.6 Mbps played through without a single pause.

**5. Voice you can trust.** The narrator is Gemini TTS (through OpenRouter's speech endpoint), a true text-to-speech model that reads the script verbatim. If it's unavailable, an audio chat model takes over; because that one is conversational, ChalkTalk compares its transcript with the script, trims ad-libbed endings at the nearest pause and retries real mismatches. If no server voice is available at all, the browser's own voice reads the lesson. The speech endpoint only voices text signed (HMAC) by the server that generated it — the signature includes the voice — and responses are immutable and CDN-cacheable.

**6. Answers on the board.** A question pauses the lesson and is sent with the lesson plan, what was just said, the elements currently on the board (ids and labels), the element you pointed at, and the recent conversation. The tutor chooses to annotate the current board, draw a fresh mini-board, or reply in chat — and its answer plays as a small timeline layered over the frozen board.

**7. Fast on a phone.** The home page is real HTML, painted before any JavaScript arrives; the lesson engine is fetched once the page has settled, and simulations load in small packs when a board needs them. In a lesson only the board renders every frame; captions, controls and the side panel update when what they show changes. The backdrop is a set of layers painted once and moved by the GPU.

| Measured in Chromium | Before | Now |
| --- | --- | --- |
| First paint of the home page (slow 4G, 4× slower CPU) | 2.9 s | 0.9 s |
| JavaScript needed before it responds | 315 KB | 158 KB |
| Lesson playback with a 4× slower CPU | 50–54 fps | 60 fps |
| Frames in which nothing had moved | 1 in 4 | none |
| First words of a new lesson, voiced (timed at the speech service, not in the browser) | 2.7 s | 0.9 s, or at once when cached |

More detail, including the data model and the player state machine: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Learning design

The core interactions follow well-established multimedia-learning principles (Mayer):

| Principle | In ChalkTalk |
| --- | --- |
| Temporal contiguity — show visuals while they're described | Every drawing starts on its cue phrase |
| Signalling — point at what matters | Highlights, circles, underlines and callouts at the moment of mention |
| Segmenting — learner-paced chunks | Three short chapters, pause/seek anywhere, chapter markers |
| Modality — explain in speech, not paragraphs | Narration carries the explanation; board labels are ≤ 5 words |
| Coherence — cut the clutter | One idea per board, 4–9 elements |
| Retrieval practice | End-of-lesson quiz with "rewatch this part" links |

Each lesson also tackles the topic's most common **misconception** explicitly: the wrong idea is drawn, crossed out, and replaced by the right one.

## Tech stack

- **Next.js 16** (App Router, route handlers, streaming responses) · **React 19** · **TypeScript** · **Tailwind CSS 4**
- **zod** for the board-script schema, validation and JSON-Schema export for structured outputs
- **rough.js** (hand-drawn strokes), **Lucide** (line-art drawings), **Caveat** (handwriting font); everything else on the board is plain SVG, no animation library
- **Web Audio API** for sample-accurate, gapless narration, the master clock and synthesised motion sound effects; **LAME in WebAssembly** (`wasm-media-encoders`) to send speech as small MP3s
- **OpenRouter** for every model: the lesson model, Gemini TTS for the narrator and the backup voice
- **Vitest** for the engine, player and pipeline tests · deployed on **Vercel**

## Run it locally

Requirements: Node.js 20+, pnpm, and an [OpenRouter API key](https://openrouter.ai/keys).

```bash
git clone https://github.com/zynoxprince/ChalkTalk.git
cd ChalkTalk
pnpm install
cp .env.example .env.local      # then put your OpenRouter key in OPENROUTER_API_KEY
openssl rand -hex 32            # paste the output into SIGNING_SECRET
pnpm dev                        # http://localhost:3000
```

Other scripts:

| Command | What it does |
| --- | --- |
| `pnpm test` | 770+ unit tests (layout and connectors, strokes and pen, motions, camera, timing, `frameAt`, every simulation and illustrated icon at many moments and sizes, the ready-made lessons, player and clock, streaming parsers, repair, speech checks) |
| `pnpm lint` / `pnpm typecheck` | ESLint and TypeScript |
| `pnpm build` | Production build |
| `node scripts/generate-samples.mjs [slug]` | Regenerates the ready-made lessons through a running server (`BASE_URL`, default `http://localhost:3000`; needs `ffmpeg`) |
| `node scripts/gen-icons.mjs` | Regenerates the curated icon set the model may draw |

Visit **`/playground`** to see the whiteboard engine play a hand-written lesson with no AI at all (append `?t=12.5` to freeze a moment, `?sample=seasons` to inspect a sample's boards, or `?theme=chalkboard` or `slate` to pick a theme). **`/playground?mode=lab`** opens the Sim Lab with every live simulation (`&preset=heart_pump` jumps to one).

### Configuration

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | yes | — | Key for all model calls (server-side only) |
| `SIGNING_SECRET` | yes | — | Random string used to sign narration for the speech endpoint |
| `LESSON_MODEL` | no | `google/gemini-4-hydrogen` | Writes plans, chapters, recaps and quizzes |
| `TUTOR_MODEL` | no | `LESSON_MODEL` | Answers questions |
| `LESSON_REASONING` / `TUTOR_REASONING` | no | `minimal` | Reasoning effort; lower is faster |
| `MODEL_PROVIDERS` | no | `google-ai-studio` for Google models | Preferred OpenRouter endpoints for the lesson and tutor models, in order (others remain as fallbacks); `auto` lets OpenRouter choose |
| `TTS_MODEL` | no | `google/gemini-3.8-flash-lite-tts` | Narrator: any OpenRouter text-to-speech model (`google/gemini-3.8-flash-tts` is the bigger, slower one), or an audio chat model such as `openai/gpt-audio-mini` |
| `TTS_VOICE` | no | `Sulafat` | Narrator voice (for Gemini: `Achird`, `Kore`, `Charon`, …) |
| `TTS_STYLE` | no | a warm, upbeat teacher | Delivery direction for models that take one |
| `BACKUP_TTS_MODEL` | no | `openai/gpt-audio-mini` | Reads a line if the narrator fails (`none` to turn off) |
| `BACKUP_TTS_VOICE` | no | `marin` | Voice for the backup narrator |

The lesson model must support structured outputs on OpenRouter. All models, including the voices, are called through OpenRouter, so one key is enough (with OpenRouter's BYOK, calls to Google models can use your own Google key). Without any working voice, lessons still play: the browser's built-in voice reads them.

## Project structure

```
src/
  app/                    Next.js routes: the app, /playground, and /api/*
  components/
    app/                  Landing, lesson view, board stage, side panel, quiz
    board/                SVG whiteboard renderer: board, backdrop, pen and eraser, illustrated icons, diagrams
      sims/               The live simulations and algorithms, in packs, and the small kit they're drawn with
    player/               Controls (seek bar with chapters) and captions
  lib/
    board/                Engine: layout, text metrics, strokes, the pen's route, camera, motions, timeline, frameAt, themes, the simulation catalogue
    player/               Playback state machine, the steady clock, audio helpers and motion sound effects
    lesson/               Board-script schema, prompts, generation, repair, streaming JSON parser
    client/               Browser-side lesson session (streams, voice queue, timeline updates) and PNG export
    server/               OpenRouter client, speech verification, signing, rate limits
scripts/                  Sample-lesson and icon generators
public/samples/           Ready-made lessons (JSON + MP3)
tests/                    Vitest suites
```

## Privacy and safety

- No accounts and no server-side storage of personal data. Topics and questions are sent to the AI provider to generate the lesson. Your recent topics and theme choice stay in your own browser (`localStorage`).
- API keys live only in server environment variables; the browser never sees them.
- The speech endpoint only voices server-signed narration; all endpoints validate input sizes and are rate-limited per client.
- Model output is rendered as data, never as HTML: text is escaped, icons come from an allowlist, and plots use a small safe expression parser (no `eval`).
- Harmful topics are declined with a short explanation.

## Accessibility

Keyboard shortcuts for every control, a proper ARIA slider for seeking, visible focus states, captions on by default, a full clickable transcript as a text alternative to the board, and `prefers-reduced-motion` support: drawings appear finished, the camera stays put, and each simulation shows one well-chosen moment.

## Known limitations

- **Timing inside a line is estimated.** Segment boundaries are exact (measured audio), but a cue's position inside a sentence is estimated from the text (typically within a few tenths of a second). Word-level timestamps would make it exact.
- **Speed changes pitch.** Playback speed resamples the audio rather than time-stretching it, so voices sound higher at 1.5×–2×.
- **Each line is voiced separately**, so tone can vary slightly from line to line; the backup narrator is a conversational model whose output is checked against the script.
- **AI can be wrong.** Lessons are not fact-checked against sources; low-confidence answers are flagged, but treat lessons as explanations, not references.
- **Crowded boards happen occasionally.** The layout engine prevents overlapping elements, but arrows can still cross other things on busy boards.
- **Sketches are schematic.** The tutor draws its own figures from a few simple shapes, which suits physics and geometry better than anatomy or maps.
- **Live lessons aren't saved.** A shared link re-creates a lesson on the same topic and level rather than replaying the exact one, and rate limits and the speech cache are in-memory per server instance.
- English-first: the handwriting font covers Latin scripts; other scripts fall back to system fonts.

## Roadmap

- Word-level alignment for exact cue timing
- Save and replay exact lessons; "explain it differently" for a single chapter
- A "your turn" mode: the learner sketches on the board and a vision model gives feedback
- Pitch-preserving playback speed (time-stretching), more voices and languages
- Spaced-repetition review of quiz questions

## License

[MIT](LICENSE)

## Acknowledgements

[rough.js](https://roughjs.com/) (MIT) for the hand-drawn strokes, [Lucide](https://lucide.dev/) (ISC) for the line-art drawings, [Caveat](https://fonts.google.com/specimen/Caveat) (SIL OFL) for the handwriting, and [OpenRouter](https://openrouter.ai/) for model access. The easing follows the minimum-jerk curve familiar from [3Blue1Brown's manim](https://github.com/3b1b/manim), and the camera's way of pulling back on long moves was inspired by van Wijk and Nuij's work on smooth zooming and panning. This project was built with the help of AI coding tools.
