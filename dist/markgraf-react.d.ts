// Type definitions for @markgrafhq/markgraf-react
// Hand-written — the underlying implementation is compiled from PureScript.

import type { FC, MutableRefObject, ReactNode } from "react";

export type MarkgrafCueKind = "step" | "tokenLine";
export type MarkgrafPlaybackDirection = "auto" | "forward" | "backward";

/** Finite, monotonic spring-shaped playhead easing; it never overshoots. */
export interface MarkgrafPlaybackEasing {
  bounce?: 0;
}

/** Optional visual pulse on exactly one node, independent of the playhead. */
export interface MarkgrafArrival {
  node: string;
  /** Ancestor node IDs, outermost first. Omit for a root-level node. */
  path?: string[];
  /** Defaults to 0.25; finite values are clamped to [0, 1]. */
  bounce?: number;
}

export interface MarkgrafPlaybackOptions {
  direction?: MarkgrafPlaybackDirection;
  speed?: number;
  /** Seconds for a bounded move; with easing/arrival, takes precedence over speed. */
  duration?: number;
  loop?: boolean;
  stopAt?: MarkgrafCueKind[];
  easing?: MarkgrafPlaybackEasing;
  arrival?: MarkgrafArrival;
}

export interface MarkgrafCueBase {
  readonly id: string;
  readonly index: number;
  readonly kind: MarkgrafCueKind;
  readonly time: number;
  readonly endTime: number;
  readonly path: readonly string[];
}

export interface MarkgrafStepCue extends MarkgrafCueBase {
  readonly kind: "step";
  readonly name: string;
}

export interface MarkgrafTokenLineCue extends MarkgrafCueBase {
  readonly kind: "tokenLine";
  readonly tokenIndex: number;
  readonly lineIndex: number;
  readonly text: string;
  readonly from: string;
  readonly to: string;
}

export type MarkgrafCue = MarkgrafStepCue | MarkgrafTokenLineCue;

export interface MarkgrafCompleteEvent {
  readonly reason: "target" | "boundary" | string;
  readonly direction: "forward" | "backward";
  readonly targetId: string;
  readonly targetStep: string;
  readonly reached: boolean;
  readonly time: number;
}

/** A node by its DSL ID and its ancestor node IDs, outermost first. */
export interface MarkgrafNodeAddress {
  readonly node: string;
  readonly path: readonly string[];
}

/**
 * Reactive view of a mounted markgraf player.  `time`, `keyframe`, and
 * `playing` update on every animation frame. Imperative methods address the
 * currently mounted player, including when retained across renders.
 */
export interface MarkgrafApi {
  /**
   * Attach to a `<canvas>`. A worker draws the film directly into it.
   */
  readonly elementRef: MutableRefObject<HTMLCanvasElement | null>;
  /**
   * Render adjacent to `elementRef` inside a stable `position: relative`
   * wrapper. It owns the portal targets for registered node views.
   */
  readonly viewLayer: ReactNode;
  /** Seconds since the start of the animation. */
  readonly time: number;
  /** Name of the scene span currently being rendered. Empty before `ready`. */
  readonly keyframe: string;
  readonly playing: boolean;
  /** Total seconds.  `0` until `ready` is `true`. */
  readonly duration: number;
  /** `true` once parse + layout + first render have completed. */
  readonly ready: boolean;
  readonly cues: readonly MarkgrafCue[];
  readonly steps: readonly MarkgrafStepCue[];
  play(options?: MarkgrafPlaybackOptions): void;
  playWith(options?: MarkgrafPlaybackOptions): void;
  pause(): void;
  toggle(): void;
  /** Clamped to `[0, duration]`. Cancels a bounded move but preserves playing/paused state. */
  seek(seconds: number): void;
  seekCue(cueId: string): void;
  seekStep(stepName: string): void;
  playToCue(cueId: string, options?: MarkgrafPlaybackOptions): void;
  playToStep(stepName: string, options?: MarkgrafPlaybackOptions): void;
  playNext(options?: MarkgrafPlaybackOptions): void;
  playPrevious(options?: MarkgrafPlaybackOptions): void;
  /**
   * Plays the part of the film that source lines `line` to `endLine` (1-based)
   * make, again and again, with a short rest on its last frame. A seek or a
   * bounded move ends the loop. Lines that make nothing end it too.
   */
  loopLines(line: number, endLine: number): void;
  /** Ends a loop that `loopLines` started; the film goes on from where it is. */
  endLoop(): void;
  /** `1.0` is normal. Does not change an opted-in move's captured deadline. */
  setSpeed(speed: number): void;
  onCueEnter(callback: (cue: MarkgrafCue) => void): () => void;
  onStepEnter(stepName: string, callback: (cue: MarkgrafStepCue) => void): () => void;
  onComplete(callback: (event: MarkgrafCompleteEvent) => void): () => void;
  /**
   * The node drawn under a page coordinate (e.g. a click's `clientX`/`clientY`),
   * or `null` over empty space. `path` holds ancestor node IDs, outermost first.
   */
  nodeAt(clientX: number, clientY: number): MarkgrafNodeAddress | null;
}

