# @markgrafhq/markgraf-react

React hook + component for embedding [markgraf](https://github.com/i-am-the-slime/markgraf) animations. Drives play/pause/seek imperatively and exposes `time`, `keyframe`, and `playing` as reactive state.

## Install

```bash
bun add @markgrafhq/markgraf-react
# or: npm install @markgrafhq/markgraf-react
```

Import the package CSS for player styling:

```js
import "@markgrafhq/markgraf-react/css";
```

## Browser requirements

The player compiles and draws each film in a Web Worker, onto a canvas. It
requires Workers, transferable OffscreenCanvas, FinalizationRegistry, and
worker-side CSS Font Loading; Content Security Policies must permit the
package's worker file under `worker-src`. Fonts load before `ready` becomes true.

The worker and the fonts ship as files next to `markgraf-react.js` in
`dist/assets/`, found through `new URL(..., import.meta.url)`; Vite, Next.js,
Astro and webpack 5 copy them automatically. A page downloads the Latin font
subsets once; films with other scripts fetch the extended files on demand.

## `<MarkgrafPlayer src=... />`

Headless component that draws the scene directly into a canvas. Bring your own controls.

```jsx
import { MarkgrafPlayer } from "@markgrafhq/markgraf-react";

const src = `seed 1
scene v1 {
  + client: Client
  + api: API
  + client -> api
  client ~> api: GET
}`;

export default function App() {
  return <MarkgrafPlayer src={src} />;
}
```

### Transparency

The player leaves its outer surface transparent by default, for
both animated and static sequence sources. Pass `transparent={false}` to
`<MarkgrafPlayer>` (or `{ transparent: false }` to `useMarkgraf`) to paint the
selected theme's paper instead. This affects only the outer surface; diagram
nodes, captions, and nested surfaces retain their intended fills.

### Custom typography

The player accepts one font descriptor for all diagram lettering, including
nodes, edges, messages, variables, code spans, and sequence diagrams:

```jsx
const newspaperFont = {
  family: "Newsreader",
  url: new URL("./Newsreader.ttf", import.meta.url).href,
  weight: "400 700",
};

<MarkgrafPlayer src={src} font={newspaperFont} />;
// Headless: useMarkgraf(src, { font: newspaperFont })
```

Supply the actual font file and its CSS weight descriptor. Use an absolute or
data URL so the canvas worker can fetch it; cross-origin servers must
allow CORS. The CSS Font Loading API is required. The face loads before layout
measurement and before `ready`, so text and its boxes use matching metrics.
The selected family belongs to that player; omitting `font` preserves the
standard typography.

## `useMarkgraf(src, opts?)` — custom UI

Markgraf does not draw scene names into the diagram. Render `api.keyframe` in
your own player shell when the current scene name should be visible.

```jsx
import { useMarkgraf } from "@markgrafhq/markgraf-react";

export function Player({ src }) {
  const api = useMarkgraf(src);
  return (
    <div>
      <canvas ref={api.elementRef} style={{ width: 600 }} />
      <button onClick={api.toggle}>{api.playing ? "Pause" : "Play"}</button>
      <button
        disabled={!api.ready}
        onClick={() => api.playPrevious({ duration: 0.8, easing: { bounce: 0 } })}
      >
        Rewind one cue
      </button>
      <input
        type="range"
        min={0}
        max={api.duration}
        step={0.01}
        value={api.time}
        onChange={(e) => api.seek(parseFloat(e.target.value))}
      />
      <span>
        {api.time.toFixed(2)} / {api.duration.toFixed(2)} — {api.keyframe || "—"}
      </span>
    </div>
  );
}
```

### Live node views

The player can replace a node front face with live React content.
Address a node by its DSL ID and, for nested `inside` graphs, by the ancestor
node IDs from outermost to innermost. The path contains ancestors only: a
root-level `api` uses `{ node: "api" }`; `api` inside `system` uses
`{ node: "api", path: ["system"] }`.

Keep the native surface and `api.viewLayer` as siblings in one stable
`position: relative` wrapper. Render the layer for the whole player lifetime,
including when the current array is empty, so adding or removing registrations
does not recreate a transferred canvas:

```jsx
function Player({ src, connected }) {
  const api = useMarkgraf(src, {
    nodeViews: [
      {
        node: "api",
        path: ["system"],
        content: <button onClick={() => alert("live")}>{connected ? "Online" : "Offline"}</button>,
      },
    ],
  });

  return (
    <div style={{ position: "relative", width: 640, height: 360 }}>
      <canvas ref={api.elementRef} style={{ width: "100%", height: "100%" }} />
      {api.viewLayer}
    </div>
  );
}
```

The content box fills the node's declared logical width and height, rather
than its projected screen bounds. A registered face keeps its native outline;
an unregistered face retains its ordinary label fallback. Content stays live
(it is not a screenshot or frozen subtree), preserving React context and
component state across seeks, dives, reverse travel, and fresh JSX at the same
address. During native travel, miniature/background modes, and the
reverse-facing side it is inert; the reverse face is an opaque blank native
back, so neither the label nor a child view shows through. Static exports
retain the DSL representation.

### Returned API

| Field          | Type                                  | Notes                                              |
| -------------- | ------------------------------------- | -------------------------------------------------- |
| `elementRef`   | `Ref<HTMLCanvasElement>`              | attach to a `<canvas>`                             |
| `viewLayer`    | `ReactNode`                           | render beside `elementRef` in the same stable relative wrapper |
| `time`         | `number`                              | seconds, updates each animation frame              |
| `keyframe`     | `string`                              | name of the current scene span                     |
| `playing`      | `boolean`                             |                                                    |
| `duration`     | `number`                              | total seconds; 0 until `ready`                     |
| `ready`        | `boolean`                             | true after parse + layout + first render           |
| `play(options?)` | `(options?: MarkgrafPlaybackOptions) => void` | ordinary playback, optionally directional/looped |
| `pause()`      | `() => void`                          |                                                    |
| `toggle()`     | `() => void`                          |                                                    |
| `seek(t)`      | `(seconds: number) => void`           | clamped to `[0, duration]`; retains playing/paused state |
| `setSpeed(x)`  | `(speed: number) => void`             | `1.0` is normal                                    |
| `cues`, `steps` | readonly cue arrays | stable IDs, scheduler indices, timestamps, and graph paths |
| `seekCue(id)`, `seekStep(name)` | `(string) => void` | seek to an explicit cue or named step |
| `playToCue(id, options?)`, `playToStep(name, options?)` | bounded playback | stop exactly at the selected target |
| `playNext(options?)`, `playPrevious(options?)` | bounded playback | next/previous matching cue, or end/start boundary |
| `onCueEnter(fn)`, `onStepEnter(name, fn)` | return an unsubscribe function | cue events in traversal order |
| `onComplete(fn)` | returns an unsubscribe function | target/boundary completion, not cancellation |
| `nodeAt(clientX, clientY)` | `{ node, path } \| null` | node drawn at a page point; pair it with your own click handler |

### Clickable nodes

`nodeAt` names the node under a page coordinate, using the same silhouette,
clipping and occlusion as hover. Handle the pointer event yourself and ask it
which node was hit:

```jsx
<canvas
  ref={api.elementRef}
  onClick={(e) => {
    const hit = api.nodeAt(e.clientX, e.clientY);
    if (hit?.node === "bank") api.playToStep("charge", { duration: 0.8, easing: {} });
  }}
/>
```

### Finite spring-shaped bounded playback

All four bounded methods accept the same options:

```js
const options = { duration: 0.8, easing: { bounce: 0 } };
api.playToCue(cueId, options);
api.playToStep("received", options);
api.playNext(options);
api.playPrevious(options);
```

`easing: {}` or `easing: { bounce: 0 }` opts into finite, monotonic
spring-shaped motion. The playhead never overshoots the target, lands exactly
at its timestamp, and has zero endpoint velocity. This is built into Markgraf:
no Motion installation, React animation loop, or timers are needed.

The clock starts when the shared engine accepts the command (in the worker for
Canvas). Dropped frames do not extend the move: the first frame at or after its
deadline renders the exact target and emits completion.

- With `easing` or `arrival`, a positive finite `duration` (seconds) wins over
  `speed`. Otherwise the duration is derived once from the distance and the
  normalized supplied speed, or current speed when omitted.
- These options are local to that move. Calling `setSpeed` during it changes
  subsequent runs, not the current move's captured deadline.
- Without either new field, bounded playback remains constant-speed with
  legacy **speed-first** precedence over duration.
- Invalid/nonpositive durations are ignored. Zero-distance moves complete
  immediately without an arrival pulse.
- `stopAt: ["step"]` or `["tokenLine"]` filters next/previous selection; when
  no matching cue remains, those methods move to the end/start boundary.

### Optional arrival emphasis

Playhead bounce must be `0`; other values throw. For a visual bounce, explicitly
select the arriving node instead. For example, if `"received"` is a step and
`"api"` is a node inside `"cluster"`:

```js
api.playToStep("received", {
  duration: 0.8,
  arrival: { node: "api", path: ["cluster"], bounce: 0.25 },
});
```

`arrival` alone also opts into timed spring-shaped playback. It does not infer
a node from the cue, token, or camera. `node` is the exact node ID; `path` is the
ancestor-node path, outermost first, and defaults to `[]` for a root-level node.
Only that node is emphasized. Its scale pulse occupies the last 45% of the
move, grows to `1.08`, then springs back to normal by the deadline. Arrival
`bounce` defaults to `0.25`; finite values are clamped to `[0, 1]`.

### Events and cancellation

Subscribe after `api.ready`; subscriptions made before a player exists are
no-ops. Retain and call each returned unsubscribe function (for example in a
React effect cleanup); register anew after a source remount.

```js
const unsubscribe = api.onComplete(event => {
  console.log(event.reason, event.time); // "target" or "boundary", exact time
});
// Later: unsubscribe();
```

Cue events follow scheduler-index order in the direction of travel, including
coincident cues up to the chosen target, not beyond it. Completion is emitted
exactly once, after cue events and the paused state update. React state becomes
visible on its next render; `event.time` is the authoritative completion time.
Pausing, seeking, starting a replacement move, or unmounting cancels the
current bounded move and clears arrival emphasis without emitting completion.
All seek methods retain the existing playing/paused state; a seek is not a pause.

For readable diagrams, follow the [graph authoring guidance](https://github.com/i-am-the-slime/markgraf#writing-graphs-people-can-follow).

## Single frames — `createFrameRenderer(src, opts?)`

For a picture of one moment rather than playback — a scrub preview over a
timeline, a thumbnail, a poster — prepare the film once and draw any of its
moments at any size. Nothing goes in the page: the film is parsed, laid out
and its fonts loaded once in a worker of its own. Each frame comes back as an
`ImageBitmap`, or is drawn straight into a canvas you own.

```js
import { createFrameRenderer } from "@markgrafhq/markgraf-react";

const frames = createFrameRenderer(src, { theme: "dark", fonts: { regular: "/fonts/Inter.woff2" } });
await frames.ready;            // rejects if the film cannot be prepared
frames.duration;               // seconds, filled in once ready; also frames.steps, frames.cues

// Into a canvas you own: 440×264 pixels at devicePixelRatio 2 is a 220×132 frame.
await frames.drawFrame(canvas, 12.5, { devicePixelRatio: 2 });

// Or as a bitmap of your own.
const bitmap = await frames.renderFrame(12.5, { width: 220, height: 132, devicePixelRatio: 2 });
other.getContext("bitmaprenderer").transferFromImageBitmap(bitmap); // or drawImage, then bitmap.close()

frames.dispose();              // ends the worker; pending and later frames reject
```

`theme`, `transparent` (default `true`), `fonts` and `colors` mean what they
mean for `useMarkgraf`. `devicePixelRatio` defaults to the page's.

- **Any size works.** The bitmap is `round(width × devicePixelRatio)` by
  `round(height × devicePixelRatio)` device pixels; `drawFrame` takes its size
  from the canvas. A frame smaller than a player can frame (200 × 180) is
  never refused: it shows what the smallest player of its shape shows, scaled
  down, and small text may become unreadable.
- **`viewport: { width, height }`** frames the moment as a player that many CSS
  pixels big would, then scales the picture down to the frame. Pass the main
  player's size to preview what it will show.
- **Frames are deterministic.** The same moment and size always draw the same
  pixels: the camera is where the film puts it at that moment, not where a
  playing player's camera has eased to, and travelling labels sit where they
  belong. Times outside the film are clamped to `[0, duration]`; stills and
  sequence diagrams have one picture and a `duration` of `0`.
- **Frames are cheap.** Only the moment is interpreted and drawn; a 220 × 132
  frame at `devicePixelRatio` 2 takes a few milliseconds. Frames are drawn in
  the order asked for; when following a pointer, ask for the next frame once
  the last one arrived.

### `useMarkgrafFrames(src, opts?)`

The same, tied to a component: the film is prepared while the component is
mounted, again when `src` or the options change, and disposed on unmount.

```jsx
function ScrubPreview({ src, time }) {
  const frames = useMarkgrafFrames(src, { theme: "dark" });
  const preview = useRef(null);
  useEffect(() => {
    if (frames.ready) frames.drawFrame(preview.current, time);
  }, [frames.ready, frames.drawFrame, time]);
  return <canvas ref={preview} width={440} height={264} style={{ width: 220, height: 132 }} />;
}
```

It returns `{ ready, duration, cues, steps, renderFrame, drawFrame }`;
`renderFrame` and `drawFrame` are the same functions on every render and draw
with the current film.

## License

MIT
