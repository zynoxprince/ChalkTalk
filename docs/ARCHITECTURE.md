# ChalkTalk architecture

This document explains how a topic becomes a narrated, hand-drawn lesson, and why the main pieces are built the way they are. For a feature overview, see the [README](../README.md).

- [1. Request flow](#1-request-flow)
- [2. The board script](#2-the-board-script)
- [3. Layout engine](#3-layout-engine)
- [4. Timeline and synchronisation](#4-timeline-and-synchronisation)
- [5. Rendering](#5-rendering)
- [6. Player](#6-player)
- [7. Streaming generation](#7-streaming-generation)
- [8. Voice](#8-voice)
- [9. Tutor answers](#9-tutor-answers)
- [10. Failure handling](#10-failure-handling)
- [11. Testing](#11-testing)

## 1. Request flow

```mermaid
sequenceDiagram
  participant U as Browser
  participant O as /api/lesson/outline
  participant C as /api/lesson/chapter ×2
  participant R as /api/lesson/recap
  participant V as /api/tts
  participant L as LLM
  participant A as Speech model

  U->>O: topic, level
  O-->>U: intro: opener (built from the topic, no model call)
  U->>V: voice the opener → playback starts
  par hook
    O->>L: opening question + hero drawing (tiny)
  and plan + chapter 1, one streamed call
    O->>L: title, summary, 3 chapter plans, then chapter 1
  end
  O-->>U: outline (the moment the plan's part of the JSON closes)
  O-->>U: intro: hook, then intro: agenda (built in code)
  par chapters 2 and 3, streamed
    U->>C: plan + chapter index
    C->>L: chapter (streamed)
    C-->>U: voice, segment, voice, segment … done
  end
  O-->>U: chapter 1: voice, segment … (from the same call), done
  U->>V: voice each line as soon as its text arrives
  U->>R: what each chapter actually said
  R->>L: recap + quiz + suggestions
  R-->>U: recap scene, quiz
  V->>A: signed script
  A-->>V: PCM → trimmed → MP3
```

The browser orchestrates (`src/lib/client/session.ts`): it knows what is still missing, retries individual chapters, reports progress, and keeps each serverless call short. All model calls happen on the server, so the API key never reaches the browser.

## 2. The board script

The model never outputs coordinates in pixels or SVG. It writes a small, typed board script (`src/lib/lesson/schema.ts`):

```jsonc
{
  "narration": "Picture a leaf in sunlight. It takes in light from the sun, water from the roots, and carbon dioxide from the air.",
  "actions": [
    { "id": "leaf", "kind": "icon", "icon": "leaf", "text": "Leaf", "at": { "col": 5, "row": 2, "w": 2, "h": 2 }, "cue": "Picture a leaf", "color": "green" },
    { "id": "sun",  "kind": "icon", "icon": "sun",  "text": "Light", "at": { "col": 1, "row": 0, "w": 2, "h": 2 }, "cue": "light from the sun", "color": "orange" },
    { "id": "a1",   "kind": "arrow", "from": "sun", "to": "leaf", "cue": "light from the sun" }
  ]
}
```

| Group | Kinds |
| --- | --- |
| Elements (take space) | `text`, `note`, `box`, `circle`, `icon`, `sketch`, `list`, `flow`, `cycle`, `timeline`, `plot`, `bars`, `pie`, `compare`, `number`, `equation`, `gauge`, `race`, `particles`, `wave`, `field`, `network`, `machine`, `solar`, `spectrum`, `diagram`, and the live simulations: `sim` and `algo` |
| Connectors | `arrow`, `line`, `stream` (things flowing), `beam` (light) |
| Annotations (target an element, or `id[index]` for a part of a list/flow/cycle/chart) | `highlight`, `circle_around`, `underline`, `cross_out`, `check`, `callout`, `pulse`, `spotlight`, `trace` |
| Motions (make an element on the board move) | `orbit` (around `to`), `spin`, `swing`, `move` (over to `to`), `vibrate`, `grow`, `drop` (falls and bounces onto whatever is below), `swap` (trades places with `to`), `tilt`, `collide`, `spiral_in`, `launch`, `morph`, `attract`, `repel`, … |

`bars` is a bar chart from items such as `"Year 1: $110"` (bars grow, values count up); `pie` takes shares such as `"Water: 80"` (wedges sweep open, with a legend of percentages); `compare` is a table whose items are rows like `"Plants | Animals"` (the first row is the header); `timeline` takes events such as `"1905: Special relativity"` (short dates become numbered stops); `number` is one key quantity that counts up as it appears; `particles` is a box of jiggling dots (`expr` like `"16 fast"`) for gases, heat or diffusion. `pulse` sends rings out from its target; `trace` sends a dot, or a small icon or word, along an arrow, flow or cycle, or flying from one element to another (`from`, `to`).

`sketch` is the model's own figure, for when no ready-made drawing fits: up to 12 shapes in a 0–100 square, one per item, such as `circle 50 50 20`, `fill blue rect 10 60 80 10`, `orange arrow 40 10 40 75`, `curve 10 80 30 20 50 60`, `arc 50 50 38 270 293`, `text 50 95 label` or SVG path data. Shapes are parsed from numbers into fresh path strings in board coordinates (`src/lib/board/sketch.ts`), so nothing the model writes reaches the page as markup, and a shape with a missing number is skipped rather than drawn wrongly.

`sim` and `algo` put one of 54 live simulations on the board, by name. They are described once, in `src/lib/board/sims.ts`: what each shows (this is the list the model chooses from), the words that ask for it, its Explore slider, its settings and its Sim Lab entry. `items` carries what an algorithm works on, or settings such as `["10%", "$100", "30 years"]`, so that a simulation shows the numbers being spoken about.

Design choices:

- **Flat actions with nullable fields** instead of a discriminated union. Every field is always present (`null` when unused), which strict structured-output modes accept across providers. Per-kind rules are enforced afterwards.
- **zod is the single source of truth.** (Its plain lists of names live in `vocabulary.ts`, so the browser can use them without downloading zod; a lint rule keeps it that way.) `toStrictJsonSchema()` converts the zod schema into the strict JSON Schema sent with each request (all properties required, `additionalProperties: false`, nullables as type unions), and the same zod schema validates the response.
- **Repair, not rejection** (`src/lib/lesson/repair.ts`). After validation, each action is made sensible: narration is stripped of anything unspeakable, ids are sanitised and de-duplicated, actions missing required fields are dropped, label lengths are capped, icon names are resolved through aliases (`water` → `droplet`), bars without numbers become a list and numbers without digits become text, pies and timelines with fewer than two items and tables without two `|` rows become lists, a sketch with no shapes becomes a box, motions without something to move (or an orbit or move without a destination) are dropped, and if a cue phrase doesn't occur in the narration it is re-anchored to the element's label when that is spoken.

## 3. Layout engine

`src/lib/board/layout.ts` turns actions into drawable elements on a 1600 × 900 board:

1. **Grid placement.** A title band on top, then a 12 × 6 grid. An element goes where the model asked if those cells are free; otherwise to the nearest free slot of the same size (shrinking gradually if needed). The model's spatial intent is respected while overlaps are prevented. A simulation has labels of its own to read, so it grows into neighbouring cells that nothing else on the board asked for.
2. **Text fitting.** Widths come from a per-glyph table measured from the handwriting font in a browser (with a small safety margin), so layout is deterministic and testable without a DOM. Text shrinks and wraps to fit its box.
3. **Composites.** Lists, flows (horizontal or vertical depending on the box), cycles (nodes on an ellipse, arcs trimmed outside the nodes), plots (axes, a curve sampled from a safe expression parser, robust y-range, a shaded area under unbroken curves) and bar charts (an axis plus one bar per item, scaled to the largest value) are laid out by code and broken into sub-elements (`flow.2`, `flow.a1`, `chart.1`, …) that can be targeted and revealed one by one.
4. **References.** Arrows and annotations resolve targets by id, by `id[index]`, or by label text. Unknown references are dropped with a warning (visible in `/playground`) rather than drawn wrongly. Each connector, annotation and trace records what it refers to (`deps`), and the elements an emphasising annotation points at (`targets`).
5. **Hand-drawn strokes** (`src/lib/board/rough.ts`). rough.js's generator is DOM-free, so sketchy paths are computed once during layout with a fixed seed per element; frames never re-randomise. It returns loose fragments, eight for a box and dozens for its shading, and SVG restarts a dash pattern on every fragment, so a shape would appear everywhere at once. The fragments are joined into continuous strokes: an outline is one trip round, gone over twice; shading is one back-and-forth scribble. Each stroke remembers its ends and its length, which is what lets a pen draw it. Labels over shading get a paper-coloured halo so they stay crisp.
6. **Connectors need room.** Two drawings side by side leave a gap too small for an arrow, let alone for things flowing along it. So neighbours that are joined both give way on the sides that face each other (up to about 30 % of their size) and are laid out again in what's left; the connector then goes straight across. Arrows aim at what can be seen of a thing (`hull`: the picture and its caption), not at the box around it. If something stands in the way, the candidate routes (straight, or bowing out to either side) are compared by how far they run across other things. On a board that's already drawn, where nothing can give way, an answer's arrow loops around the side instead. Two connectors between the same pair run side by side. Connectors are laid out before anything that's written beside them, so labels, ticks and callouts can look for a spot where nothing else is.
7. **Motions.** A motion action draws nothing itself (an orbit draws its dotted ring) and records which elements move and how. An orbit's ring passes through the element's position, squashed into an ellipse so it reads as a tilted circle; if it would leave the board it is pulled in, and the element glides onto it as it starts to travel (`expr: "round"` shows it from above, as a true circle). A dropped element lands on the nearest thing below it, even one that's only drawn later. Elements with a caption keep the bounds of the drawing alone (`art`), so a spin or a swing pivots on the drawing, not on the caption. Pictures that turn by themselves (gears, a globe) turn faster when asked to spin. A glow or a pulse has the shape of its target, and in a flow or a cycle it goes from one stage to the next.
8. **Pictures.** An icon's square is rarely full: a car is wide and low, a thermometer narrow. `iconExtents.ts` holds where each picture really is, measured by drawing every icon at ten moments, and that's what is sized, centred, captioned and pointed at.

Each element is a list of **parts** (`stroke`, `fill`, `text`, `icon`, `dot`, `flow`, `ripple`, `bar`, `count`, `wedge`, `particles`), each revealed during a sub-interval `[a, b]` of the element's progress. A labelled box, for example, draws its outline during `[0, 0.42]`, is coloured in during `[0.36, 0.62]` and writes its label during `[0.55, 1]`.

## 4. Timeline and synchronisation

`src/lib/board/timeline.ts` compiles scenes plus audio durations into absolute times:

- **Segments** are laid end to end: start = previous end + 0.35 s (1.2 s between boards, in which a felt eraser wipes the board). Durations come from the decoded audio, so segment boundaries are exact.
- **Cues inside a segment.** An action starts at `segment.start + f · duration − 0.15 s`, where `f` is the fraction of the narration spoken before the cue phrase. `f` is weighted by how long characters take to say: letters 1, spaces 0.55, commas 3, full stops 5.5, because speech pauses at punctuation. The 0.15 s lead makes the drawing begin as the word is said, like a teacher's hand.
- **One hand.** A teacher draws one thing at a time, so drawings whose cues fall close together queue up: each waits for the one before, hurrying (down to 58 % of its usual time) rather than falling more than about a second behind its word. A board whose first drawing would come late starts on it up to 4 s early, so nobody looks at an empty board.
- **Composites spread out** across the rest of their segment, so list items and flow steps appear as they are talked through.
- **Dependencies.** Nothing starts before what it refers to is on the board: an arrow waits for both ends, an annotation for its target, a travelling token for its path. This also protects against cues the model put slightly out of order.
- **Emphasis.** When a `pulse`, `circle_around`, `check` or `callout` starts, its target gets a short bump (scale 1 → 1.07 → 1).
- **Motions** are attached to the elements they move and begin when the motion action is drawn, on its cue. Orbits, spins, swings and vibrations keep going for the rest of the board; a move or a grow plays once and holds its end state.
- **Camera** (`src/lib/board/camera.ts`). Each board gets a planned list of camera moves. Drawings that start within 1.5 s of each other are framed together; what was drawn in the last few seconds stays in the picture when that still allows a closer view; a chart or table is never cut in half (what can't be kept out cleanly is taken in whole). The camera leaves early enough to be nearly there when the pen lands, zooms in to at most 1.48×, returns to the whole board when the drawing pauses, waits for the title, and always shows the whole board before it's erased. Moves follow **minimum-jerk** curves (quintic polynomials): a new target mid-move takes over the current speed and acceleration, so there's never a jolt, and longer moves take longer and pull back a little on the way.
- **The pen** (`src/lib/board/pen.ts`). The route of the hand is planned for the whole board: along each stroke at the speed the stroke appears, then a lift and a hop to the next one, at no more than a hand's speed. The eraser follows the same rules, and its path is the clip that removes the ink.
- **Readiness.** The timeline records `readyUntil`: the end of the last contiguous segment that has audio (or has definitively fallen back to silence). Boards still being generated reserve estimated time, so the seek bar can show them in advance. A board that is partially streamed is playable up to its last segment.

The board at any moment is a pure function, `frameAt(timeline, t)` in `src/lib/board/state.ts`: the active scene, each started element with its progress `p ∈ (0, 1]` (eased like a hand: it speeds up and slows down but never stalls), its bump phase and its age since it finished, the camera view, the eraser progress, the segment being spoken and the current word for captions. Nothing about the drawing depends on history, which is why seeking backwards or forwards, pausing mid-stroke or switching tabs is exact, camera included.

## 5. Rendering

`src/components/board/` renders a frame as SVG:

- **Only the board renders every frame** (`LiveBoard.tsx`). Captions, controls and the side panel subscribe to exactly what they show ("which word", "which chapter") and re-render when that changes; the seek bar is moved with transforms, outside React.
- The camera is the SVG `viewBox`, which keeps every stroke crisp. Text uses `text-rendering: geometricPrecision`, so zooming doesn't lay it out again.
- **The backdrop** (`Backdrop.tsx`) is a stack of HTML layers behind the SVG: surface, soft pools of colour, and a sheet of quiet motifs chosen to suit the topic (`mood.ts`). Each is painted once and only ever moved, so the GPU does the work. It used to be half of all rasterising.
- Strokes use `pathLength` and a dash offset, so no path is ever measured in the browser. Shading is revealed the same way, so shapes are "coloured in" by the pen.
- Text is written left to right behind a slanted clip, line by line.
- Line-art drawings (Lucide icons) are drawn sub-path by sub-path over their colour spot, which pops in first with a small overshoot. Sticky notes and ticks pop in the same way.
- Once an arrow is drawn, a glowing packet runs along it every few seconds, showing the direction of flow (cycles visibly turn). Travelling tokens leave a short comet tail; `pulse` draws two expanding rings; bars grow from the axis with a little overshoot while their values count up; numbers count up from zero (years and the like are written, not counted).
- Motions are SVG transforms from `motionTransform()` (`src/lib/board/motion.ts`), a pure function of time: moves and orbits translate the whole element, while spins and swings rotate only the drawing, so captions stay upright. Particles get their positions from time with a seeded random generator and reflection off the walls of their box, so seeking lands on exactly the same frame.
- Finished elements are memoised (`p` stays at 1); only elements that keep moving re-render every frame, and those out of the camera's view rest. There are no SVG filters, which are expensive to repaint while the camera moves. With a 4× slower CPU, lessons play at 60 fps, and every simulation holds 60 fps in the Sim Lab.
- Clickable elements (anything with a label) become focusable buttons with an "Ask about …" label.
- **Live simulations** (`sims/`) are functions from a *stage* to SVG: its size, colours, the time and the learner's slider. They keep no state, so pausing, seeking and replaying are exact. Where the real thing can't be written as a formula (an epidemic, a herd of beetles, particles crossing a wall, light bending round a black hole), it's computed once with a fixed seed and remembered, then looked up. All are drawn on a canvas 460 units high whose width follows the space it gets, with a small kit (`kit.tsx`) for labels, arrows, theme colours and crowds: a few hundred dots are one path, not a few hundred elements.
- They load in **packs** (`sims/index.tsx`): one file per subject, fetched when first needed. A lesson fetches the ones on its timeline as soon as it has the script.
- **Illustrated icons** (`RichActors*.tsx`) follow the same rule: 174 of the 231 icons are small living pictures, drawn from the icon's age. Every word the model may use leads to a picture of that thing (`scripts/gen-icons.mjs`), and what Lucide doesn't have is drawn here.
- `src/lib/board/explore.ts` finds what a paused learner can change on the current board (the **Explore live** bar); the overrides only change the inputs of the same pure functions.
- **Themes** (`src/lib/board/themes.ts`) are colour maps: every ink, shading and wash colour the engine uses is remapped for the Chalk and Studio boards, so layout and timing never depend on the theme.
- **PNG export** (`src/lib/client/exportBoard.ts`) serialises the current SVG with its fonts embedded, leaves out the pen and anything fixed to the screen, and rasterises the whole board at 3200 × 1800.
- With `prefers-reduced-motion`, elements appear fully drawn at their cue, nothing keeps moving (a move or a grow shows its end state) and the camera stays on the whole board.

## 6. Player

`src/lib/player/player.ts` is a small state machine with no React dependency:

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> playing: play
  playing --> paused: pause
  paused --> playing: play
  playing --> buffering: reached the ready edge
  buffering --> playing: more audio arrived
  playing --> ended: reached the end
  ended --> playing: play (from 0)
```

- **The clock is the audio hardware clock, paced by the display.** While playing, lesson time = anchor + (audio time − anchor clock) − output latency. `AudioContext.currentTime` is exact on average but only moves when the sound card asks for more (every 23 ms in Chrome), so at 60 fps a quarter of all frames would see no time pass and the rest would jump too far. `clock.ts` takes the pace from the display's own frame times and the position from the audio clock, and follows the audio if it stalls. Audio for every loaded segment is scheduled sample-accurately with `AudioBufferSourceNode.start(when, offset)`. The visual clock is delayed by the output latency (Bluetooth headphones can add 200 ms or more), so drawings match what you hear.
- **Seek** stops all sources and reschedules from the new time; **pause** records the time and stops; **resume** reschedules. If the context can't run, the player uses a wall clock and plays silently with captions.
- **Growing timelines.** When new segments arrive, sources whose start moved are rescheduled and new buffers are scheduled. If playback reaches `readyUntil` it waits there (`buffering`) and resumes on its own.
- **Speed and volume.** Playback speed (0.75×–2×) sets each source's `playbackRate` and scales the clock, so the board stays in sync; mute goes through a master `GainNode`. Answers inherit the lesson's speed and mute state.
- **Motion sound effects** (`src/lib/player/sfx.ts`) are synthesised with Web Audio (soft pops, whooshes and chimes, no audio files), triggered as elements appear, kept well below the voice and off with the <kbd>S</kbd> key.
- **Browser quirks.** The `AudioContext` is unlocked inside the click that starts a lesson, and a silent looping `<audio>` element keeps iOS in "playback" mode so Web Audio is audible even with the ringer switched off.

## 7. Streaming generation

The model spends several hundred reasoning tokens on every call (much longer when the provider is busy), so a lesson can only start fast, and never pause, if no line ever waits on a model round trip it doesn't need. Six decisions get there:

1. **An instant opener.** The first words are built from the topic in code and sent before any model call. They come as two lines, voiced at the same time: a greeting that's the same for everybody ("Good question.") and the line about the topic ("Why do we have seasons? Let's figure it out together…"). The greeting is back in 0.9 s, where the two in one line took 1.9 s, and the second line is ready by the time it has been said. Since the same words have the same signed address, the greeting is then served from the cache (4–7 ms from the server's own, or from the CDN or the browser).
2. **Hook ∥ plan + chapter 1.** Two model calls run in parallel: a tiny hook (an opening question and a hero drawing) and one call that writes the plan *and then chapter 1* (`PlanSchema`). `PlanStream` (`src/lib/lesson/segment-stream.ts`) emits the outline the moment the plan's `chapters` array closes, which starts chapters 2 and 3 in parallel, while chapter 1 keeps streaming from the same call. That removes a whole round trip from the path to chapter 1. If the hook lags the plan by more than 1.6 s it is skipped. Narration from the plan call is forwarded to the browser immediately, without waiting for that grace period, so voicing starts as early as possible.
3. **The agenda is code.** "Here's our plan. First, … Then, … And finally, …" is built from the chapter titles, so it costs no model call and can't disagree with the plan.
4. **Chapters stream, narration first.** `streamStructured()` streams the model's JSON, and `ArrayItemExtractor` (`src/lib/lesson/stream-json.ts`) pulls out each segment object as soon as its closing brace arrives (it tracks strings and escapes, so braces inside text don't confuse it). Before that, `SegmentStream` announces each line's narration (`{"voice"}`, signed) the moment its JSON string closes, so the line is being voiced while the model is still writing its drawings. Each finished segment is validated, repaired, signed and sent as an NDJSON line.
5. **Voice in lesson order, next line first.** The client keeps one voice job per line, in lesson order, with up to six requests in flight (eight for ready-made lessons). The next two lines from the playhead may run beyond that limit, so the line about to be heard never waits behind later chapters, and the queue is re-sorted as soon as the learner seeks.
6. **Small audio.** Speech travels as 48 kbps MP3 (25–75 KB a line instead of ~400 KB of raw PCM), so lines arrive quickly on phones.
7. **The fastest endpoint.** OpenRouter serves Hydrogen from several Google endpoints, and they differ a lot. Pinned one at a time and measured together, the first word arrived in 3–4 s on Google AI Studio's standard tier, 6–14 s on its flex tier, 5–17 s on Vertex (global, US, priority) and 47–70 s on Vertex EU. Left to choose, OpenRouter could try a Vertex endpoint first and wait ~10 s for a timeout before falling back. So Google models ask for AI Studio first (`MODEL_PROVIDERS`), with every other endpoint kept as a fallback. With it, the hook arrives in 2–5 s and chapter 1's first line in 9–13 s, against 9–20 s and 12–25 s before.

**Before any of that**, the home page: it's rendered to HTML at build time and painted before any JavaScript arrives. `ChalkTalkApp.tsx` fetches the lesson engine (`components/app/lesson.ts`) once the page has settled, so the first click is instant; if that download fails, the page says so and offers to retry. Values kept in the browser (theme, recent topics) are read after hydration, so the server's page and the browser's always agree.

The recap and quiz are written from the chapters' actual narration (not just the plan), after all chapters arrive — long before playback reaches them.

## 8. Voice

The narrator is **Gemini TTS** (`google/gemini-3.8-flash-lite-tts`), called through OpenRouter's text-to-speech endpoint (`/api/v1/audio/speech`, see `synthesizeSpeech` in `src/lib/server/openrouter.ts`). It is a true text-to-speech model that reads the script verbatim, with the teacher's tone set by a delivery instruction (`TTS_STYLE`). It returns raw 16-bit PCM at 24 kHz (`audio/pcm;rate=24000`); after trimming silence the server encodes it as 48 kbps mono MP3 with LAME compiled to WebAssembly (`src/lib/server/mp3.ts`, about 60 ms a line), and the browser decodes it with `decodeAudioData`. Because everything goes through OpenRouter, one key covers the lesson model and both voices.

Why Flash Lite and not Flash? It's quicker, and as accurate. Six real lesson lines (4 to 14 seconds of speech), the same voice and direction, three rounds, the two models taking turns to go first:

| | Flash Lite | Flash |
| --- | --- | --- |
| Line finished (median) | **2.0 s** | 3.4 s |
| First audio (median) | **0.6 s** | 3.4 s |
| Slowest line | **3.0 s** | 4.7 s |
| Finished first | **18 of 18 pairs** | none |
| Words read correctly (transcribed and compared, one take per line) | 129 of 129 | 128 of 129 |

If the narrator fails for a line, the backup narrator is an audio-output chat model (`openai/gpt-audio-mini`). It is conversational by nature, so `src/lib/server/tts.ts` makes it behave like a strict TTS:

- It is prompted as a voice actor reading a quoted script, and its **transcript is compared with the script** (normalised word edit distance).
- If it read the script and kept talking, the audio is **cut at the quietest pause** near where the script ends, with a short fade. Real mismatches are retried (up to three attempts, keeping the closest).
- Leading and trailing silence is trimmed, which keeps segment timing tight.
- Each line has a **time budget** that fits the speech route's 60-second limit. The narrator gets up to 30 seconds (it is retried once after a server error or a timeout), and the backup voice gets the rest. A bad request or a 429 (quota used up) is not retried: the backup voice takes over right away.
- Only text **signed with HMAC** by the server that generated it can be voiced, so the endpoint is not a free TTS API. The signature covers the voice too, so the same URL always maps to the same voice and responses can be `immutable` and CDN-cached; audio from the backup voice is cached for only five minutes, so the primary voice takes over again once it recovers.
- The speech route also keeps an **in-memory LRU cache** of recent lines (per server instance) and de-duplicates concurrent requests for the same line, so the opener, replays and retries return at once. Backup-voice audio is not cached there.
- If the speech provider is unavailable, the client switches to a **browser-voice fallback** (`src/lib/player/narrator.ts`). Each voiceless line is spoken when its segment starts (from the current word after a seek), and the player holds the board at the segment boundary until the line finishes, so drawings never run ahead of the voice.

## 9. Tutor answers

When the learner asks (`/api/ask`), the request carries:

- the lesson title, the current board's title and the timestamp;
- the last ~90 words that were spoken;
- every element on the board at that moment (id, kind, label);
- the element the learner clicked, if any;
- the last few questions and answers.

The model chooses a mode:

- `annotate`: mark up the current board (circle, highlight, callout, arrows between existing ids) and add up to three small elements in free cells.
- `new_board`: draw a fresh mini-board.
- `chat_only`: just answer in chat; the reply is still spoken.

The answer is compiled as its own small timeline whose **base** is the paused board. The layout engine treats base elements as occupied cells and valid reference targets, so new elements land in free space and annotations can target what's already drawn. It plays with its own player, and "Back to the lesson" resumes the main timeline exactly where it was paused. Answers also report a confidence; low-confidence answers say so in the chat.

## 10. Failure handling

| Failure | What happens |
| --- | --- |
| Model returns JSON that doesn't validate | Retried once with the validation errors; then repaired action by action |
| A chapter fails to generate | Retried; if it still fails the lesson skips it and the chapter list offers "retry" |
| A chapter stream breaks midway | Segments that already arrived are kept; the lesson continues |
| The connection drops (a phone tab in the background, a network blip) | Never fatal. Before the plan arrives, the plan request is retried; after it, the lesson carries on and chapter 1 is fetched on its own. Chapters, the recap and voice lines are retried once the page is visible again, and a dropped voice request doesn't count as a failed attempt |
| The Gemini voice fails for a line | The backup voice reads that line; its audio is cached for only five minutes |
| A line can't be voiced at all | Up to two attempts; then the browser voice reads it (captions stay on) |
| Speech provider unavailable | Detected once; remaining lines use the browser voice without further requests |
| Playback catches up with generation | "The tutor is preparing the next part…"; resumes automatically |
| Unsafe topic | Declined with a short explanation and a prompt to choose another topic |
| Too many requests from one client | HTTP 429 with a friendly wait message |
| Missing server configuration | HTTP 503 explaining the API key is missing |

## 11. Testing

`pnpm test` runs fast, deterministic unit tests (no network):

- **Layout:** every fixture element stays on the board; overlaps are resolved; out-of-range cells are clamped; composite parts and labels resolve as targets; unknown references are reported; arrows going there and back run side by side with their labels apart; elements too close for a straight arrow get a curved one that still points the right way.
- **Drawing tools:** sketch shapes map from the 0–100 square into their box (bad shapes are skipped) and a sketch is bounded by what's drawn; pies make a whole circle; tables have a header; timelines have one stop per event; an orbit's ring stays on the board and the element ends up riding exactly on it; spins and swings pivot on the drawing, not its caption; reduced motion stops continuous motions and finishes one-off ones.
- **Timing:** cue finding is tolerant of case and punctuation, fractions are monotonic, segments don't overlap, drawings start near their cue words, readiness stops at missing audio and at partially streamed boards.
- **Strokes, pen and camera:** a box is one continuous outline; the ink never runs ahead of the pen; the pen never moves faster than a hand; the camera's speed and acceleration have no jumps, even when a move is interrupted; dropped things land on what's below them.
- **Simulations and illustrated icons:** each one is drawn at many moments, at both ends of its slider, small, dark and as a still; none may produce a broken number; no word may leave a simulation's frame at the sizes lessons use; the same moment always looks the same; and each is found by its name, its label and the question it answers.
- **Connectors:** every pairing of boxes, circles, icons and notes, next to each other in six directions, joined by each kind of connector: straight, long enough to read, and not across either end.
- **Ready-made lessons:** every cue is spoken, every board lays out without a warning, no chapter starts on an empty board, and the camera never rests on half of something.
- **`frameAt`:** the same frame for the same time regardless of history; elements hidden before their start and complete after their end; erasing before the next board; transient elements disappear; captions track the spoken word.
- **Camera and motion:** the view always stays on the board, keeps its shape and never zooms past the limit; every board starts and ends in full view; the view is a pure function of time; it holds still while new drawing already fits; annotated elements bump briefly; arrows keep flowing after they're drawn; tokens wait until both ends are drawn; bar charts and counting numbers parse and format their values.
- **Player** (fake audio clock): follows the audio clock, freezes on pause, schedules audio at the right offsets, seeks while playing or paused, waits for missing audio and resumes, never seeks past generated content, ends and restarts, keeps an even pace over a coarse audio clock, compensates output latency, falls back to a wall clock, and drives the fallback narrator (including holding at segment ends).
- **Pipeline:** the streaming array extractor across arbitrary chunk boundaries, the plan stream (outline as soon as the plan closes, then chapter 1's segments) and early narration, the instant opener, narration cleaning, action repair (including bars without numbers and traces between two elements), id continuity across streamed segments, transcript classification (exact, close, ad-libbed ending, mismatch), speech audio parsing, the safe expression parser, provider routing, and merging intro lines from a retried plan stream (no repeated opener or second hook).

The `/playground` page renders a hand-written lesson through the same engine without any AI, which makes visual changes easy to check.