/**
 * Live React content registered to one logical diagram node. `path` is the
 * ancestor-node address, outermost first; omit it for a root-level node.
 */
export interface MarkgrafNodeView {
  node: string;
  path?: string[];
  content: ReactNode;
}

/**
 * The typeface of a film's text: `typeface: "serif"` for the serif Markgraf
 * brings along, or the faces of your own, each a font file URL the browser can load
 * (WOFF2, WOFF, TTF or OTF), and of a monospace for `code` in labels. Any face
 * may be left out: italic text falls back to the regular face slanted, bold
 * text to the regular face emboldened, and bold italic to the italic or bold
 * face; the mono faces stand in for one another the same way. Without mono
 * faces, code keeps the theme's monospace. A film's own `font` lines win over
 * these, its text faces over `regular`…`boldItalic` and its mono faces over
 * `mono`…`monoBoldItalic`.
 */
export interface MarkgrafFonts {
  /** The bundled serif. Your own text faces, when given, win over it. */
  typeface?: "serif";
  regular?: string;
  bold?: string;
  italic?: string;
  boldItalic?: string;
  mono?: string;
  monoBold?: string;
  monoItalic?: string;
  monoBoldItalic?: string;
}

export interface UseMarkgrafOptions {
  /** Visual theme. `"light"` (default), `"dark"`, or `"blueprint"`. */
  theme?: "light" | "dark" | "blueprint";
  /**
   * Defaults to `true`: leave the outer canvas surface transparent.
   * Pass `false` to paint the selected theme's paper.
   */
  transparent?: boolean;
  /** Pass `true` to tint the node under the pointer. Off by default. */
  hover?: boolean;
  /** When `true`, the player holds on its current frame; `false` resumes. */
  paused?: boolean;
  /** Live React content for selected canvas node front faces. */
  nodeViews?: readonly MarkgrafNodeView[];
  /**
   * Draw this player's text in these faces, loaded before measuring or
   * drawing. Relative URLs resolve against the page. A film's own `font`
   * header lines win over these; omitted, the theme's fonts are used.
   */
  fonts?: MarkgrafFonts;
  /**
   * Colours for roles, e.g. `{ accent: "#E3EA5E" }`. `accent` is the
   * travelling dot, its chip and trail; `danger`, `store`, `external` and the
   * other box roles take theirs. Values are `#hex` or `oklch(l c h)`. A film's
   * own `color` header lines win over these; unreadable values are reported
   * and ignored.
   */
  colors?: Record<string, string>;
}

/**
 * Mount a markgraf player and drive it imperatively. To use `nodeViews`, keep
 * the canvas and returned `viewLayer` as siblings in one stable relative
 * wrapper:
 *
 * ```tsx
 * const api = useMarkgraf(src, {
 *   nodeViews: [{ node: "api", path: ["system"], content: <Status /> }],
 * });
 * return <div style={{ position: "relative" }}>
 *   <canvas ref={api.elementRef} />
 *   {api.viewLayer}
 * </div>;
 * ```
 *
 * The host box fills the node's declared logical width and height. Registered
 * faces retain their native outline while unregistered faces retain their
 * ordinary label fallback. Host content remains live rather than frozen and is
 * inert while travelling or backgrounded. The native reverse-facing back is
 * opaque and blank.
 *
 * When `src` changes the player is torn down and re-mounted.
 */
export function useMarkgraf(src: string, opts?: UseMarkgrafOptions): MarkgrafApi;

export type MarkgrafPlayerProps = {
      src: string;
      theme?: "light" | "dark" | "blueprint";
      /** Defaults to `true`: leave the outer surface transparent; `false` paints theme paper. */
      transparent?: boolean;
      /** Pass `true` to tint the node under the pointer. Off by default. */
      hover?: boolean;
      width?: number;
      height?: number;
      paused?: boolean;
      nodeViews?: readonly MarkgrafNodeView[];
      fonts?: MarkgrafFonts;
      /** Colours for roles, e.g. `{ accent: "#E3EA5E" }`; see `UseMarkgrafOptions.colors`. */
      colors?: Record<string, string>;
    };

/**
 * Minimal player. Its outer canvas surface is transparent by
 * default; pass `transparent={false}` to paint theme paper. When `nodeViews`
 * are supplied it owns the stable relative wrapper and overlay layer
 * automatically.
 */
export const MarkgrafPlayer: FC<MarkgrafPlayerProps>;

/** How every frame of a film looks. Each option means what it means for `useMarkgraf`. */
export interface MarkgrafFrameRendererOptions {
  /** Visual theme. `"light"` (default), `"dark"`, or `"blueprint"`. */
  theme?: "light" | "dark" | "blueprint";
  /**
   * Defaults to `true`: frames are transparent outside the film's ink. Pass
   * `false` to paint the theme's paper.
   */
  transparent?: boolean;
  /** Draw the film's text in these faces; a film's own `font` lines win. */
  fonts?: MarkgrafFonts;
  /** Colours for roles, e.g. `{ accent: "#E3EA5E" }`; a film's own `color` lines win. */
  colors?: Record<string, string>;
}

/** How one frame is framed and how dense its pixels are. */
export interface MarkgrafDrawFrameOptions {
  /** Device pixels per CSS pixel. Defaults to the page's `devicePixelRatio`. */
  devicePixelRatio?: number;
  /**
   * Frame the moment as a player this many CSS pixels big would frame it,
   * then scale that composition to the frame. Without it, a frame shows what
   * a player of its own size shows, or for a size smaller than a player can
   * frame (200 × 180), the framing of the smallest player of the same shape.
   * Pass the main player's size to preview what it will show.
   */
  viewport?: { width: number; height: number };
}

/** The size of one frame. */
export interface MarkgrafFrameOptions extends MarkgrafDrawFrameOptions {
  /** CSS pixels. Any positive size works. */
  width: number;
  /** CSS pixels. Any positive size works. */
  height: number;
}

/**
 * A film prepared once — parsed, laid out, its fonts loaded — in a worker of
 * its own, ready to draw any of its moments. No DOM element is involved.
 */
export interface MarkgrafFrameRenderer {
  /** Resolves when the film is prepared; rejects when it cannot be (a film that does not parse, say). */
  readonly ready: Promise<void>;
  /** Total seconds. `0` until `ready` resolves, and for stills and sequence diagrams. */
  readonly duration: number;
  /** The film's cues. Empty until `ready` resolves. */
  readonly cues: readonly MarkgrafCue[];
  /** The film's named steps. Empty until `ready` resolves. */
  readonly steps: readonly MarkgrafStepCue[];
  /**
   * The film at `time` seconds (clamped to `[0, duration]`), as a bitmap
   * `round(width × devicePixelRatio)` by `round(height × devicePixelRatio)`
   * device pixels. The same moment and size always draw the same pixels: the
   * camera is where the film puts it at that moment, not where a playing
   * player's camera has eased to. Waits for `ready`. Rejects for a size that
   * is not positive, and once the renderer is disposed. The caller owns the
   * bitmap and should `close()` it when done.
   */
  renderFrame(time: number, options: MarkgrafFrameOptions): Promise<ImageBitmap>;
  /**
   * Draws the frame at `time` into a canvas you own, replacing its whole
   * bitmap: a canvas of 440 × 264 pixels with `devicePixelRatio: 2` shows a
   * 220 × 132 frame. Otherwise as `renderFrame`.
   */
  drawFrame(
    canvas: OffscreenCanvas | HTMLCanvasElement,
    time: number,
    options?: MarkgrafDrawFrameOptions,
  ): Promise<void>;
  /** Ends the worker. Frames still being drawn, and any asked for later, reject. */
  dispose(): void;
}

/**
 * Prepare a film for drawing single frames, e.g. a scrub preview over a
 * timeline:
 *
 * ```ts
 * const frames = createFrameRenderer(src, { theme: "dark" });
 * await frames.ready;
 * await frames.drawFrame(previewCanvas, 12.5, { devicePixelRatio: 2 });
 * const bitmap = await frames.renderFrame(12.5, { width: 220, height: 132 });
 * frames.dispose();
 * ```
 */
export function createFrameRenderer(src: string, opts?: MarkgrafFrameRendererOptions): MarkgrafFrameRenderer;

/** What `useMarkgrafFrames` returns on every render. */
export interface MarkgrafFrames {
  /** `true` once the current film is prepared. */
  readonly ready: boolean;
  /** Total seconds. `0` until `ready`. */
  readonly duration: number;
  readonly cues: readonly MarkgrafCue[];
  readonly steps: readonly MarkgrafStepCue[];
  /**
   * As `MarkgrafFrameRenderer.renderFrame`, with whichever film is current.
   * The same function on every render. Rejects while the component is not
   * mounted.
   */
  renderFrame(time: number, options: MarkgrafFrameOptions): Promise<ImageBitmap>;
  /** As `MarkgrafFrameRenderer.drawFrame`, with whichever film is current; the same function on every render. */
  drawFrame(
    canvas: OffscreenCanvas | HTMLCanvasElement,
    time: number,
    options?: MarkgrafDrawFrameOptions,
  ): Promise<void>;
}

/**
 * A frame renderer for as long as the component is mounted. A new `src` or
 * look prepares the film again; unmounting disposes it.
 */
export function useMarkgrafFrames(src: string, opts?: MarkgrafFrameRendererOptions): MarkgrafFrames;
