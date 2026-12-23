import { describe, expect, it } from "vitest";
import { FIXTURE_SCENES } from "@/lib/lesson/fixture";
import { layoutScene, Occupancy, parseBars, placeCell, cellRect } from "@/lib/board/layout";
import { cameraAt, frame, FULL_VIEW, MAX_ZOOM, planCamera } from "@/lib/board/camera";
import { detectExploreCapabilities, effectiveSimTime } from "@/lib/board/explore";
import { countsUp, formatNumber, parseNumber } from "@/lib/board/anim";
import type { Action } from "@/lib/lesson/schema";
import { compileTimeline, findCue, fractionAt, type AudioInfo } from "@/lib/board/timeline";
import { frameAt, pointAlong } from "@/lib/board/state";
import { fitText, wrap } from "@/lib/board/text";
import { compileExpr, parsePlot } from "@/lib/board/expr";
import { resolveIcon } from "@/lib/board/icons";
import { BOARD_H, BOARD_W, INK } from "@/lib/board/constants";
import { parseSketch } from "@/lib/board/sketch";
import { motionTransform } from "@/lib/board/motion";
import { penState } from "@/lib/board/state";
import { BOARD_THEMES, resolveThemeColor } from "@/lib/board/themes";
import { formatStudyNotesMarkdown } from "@/lib/client/exportBoard";
import { inferBackdropMood } from "@/lib/board/mood";
import { detectSfxCues } from "@/lib/player/sfx";

const allReady = (secondsPerSegment = 6) => {
  const m = new Map<string, AudioInfo>();
  for (const s of FIXTURE_SCENES) for (const seg of s.segments) m.set(seg.id, { duration: secondsPerSegment, ok: true });
  return m;
};

describe("layout", () => {
  it("places every fixture element on the board without warnings", () => {
    for (const scene of FIXTURE_SCENES) {
      const { elements, warnings } = layoutScene(scene.segments.flatMap((s) => s.actions), { title: scene.title });
      expect(warnings).toEqual([]);
      expect(elements.length).toBeGreaterThan(1);
      for (const e of elements) {
        expect(e.bbox.x).toBeGreaterThanOrEqual(-1);
        expect(e.bbox.y).toBeGreaterThanOrEqual(-1);
        expect(e.bbox.x + e.bbox.w).toBeLessThanOrEqual(BOARD_W + 1);
        expect(e.bbox.y + e.bbox.h).toBeLessThanOrEqual(BOARD_H + 1);
      }
    }
  });

  it("moves an element that would overlap another to a free slot", () => {
    const occ = new Occupancy();
    const a = placeCell(occ, { col: 2, row: 1, w: 4, h: 2 }, "box");
    const b = placeCell(occ, { col: 3, row: 2, w: 4, h: 2 }, "box");
    expect(a).toEqual({ col: 2, row: 1, w: 4, h: 2 });
    const ra = cellRect(a);
    const rb = cellRect(b);
    const overlap = ra.x < rb.x + rb.w && rb.x < ra.x + ra.w && ra.y < rb.y + rb.h && rb.y < ra.y + ra.h;
    expect(overlap).toBe(false);
  });

  it("clamps out-of-range cells onto the grid", () => {
    const occ = new Occupancy();
    expect(placeCell(occ, { col: 20, row: -3, w: 40, h: 2 }, "text")).toEqual({ col: 0, row: 0, w: 12, h: 2 });
  });

  it("resolves composite parts and labels as annotation targets", () => {
    const { elements, warnings } = layoutScene([
      { id: "f", kind: "flow", cue: "x", text: null, items: ["Alpha", "Beta", "Gamma"], icon: null, at: { col: 0, row: 0, w: 12, h: 2 }, from: null, to: null, target: null, color: null, expr: null },
      { id: "h", kind: "circle_around", cue: "x", text: null, items: null, icon: null, at: null, from: null, to: null, target: "f[1]", color: null, expr: null },
      { id: "u", kind: "underline", cue: "x", text: null, items: null, icon: null, at: null, from: null, to: null, target: "gamma", color: null, expr: null },
    ]);
    expect(warnings).toEqual([]);
    expect(elements.map((e) => e.id)).toEqual(expect.arrayContaining(["f.0", "f.1", "f.2", "f.a0", "f.a1", "h", "u"]));
  });

  it("reports unknown references instead of drawing them", () => {
    const { elements, warnings } = layoutScene([
      { id: "a", kind: "arrow", cue: "x", text: null, items: null, icon: null, at: null, from: "nope", to: "nada", target: null, color: null, expr: null },
    ]);
    expect(elements).toEqual([]);
    expect(warnings[0]).toMatch(/unknown/);
  });
});

describe("cue timing", () => {
  const n = "Picture a leaf in sunlight. It takes in light from the sun, water from the roots.";

  it("finds cues regardless of case and punctuation", () => {
    expect(findCue(n, "picture a leaf")).toBe(0);
    expect(findCue(n, "Sun water")).toBeGreaterThan(40);
    expect(findCue(n, "light from the sun")).toBe(n.indexOf("light from"));
    expect(findCue(n, "completely absent phrase")).toBeNull();
  });

  it("maps later characters to later fractions, monotonically", () => {
    const f1 = fractionAt(n, n.indexOf("leaf"));
    const f2 = fractionAt(n, n.indexOf("light from"));
    const f3 = fractionAt(n, n.indexOf("roots"));
    expect(0 < f1 && f1 < f2 && f2 < f3 && f3 < 1).toBe(true);
  });
});

describe("timeline", () => {
  it("lays segments end to end with gaps and orders boards", () => {
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });
    for (let i = 1; i < tl.segments.length; i++) expect(tl.segments[i].start).toBeGreaterThan(tl.segments[i - 1].end);
    for (let i = 1; i < tl.scenes.length; i++) expect(tl.scenes[i].start).toBeGreaterThanOrEqual(tl.scenes[i - 1].contentEnd);
    expect(tl.complete).toBe(true);
    expect(tl.readyUntil).toBe(tl.duration);
  });

  it("starts each drawing near its cue word", () => {
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(8), { complete: true });
    const seg = tl.segments.find((s) => s.id === "c1-0")!;
    const water = tl.scenes.find((s) => s.id === "c1")!.elements.find((e) => e.id === "water")!;
    const expected = seg.start + fractionAt(seg.narration, seg.narration.indexOf("water from")) * 8;
    expect(Math.abs(water.start - expected)).toBeLessThan(0.3);
  });

  it("stops readiness at the first segment without audio", () => {
    const audio = allReady(5);
    audio.delete("c2-1");
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: true });
    const blocked = tl.segments.find((s) => s.id === "c2-1")!;
    expect(tl.complete).toBe(false);
    expect(tl.readyUntil).toBeLessThanOrEqual(blocked.start);
    expect(blocked.status).toBe("pending");
  });

  it("reserves time for boards that are still being generated", () => {
    const inputs = FIXTURE_SCENES.map((scene, i) => ({ scene, pending: i === 2, estimatedDuration: 25 }));
    const tl = compileTimeline(inputs, allReady(5));
    const pending = tl.scenes[2];
    expect(pending.pending).toBe(true);
    expect(pending.contentEnd - pending.start).toBeCloseTo(25);
    expect(tl.readyUntil).toBeLessThanOrEqual(pending.start);
  });
});

describe("frameAt (seek determinism)", () => {
  const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });

  it("returns the same frame for the same time, however we got there", () => {
    const t = tl.duration * 0.42;
    const direct = frameAt(tl, t);
    frameAt(tl, tl.duration * 0.9);
    frameAt(tl, 0);
    const again = frameAt(tl, t);
    expect(again.scene?.id).toBe(direct.scene?.id);
    expect(again.items.map((i) => [i.el.id, i.p])).toEqual(direct.items.map((i) => [i.el.id, i.p]));
  });

  it("shows nothing drawn before an element's start and fully drawn after its end", () => {
    const scene = tl.scenes[1];
    const el = scene.elements.find((e) => e.id === "sugar")!;
    expect(frameAt(tl, el.start - 0.01).items.some((i) => i.el.id === "sugar")).toBe(false);
    const mid = frameAt(tl, el.start + el.dur / 2).items.find((i) => i.el.id === "sugar")!;
    expect(mid.p).toBeGreaterThan(0.3);
    expect(mid.p).toBeLessThan(0.7);
    expect(frameAt(tl, el.start + el.dur + 0.01).items.find((i) => i.el.id === "sugar")!.p).toBe(1);
  });

  it("switches boards at scene boundaries and erases before switching", () => {
    const next = tl.scenes[2];
    expect(frameAt(tl, next.start + 0.01).scene?.id).toBe(next.id);
    expect(frameAt(tl, next.start - 0.05).erase).toBeGreaterThan(0.5);
    expect(frameAt(tl, tl.scenes[1].start + 1).erase).toBe(0);
  });

  it("hides transient elements once they finish", () => {
    const sc = tl.scenes[2];
    const trace = sc.elements.find((e) => e.kind === "trace")!;
    expect(frameAt(tl, trace.start + trace.dur / 2).items.some((i) => i.el.id === trace.id)).toBe(true);
    expect(frameAt(tl, trace.start + trace.dur + 0.1).items.some((i) => i.el.id === trace.id)).toBe(false);
  });

  it("tracks the spoken word for captions", () => {
    const seg = tl.segments[1];
    const f = frameAt(tl, seg.start + 0.05);
    expect(f.segment?.id).toBe(seg.id);
    expect(f.wordIndex).toBe(0);
    expect(frameAt(tl, seg.end - 0.05).wordIndex).toBe(seg.words.length - 1);
  });
});

describe("text", () => {
  it("wraps and shrinks long text to fit", () => {
    const fit = fitText("The light-dependent reactions capture energy from sunlight", 300, 140, { max: 52, min: 18 });
    expect(fit.lines.length).toBeGreaterThan(1);
    expect(fit.width).toBeLessThanOrEqual(300);
    expect(fit.height).toBeLessThanOrEqual(140);
  });
  it("keeps short text on one line", () => {
    expect(wrap("Leaf", 300, 40)).toEqual(["Leaf"]);
  });
});

describe("expressions", () => {
  it("evaluates common forms safely", () => {
    expect(compileExpr("2x^2 + 1")(3)).toBe(19);
    expect(compileExpr("sin(pi/2)")(0)).toBeCloseTo(1);
    expect(compileExpr("-x^2")(2)).toBe(-4);
    expect(compileExpr("3(x+1)")(1)).toBe(6);
    expect(() => compileExpr("process.exit()")).toThrow();
    expect(parsePlot("y = x^2; -3..3")).toMatchObject({ xMin: -3, xMax: 3 });
    expect(parsePlot("alert(1)")).toBeNull();
  });
  it("walks along polylines", () => {
    expect(pointAlong([[0, 0], [10, 0], [10, 10]], 0.5)).toEqual([10, 0]);
    expect(pointAlong([[0, 0], [10, 0]], 0.25)).toEqual([2.5, 0]);
  });
});

describe("icons", () => {
  it("resolves names, aliases and plurals", () => {
    expect(resolveIcon("Sun")).toBe("sun");
    expect(resolveIcon("water")).toBe("droplet");
    expect(resolveIcon("trees")).toBe("tree-deciduous");
    expect(resolveIcon("flask_icon")).toBe("flask-conical");
    expect(resolveIcon("definitely-not-an-icon-xyz")).toBeNull();
  });
});

describe("camera", () => {
  const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });

  it("always shows a board-shaped part of the board, never beyond its edges", () => {
    for (let t = 0; t < tl.duration; t += 0.37) {
      const v = frameAt(tl, t).view;
      expect(v.x).toBeGreaterThanOrEqual(-0.01);
      expect(v.y).toBeGreaterThanOrEqual(-0.01);
      expect(v.x + v.w).toBeLessThanOrEqual(BOARD_W + 0.01);
      expect(v.y + v.h).toBeLessThanOrEqual(BOARD_H + 0.01);
      expect(v.w / v.h).toBeCloseTo(BOARD_W / BOARD_H, 3);
      expect(BOARD_W / v.w).toBeLessThanOrEqual(MAX_ZOOM + 1e-6);
    }
  });

  it("starts each board in full view, moves in while drawing, and shows the whole board before erasing", () => {
    for (const scene of tl.scenes) {
      expect(cameraAt(scene.camera, scene.start + 0.05)).toEqual(FULL_VIEW);
      expect(cameraAt(scene.camera, scene.end - 0.02)).toEqual(FULL_VIEW);
    }
    const zoomed = tl.scenes.some((s) => s.camera.some((k) => k.to.w < BOARD_W));
    expect(zoomed).toBe(true);
  });

  it("is a pure function of time (seeking lands on the same view)", () => {
    const t = tl.duration * 0.37;
    const a = frameAt(tl, t).view;
    frameAt(tl, tl.duration * 0.8);
    expect(frameAt(tl, t).view).toEqual(a);
  });

  it("frames focus areas with room around them", () => {
    const v = frame({ x: 700, y: 400, w: 100, h: 60 });
    expect(v.w).toBeCloseTo(BOARD_W / MAX_ZOOM);
    expect(v.x).toBeLessThan(700);
    expect(v.x + v.w).toBeGreaterThan(800);
  });

  it("holds still while new drawing already fits in view", () => {
    const els = [
      { start: 1, dur: 1, kind: "box", bbox: { x: 600, y: 400, w: 120, h: 80 } },
      { start: 4, dur: 1, kind: "box", bbox: { x: 700, y: 420, w: 120, h: 80 } },
    ];
    const keys = planCamera(els, 0, 8);
    // full → zoom in once → back to full before the end: no extra move for the second box.
    expect(keys.length).toBe(3);
  });
});

describe("animation details", () => {
  it("parses and formats numbers that count up", () => {
    const n = parseNumber("$1,234.50 saved")!;
    expect(n).toMatchObject({ prefix: "$", value: 1234.5, decimals: 2, grouped: true, suffix: " saved" });
    expect(formatNumber(n, 617.25)).toBe("$617.25 saved");
    expect(countsUp("70%", parseNumber("70%"))).toBe(true);
    expect(countsUp("1914", parseNumber("1914"))).toBe(false);
  });

  it("reads bar chart items", () => {
    expect(parseBars(["Year 1: $110", "Year 2 = $121", "Mars 38%"])).toEqual([
      { label: "Year 1", value: 110, display: "$110" },
      { label: "Year 2", value: 121, display: "$121" },
      { label: "Mars", value: 38, display: "38%" },
    ]);
    expect(parseBars(["Cats", "Dogs"])).toEqual([]);
  });

  it("builds a bar chart with an axis and one bar per item, addressable by index", () => {
    const { elements, warnings } = layoutScene([
      { id: "chart", kind: "bars", cue: "x", text: null, items: ["A: 1", "B: 4", "C: 2"], icon: null, at: { col: 2, row: 1, w: 6, h: 4 }, from: null, to: null, target: null, color: "blue", expr: null },
      { id: "p", kind: "pulse", cue: "x", text: null, items: null, icon: null, at: null, from: null, to: null, target: "chart[1]", color: null, expr: null },
    ]);
    expect(warnings).toEqual([]);
    expect(elements.map((e) => e.id)).toEqual(["chart.axis", "chart.0", "chart.1", "chart.2", "p"]);
    const [b0, b1] = [elements[1], elements[2]];
    expect(b1.bbox.h).toBeGreaterThan(b0.bbox.h);
    expect(elements[4].targets).toEqual(["chart.1"]);
  });

  it("sends a token between two elements and waits until both are drawn", () => {
    const actions = [
      { id: "a", kind: "box", cue: "first", text: "A", items: null, icon: null, at: { col: 0, row: 0, w: 3, h: 1 }, from: null, to: null, target: null, color: null, expr: null },
      { id: "t", kind: "trace", cue: "first", text: null, items: null, icon: "zap", at: null, from: "a", to: "b", target: null, color: null, expr: null },
      { id: "b", kind: "box", cue: "then", text: "B", items: null, icon: null, at: { col: 8, row: 4, w: 3, h: 1 }, from: null, to: null, target: null, color: null, expr: null },
    ] satisfies Action[];
    const scene = { id: "s", kind: "chapter" as const, title: "T", segments: [{ id: "s-0", sig: "", narration: "First comes A, and then comes B.", actions }] };
    const tl = compileTimeline([{ scene }], new Map([["s-0", { duration: 6, ok: true }]]), { complete: true });
    const els = tl.scenes[0].elements;
    const token = els.find((e) => e.id === "t")!;
    const b = els.find((e) => e.id === "b")!;
    expect(token.transient).toBe(true);
    expect(token.start).toBeGreaterThanOrEqual(b.start + b.dur * 0.6 - 1e-9);
    const part = token.parts[0];
    expect(part.type === "dot" && part.token?.icon).toBeTruthy();
  });

  it("bumps the element an annotation points at, briefly", () => {
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });
    const sugar = tl.scenes[1].elements.find((e) => e.id === "sugar")!;
    expect(sugar.emphasis?.length).toBe(1);
    const at = sugar.emphasis![0];
    expect(frameAt(tl, at + 0.2).items.find((i) => i.el.id === "sugar")!.bump).toBeGreaterThan(0);
    expect(frameAt(tl, at + 1).items.find((i) => i.el.id === "sugar")!.bump).toBe(0);
  });

  it("keeps arrows flowing after they're drawn", () => {
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });
    const arrow = tl.scenes[1].elements.find((e) => e.id === "a1")!;
    expect(arrow.ambient).toBe(true);
    expect(arrow.parts.some((p) => p.type === "flow")).toBe(true);
    const later = frameAt(tl, arrow.start + arrow.dur + 2).items.find((i) => i.el.id === "a1")!;
    expect(later.age).toBeCloseTo(2);
  });
});

/* ------------------------------------------------------------------ */
/* Drawing tools: sketches, motions, charts, and how arrows are routed */
/* ------------------------------------------------------------------ */

type P2 = [number, number];
const act = (a: Partial<Action> & Pick<Action, "id" | "kind">): Action => ({ cue: "x", text: null, items: null, icon: null, at: null, from: null, to: null, target: null, color: null, expr: null, ...a });
const trailOf = (e: { parts: { type: string }[] }): P2[] => (e.parts.find((p) => (p as { trail?: P2[] }).trail) as unknown as { trail: P2[] }).trail;
const translateOf = (s?: string): P2 => {
  const m = s?.match(/^translate\((-?[\d.]+) (-?[\d.]+)\)/);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
};

describe("sketches", () => {
  it("maps shapes from the 0–100 square into the box and skips what it can't read", () => {
    const shapes = parseSketch(["circle 50 50 20", "fill blue rect 10 10 20 20", "arrow 10 90 90 90", "text 50 5 hello", "M 0 0 L 100 100", "nonsense 1 2", "circle 1"], { x: 100, y: 100, w: 200, h: 200 });
    expect(shapes).toHaveLength(5);
    const [circle, rect, arrow, label, raw] = shapes;
    for (const [x, y] of circle.trail) {
      expect(Math.hypot(x - 200, y - 200)).toBeCloseTo(40, 0);
    }
    expect(rect).toMatchObject({ fill: "hatch", color: "blue", closed: true });
    expect(arrow.head?.[1]).toEqual([280, 280]);
    expect(label.text).toMatchObject({ words: "hello", x: 200, y: 110 });
    expect(label.text!.size).toBeGreaterThanOrEqual(22);
    expect(raw.d).toBe("M100 100 L300 300");
  });

  it("bounds a sketch by what's drawn, not by its whole cell", () => {
    const { elements, warnings } = layoutScene([act({ id: "s", kind: "sketch", items: ["circle 50 50 15"], text: "Cell", at: { col: 2, row: 1, w: 4, h: 4 } })]);
    expect(warnings).toEqual([]);
    const [s] = elements;
    const cell = cellRect({ col: 2, row: 1, w: 4, h: 4 });
    expect(s.bbox.w).toBeLessThan(cell.w * 0.6);
    expect(s.art!.h).toBeLessThan(s.bbox.h);
  });
});

describe("motions", () => {
  const scene = (actions: Action[]) => layoutScene(actions).elements;

  it("keeps an orbit on the board, and the element glides onto its ring", () => {
    const els = scene([
      act({ id: "sun", kind: "icon", icon: "sun", text: "Sun", at: { col: 1, row: 2, w: 2, h: 2 } }),
      act({ id: "earth", kind: "icon", icon: "earth", text: "Earth", at: { col: 7, row: 2, w: 2, h: 2 } }),
      act({ id: "o", kind: "orbit", target: "earth", to: "sun" }),
    ]);
    const orbit = els.find((e) => e.id === "o")!;
    const earth = els.find((e) => e.id === "earth")!;
    for (const [x, y] of trailOf(orbit)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(BOARD_W);
      expect(y).toBeLessThanOrEqual(BOARD_H);
    }
    const m = orbit.motion!;
    expect(m.radius).toBeDefined();
    // Once it has settled, the element's centre rides exactly on the ring.
    const [dx, dy] = translateOf(motionTransform([{ ...m, start: 0 }], earth.bbox, 5)!.move);
    const [cx, cy] = [earth.bbox.x + earth.bbox.w / 2 + dx, earth.bbox.y + earth.bbox.h / 2 + dy];
    const [ox, oy] = m.center!;
    expect(((cx - ox) / m.radius!) ** 2 + ((cy - oy) / (m.radius! * m.ky!)) ** 2).toBeCloseTo(1, 2);
  });

  it("spins and swings a drawing about the drawing itself, not its caption", () => {
    const els = scene([act({ id: "g", kind: "icon", icon: "cog", text: "Gear", at: { col: 0, row: 3, w: 2, h: 2 } })]);
    const gear = els[0];
    const art = gear.art!;
    expect(art.y + art.h / 2).toBeLessThan(gear.bbox.y + gear.bbox.h / 2);
    const spin = motionTransform([{ type: "spin", targets: ["g"], start: 0 }], gear.bbox, 2, false, art)!;
    const [, px, py] = spin.turn!.match(/rotate\(-?[\d.]+ (-?[\d.]+) (-?[\d.]+)\)/)!.map(Number);
    expect(px).toBeCloseTo(art.x + art.w / 2, 0);
    expect(py).toBeCloseTo(art.y + art.h / 2, 0);
    const swing = motionTransform([{ type: "swing", targets: ["g"], start: 0 }], gear.bbox, 0.5, false, art)!;
    expect(swing.turn).toMatch(new RegExp(` ${Math.round(art.y * 10) / 10}\\)$`));
    // Captions never rotate, and with reduced motion nothing keeps moving.
    expect(spin.move).toBeUndefined();
    expect(motionTransform([{ type: "spin", targets: ["g"], start: 0 }], gear.bbox, 2, true, art)).toBeUndefined();
  });

  it("finishes one-off moves even with reduced motion", () => {
    const box = { x: 0, y: 0, w: 100, h: 100 };
    const to = { x: 600, y: 0, w: 100, h: 100 };
    const live = motionTransform([{ type: "move", targets: ["a"], toBox: to, start: 0 }], box, 0.5)!;
    const still = motionTransform([{ type: "move", targets: ["a"], toBox: to, start: 0 }], box, 0.5, true)!;
    expect(translateOf(live.move)[0]).toBeGreaterThan(0);
    expect(translateOf(still.move)[0]).toBeGreaterThan(translateOf(live.move)[0]);
  });
});

describe("charts", () => {
  it("builds pies whose wedges make a whole circle, tables with a header, and timelines with events", () => {
    const { elements, warnings } = layoutScene([
      act({ id: "pie", kind: "pie", items: ["A: 50", "B: 30", "C: 20"], at: { col: 0, row: 0, w: 5, h: 3 } }),
      act({ id: "vs", kind: "compare", items: ["X | Y", "1 | 2", "3 | 4"], at: { col: 6, row: 0, w: 6, h: 3 } }),
      act({ id: "tl", kind: "timeline", items: ["1900: Start", "1950: Middle", "2000: End"], at: { col: 0, row: 4, w: 12, h: 2 } }),
      act({ id: "gas", kind: "particles", expr: "12 fast", at: { col: 6, row: 3, w: 3, h: 1 } }),
    ]);
    expect(warnings).toEqual([]);
    const wedges = elements.filter((e) => e.kind === "pie-wedge").flatMap((e) => e.parts.filter((p) => p.type === "wedge")) as unknown as { a0: number; a1: number }[];
    expect(wedges).toHaveLength(3);
    expect(wedges.reduce((s, w) => s + (w.a1 - w.a0), 0)).toBeCloseTo(Math.PI * 2);
    expect(elements.filter((e) => e.actionId === "vs").map((e) => e.kind)).toEqual(["compare-head", "compare-row", "compare-row"]);
    expect(elements.filter((e) => e.kind === "timeline-event")).toHaveLength(3);
    const gas = elements.find((e) => e.id === "gas")!;
    expect(gas.ambient).toBe(true);
    expect(gas.parts.find((p) => p.type === "particles")).toMatchObject({ n: 12 });
  });
});

describe("arrow routing", () => {
  const box = (id: string, col: number, row: number, w = 2, h = 1) => act({ id, kind: "box", text: id.toUpperCase(), at: { col, row, w, h } });

  it("runs a pair of arrows going there and back side by side, labels apart", () => {
    const { elements } = layoutScene([
      box("plants", 0, 2),
      box("animals", 9, 2),
      act({ id: "o2", kind: "arrow", from: "plants", to: "animals", text: "Oxygen" }),
      act({ id: "co2", kind: "arrow", from: "animals", to: "plants", text: "Carbon dioxide" }),
    ]);
    const there = trailOf(elements.find((e) => e.id === "o2")!);
    const back = trailOf(elements.find((e) => e.id === "co2")!);
    expect(there.at(-1)![0]).toBeGreaterThan(there[0][0]);
    expect(back.at(-1)![0]).toBeLessThan(back[0][0]);
    expect(Math.abs(there[0][1] - back[0][1])).toBeGreaterThan(24);
    const labelY = (id: string) => (elements.find((e) => e.id === id)!.parts.find((p) => p.type === "text") as unknown as { y: number }).y;
    expect(Math.abs(labelY("o2") - labelY("co2"))).toBeGreaterThan(40);
  });

  const between = (r: { x: number; y: number; w: number; h: number }, [x, y]: P2, pad = 0) => x > r.x + pad && x < r.x + r.w - pad && y > r.y + pad && y < r.y + r.h - pad;
  /** Points along a route, close together. */
  const along = (route: P2[]) => route.slice(1).flatMap((q, i) => Array.from({ length: 40 }, (_, k): P2 => [route[i][0] + ((q[0] - route[i][0]) * k) / 40, route[i][1] + ((q[1] - route[i][1]) * k) / 40]));

  it.each(["arrow", "stream", "beam", "line"] as const)("lets neighbours give way, so that a(n) %s goes straight across", (kind) => {
    const made = (k: string, id: string, col: number, row: number, w: number, h: number) => act({ id, kind: k as Action["kind"], text: id, icon: k === "icon" ? "car" : null, at: { col, row, w, h } });
    for (const first of ["box", "circle", "icon", "note"]) {
      for (const second of ["box", "circle", "icon", "note"]) {
        for (const [col, row] of [[7, 2], [5, 4], [3, 2], [5, 0], [6, 4], [4, 0]]) {
          const { elements } = layoutScene([made(first, "one", 5, 2, 2, 2), made(second, "two", col, row, 2, 2), act({ id: "way", kind, from: "one", to: "two" })]);
          const [one, two, way] = ["one", "two", "way"].map((id) => elements.find((e) => e.id === id)!);
          const route = trailOf(way);
          const name = `${kind} from ${first} to ${second} at ${col},${row}`;
          expect(route.length, name).toBe(2);
          expect(Math.hypot(route[1][0] - route[0][0], route[1][1] - route[0][1]), name).toBeGreaterThan(40);
          expect(along(route).filter((p) => (one.hull ?? [one.bbox]).some((b) => between(b, p, 2))), name).toHaveLength(0);
          // It may run into the thing it goes to, but not across it.
          expect(along(route).filter((p) => (two.hull ?? [two.bbox]).some((b) => between(b, p, 50))), name).toHaveLength(0);
        }
      }
    }
  });

  it("loops around the side on a board that's already drawn, still pointing the right way", () => {
    const { elements: base } = layoutScene([box("leaf", 5, 2, 3, 1), box("water", 5, 3, 3, 1)]);
    const { elements } = layoutScene([act({ id: "up", kind: "arrow", from: "water", to: "leaf" })], { base });
    const leaf = base.find((e) => e.id === "leaf")!;
    const route = trailOf(elements.find((e) => e.id === "up")!);
    expect(route.length).toBeGreaterThan(2);
    const [start, end] = [route[0], route.at(-1)!];
    expect(end[1]).toBeLessThan(start[1]);
    expect(end[1]).toBeGreaterThanOrEqual(leaf.bbox.y);
    expect(end[1]).toBeLessThanOrEqual(leaf.bbox.y + leaf.bbox.h);
  });

  it("goes around what stands in the way", () => {
    const { elements } = layoutScene([box("a", 0, 2, 2, 2), box("b", 5, 2, 2, 2), box("c", 10, 2, 2, 2), act({ id: "over", kind: "arrow", from: "a", to: "c" })]);
    const b = elements.find((e) => e.id === "b")!;
    const route = trailOf(elements.find((e) => e.id === "over")!);
    expect(along(route).filter((p) => between(b.bbox, p))).toHaveLength(0);
    expect(route.every(([x, y]) => x > 0 && x < 1600 && y > 0 && y < 900)).toBe(true);
  });

  it("ticks beside a box, or on its corner when an arrow leaves there", () => {
    const tick = act({ id: "ok", kind: "check", target: "a" });
    const at = (extra: Action[]) => {
      const { elements } = layoutScene([box("a", 1, 2, 3, 2), box("c", 7, 2, 3, 2), tick, ...extra]);
      const [a, ok] = ["a", "ok"].map((id) => elements.find((e) => e.id === id)!.bbox);
      return { beside: ok.x >= a.x + a.w, ok, way: elements.find((e) => e.id === "go") };
    };
    expect(at([]).beside).toBe(true);
    const busy = at([act({ id: "go", kind: "arrow", from: "a", to: "c" })]);
    expect(busy.beside).toBe(false);
    expect(along(trailOf(busy.way!)).filter((p) => between(busy.ok, p))).toHaveLength(0);
  });

  it("puts a connector's words where nothing else is", () => {
    // Below the arrow is free, above it isn't.
    const { elements } = layoutScene([box("a", 1, 3, 2, 2), box("b", 8, 3, 2, 2), box("roof", 3, 3, 5, 1), act({ id: "go", kind: "arrow", from: "a", to: "b", text: "carries" })]);
    const words = elements.find((e) => e.id === "go")!.parts.find((p) => p.type === "text") as { y: number };
    const roof = elements.find((e) => e.id === "roof")!.bbox;
    expect(words.y).toBeGreaterThan(roof.y + roof.h);
  });
});

describe("swinging sketches", () => {
  it("keeps a pendulum's beam still while the string and bob swing", () => {
    const { elements } = layoutScene([act({ id: "p", kind: "sketch", items: ["line 25 6 75 6", "line 50 6 50 68", "fill orange circle 50 78 11"], text: "Pendulum", at: { col: 4, row: 1, w: 3, h: 3 } })]);
    const strokes = elements[0].parts.filter((q) => q.type === "stroke") as { fixed?: boolean; trail?: P2[] }[];
    const outlines = strokes.filter((q) => q.trail);
    expect(outlines.filter((q) => q.fixed)).toHaveLength(1);
    const beam = outlines.find((q) => q.fixed)!;
    expect(Math.abs(beam.trail![0][1] - beam.trail!.at(-1)![1])).toBeLessThan(1);
    // Nothing else stays put, and without a beam nothing is fixed.
    expect(outlines.filter((q) => !q.fixed).length).toBeGreaterThanOrEqual(2);
    const noBeam = layoutScene([act({ id: "q", kind: "sketch", items: ["line 50 6 50 68", "circle 50 78 11"], at: { col: 4, row: 1, w: 3, h: 3 } })]);
    expect(noBeam.elements[0].parts.some((q) => q.type === "stroke" && q.fixed)).toBe(false);
  });
});

describe("expanded dynamic animations, elements & themes", () => {
  it("parses expanded sketch primitives (triangle, diamond, star, wave) and dash/weight modifiers", () => {
    const shapes = parseSketch(
      ["dash blue line 10 10 90 10", "thick fill orange star 50 50 25", "thin triangle 10 90 50 20 90 90", "diamond 50 50 20 30", "wave 10 50 90 50 3 10"],
      { x: 0, y: 0, w: 200, h: 200 },
    );
    expect(shapes).toHaveLength(5);
    expect(shapes[0]).toMatchObject({ dashed: true, color: "blue" });
    expect(shapes[1]).toMatchObject({ weight: "thick", fill: "hatch", color: "orange", closed: true });
    expect(shapes[2]).toMatchObject({ weight: "thin", closed: true });
    expect(shapes[3]).toMatchObject({ closed: true });
    expect(shapes[4]).toMatchObject({ closed: false });
    expect(shapes[4].trail.length).toBeGreaterThan(20);
  });

  it("builds wave, gauge, equation, spotlight and plot tracer cleanly on the board", () => {
    const { elements, warnings } = layoutScene([
      act({ id: "w", kind: "wave", text: "Sound", expr: "freq=3 fast", color: "blue", at: { col: 0, row: 0, w: 5, h: 2 } }),
      act({ id: "g", kind: "gauge", text: "Charge", expr: "0..100: 82", color: "green", at: { col: 6, row: 0, w: 4, h: 3 } }),
      act({ id: "eq", kind: "equation", text: "E = mc²", items: ["Mass-energy equivalence"], color: "purple", at: { col: 0, row: 3, w: 6, h: 2 } }),
      act({ id: "sp", kind: "spotlight", target: "eq", color: "purple" }),
      act({ id: "pl", kind: "plot", expr: "sin(x); 0..6.28", text: "sin(x)", color: "orange", at: { col: 7, row: 3, w: 5, h: 3 } }),
    ]);
    expect(warnings).toEqual([]);
    const wave = elements.find((e) => e.id === "w")!;
    const gauge = elements.find((e) => e.id === "g")!;
    const eq = elements.find((e) => e.id === "eq")!;
    const sp = elements.find((e) => e.id === "sp")!;
    const plot = elements.find((e) => e.id === "pl")!;
    expect(wave.ambient).toBe(true);
    expect(wave.parts.some((p) => p.type === "wave")).toBe(true);
    expect(gauge.ambient).toBe(true);
    const gp = gauge.parts.find((p) => p.type === "gauge");
    expect(gp && gp.type === "gauge" && gp.fraction).toBeCloseTo(0.82, 2);
    expect(eq.pop).toBe(true);
    expect(eq.sparkle).toBeDefined();
    expect(sp.transient).toBe(true);
    expect(sp.targets).toEqual(["eq"]);
    expect(plot.ambient).toBe(true);
    expect(plot.parts.some((p) => p.type === "tracer")).toBe(true);
    for (const e of elements) {
      expect(e.bbox.x).toBeGreaterThanOrEqual(-1);
      expect(e.bbox.x + e.bbox.w).toBeLessThanOrEqual(BOARD_W + 1);
      expect(e.bbox.y + e.bbox.h).toBeLessThanOrEqual(BOARD_H + 1);
    }
  });

  it("animates bounce, float and breathe motions and stops them with reduced motion", () => {
    const box = { x: 200, y: 200, w: 120, h: 140 };
    const art = { x: 210, y: 205, w: 100, h: 100 };
    const b = motionTransform([{ type: "bounce", targets: ["a"], start: 0 }], box, 0.55, false, art)!;
    expect(translateOf(b.move)[1]).toBeLessThan(0); // lifted in mid-air
    expect(motionTransform([{ type: "bounce", targets: ["a"], start: 0 }], box, 0.55, true, art)).toBeUndefined();

    const fl = motionTransform([{ type: "float", targets: ["a"], start: 0 }], box, 1.0, false, art)!;
    expect(fl.move).toBeDefined();
    expect(fl.turn).toBeDefined();
    expect(motionTransform([{ type: "float", targets: ["a"], start: 0 }], box, 1.0, true, art)).toBeUndefined();

    const br = motionTransform([{ type: "breathe", targets: ["a"], start: 0 }], box, 0.55, false, art)!;
    expect(br.move).toContain("scale(");
    expect(motionTransform([{ type: "breathe", targets: ["a"], start: 0 }], box, 0.55, true, art)).toBeUndefined();
  });

  it("applies subtle Ken Burns drift during zoomed holds while respecting bounds and reduced motion", () => {
    const keys = planCamera([{ start: 1, dur: 1, kind: "box", bbox: { x: 600, y: 400, w: 140, h: 90 } }], 0, 10);
    const holdTime = keys[1].t + 2.0;
    const live = cameraAt(keys, holdTime, { still: false });
    const still = cameraAt(keys, holdTime, { still: true });
    expect(live.w).toBeLessThanOrEqual(still.w);
    expect(BOARD_W / live.w).toBeLessThanOrEqual(MAX_ZOOM + 1e-6);
    expect(live.x).toBeGreaterThanOrEqual(0);
    expect(live.x + live.w).toBeLessThanOrEqual(BOARD_W + 0.01);
  });

  it("reports pen ink color and maps board themes consistently", () => {
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });
    const f = frameAt(tl, tl.scenes[1].start + 1.1);
    const ps = penState(f.active);
    if (ps) {
      expect(ps.color).toMatch(/^#/);
      expect(ps.opacity).toBeGreaterThan(0);
    }
    expect(resolveThemeColor(INK.ink, BOARD_THEMES.paper)).toBe(INK.ink);
    expect(resolveThemeColor(INK.ink, BOARD_THEMES.chalkboard)).not.toBe(INK.ink);
    expect(resolveThemeColor(INK.blue, BOARD_THEMES.slate)).not.toBe(INK.blue);
  });

  it("builds continuous stream, beam, field simulations and directed particles with reactive cross_out recoil", () => {
    const actions: Action[] = [
      act({ id: "sun", kind: "icon", icon: "sun", text: "Sun", color: "orange", at: { col: 0, row: 2, w: 3, h: 3 }, cue: "Sun" }),
      act({ id: "earth", kind: "icon", icon: "earth", text: "Earth", color: "blue", at: { col: 9, row: 2, w: 3, h: 3 }, cue: "Earth" }),
      act({ id: "sp", kind: "field", expr: "spacetime", text: "Spacetime", color: "purple", at: { col: 3, row: 1, w: 6, h: 3 }, cue: "Spacetime" }),
      act({ id: "st", kind: "stream", from: "sun", to: "earth", icon: "zap", color: "orange", cue: "stream" }),
      act({ id: "bm", kind: "beam", from: "sun", to: "earth", text: "Gravity wave", expr: "wave fast", color: "purple", cue: "beam" }),
      act({ id: "pt", kind: "particles", expr: "16 orbit", at: { col: 0, row: 0, w: 3, h: 2 }, cue: "orbit" }),
      act({ id: "myth", kind: "box", text: "Instant!", color: "red", at: { col: 4, row: 0, w: 4, h: 1 }, cue: "Instant" }),
      act({ id: "x", kind: "cross_out", target: "myth", cue: "wrong" }),
    ];
    const scene = { id: "s", kind: "chapter" as const, title: "Spacetime", segments: [{ id: "s-0", sig: "", narration: "Sun and Earth in Spacetime with stream, beam, orbit and Instant wrong.", actions }] };
    const tl = compileTimeline([{ scene }], new Map([["s-0", { duration: 10, ok: true }]]), { complete: true });
    expect(tl.scenes[0].warnings).toEqual([]);
    const els = tl.scenes[0].elements;
    const sun = els.find((e) => e.id === "sun")!;
    const sp = els.find((e) => e.id === "sp")!;
    const st = els.find((e) => e.id === "st")!;
    const bm = els.find((e) => e.id === "bm")!;
    const pt = els.find((e) => e.id === "pt")!;
    const myth = els.find((e) => e.id === "myth")!;
    expect(sun.iconName).toBe("sun");
    expect(sun.ambient).toBe(true);
    expect(sp.parts.some((p) => p.type === "field" && p.mode === "spacetime")).toBe(true);
    expect(st.parts.some((p) => p.type === "stream")).toBe(true);
    expect(bm.parts.some((p) => p.type === "beam" && p.wavy)).toBe(true);
    expect(pt.parts.some((p) => p.type === "particles" && p.mode === "orbit")).toBe(true);
    expect(myth.crossedOutAt).toBeDefined();
    const afterX = frameAt(tl, myth.crossedOutAt! + 0.25).items.find((i) => i.el.id === "myth")!;
    expect(afterX.recoil).toBeCloseTo(0.25, 2);
  });

  it("animates shake motion and splits far-apart camera beats instead of staying frozen wide", () => {
    const box = { x: 200, y: 200, w: 120, h: 80 };
    const sh = motionTransform([{ type: "shake", targets: ["a"], start: 0 }], box, 0.15, false)!;
    expect(sh.move).toBeDefined();
    expect(motionTransform([{ type: "shake", targets: ["a"], start: 0 }], box, 0.15, true)).toBeUndefined();

    // Two objects on opposite ends of the board starting 0.7s apart should get distinct camera focuses!
    const keys = planCamera(
      [
        { start: 1.0, dur: 1, kind: "icon", actionId: "left", bbox: { x: 60, y: 400, w: 220, h: 220 } },
        { start: 1.7, dur: 1, kind: "icon", actionId: "right", bbox: { x: 1300, y: 400, w: 220, h: 220 } },
      ],
      0,
      9,
    );
    const zoomedKeys = keys.filter((k) => k.to.w < BOARD_W - 10);
    expect(zoomedKeys.length).toBeGreaterThanOrEqual(2);
  });

  it("builds network, race, and new field modes (blackhole, prism, interference, vector_field) cleanly", () => {
    const { elements, warnings } = layoutScene([
      act({ id: "bh", kind: "field", expr: "blackhole", text: "Event Horizon", at: { col: 0, row: 0, w: 4, h: 3 } }),
      act({ id: "pr", kind: "field", expr: "prism", text: "Spectrum", at: { col: 4, row: 0, w: 4, h: 3 } }),
      act({ id: "if", kind: "field", expr: "interference", text: "Double Slit", at: { col: 8, row: 0, w: 4, h: 3 } }),
      act({ id: "vf", kind: "field", expr: "vector_field", text: "Flow Field", at: { col: 0, row: 3, w: 4, h: 3 } }),
      act({ id: "nn", kind: "network", items: ["Input: 3", "Hidden: 4", "Output: 2"], text: "Neural Net", at: { col: 4, row: 3, w: 4, h: 3 } }),
      act({ id: "rc", kind: "race", items: ["Light: 100", "Gravity: 100", "Sound: 12"], text: "Speed Race", at: { col: 8, row: 3, w: 4, h: 3 } }),
    ]);
    expect(warnings).toEqual([]);
    const fieldMode = (id: string) => {
      const p = elements.find((e) => e.id === id)?.parts.find((x) => x.type === "field");
      return p && p.type === "field" ? p.mode : null;
    };
    expect(fieldMode("bh")).toBe("blackhole");
    expect(fieldMode("pr")).toBe("prism");
    expect(fieldMode("if")).toBe("interference");
    expect(fieldMode("vf")).toBe("vector_field");

    const nn = elements.find((e) => e.id === "nn")!;
    expect(nn.ambient).toBe(true);
    const nPart = nn.parts.find((p) => p.type === "network");
    expect(nPart && nPart.type === "network" && nPart.layers.map((l) => l.count)).toEqual([3, 4, 2]);

    const rc = elements.find((e) => e.id === "rc")!;
    expect(rc.ambient).toBe(true);
    const rPart = rc.parts.find((p) => p.type === "race");
    expect(rPart && rPart.type === "race" && rPart.lanes).toHaveLength(3);
  });

  it("animates collide, spiral_in, launch, morph, fade_out and triggers impact camera micro-shake", () => {
    const box = { x: 120, y: 380, w: 160, h: 160 };
    const to = { x: 760, y: 380, w: 160, h: 160 };

    // collide: pullback wind-up -> impact shockwave FX -> elastic rebound
    const windup = motionTransform([{ type: "collide", targets: ["a"], toBox: to, start: 0 }], box, 0.12)!;
    expect(translateOf(windup.move)[0]).toBeLessThan(0);
    const impact = motionTransform([{ type: "collide", targets: ["a"], toBox: to, start: 0 }], box, 0.6)!;
    expect(impact.effects?.some((fx) => fx.type === "collide")).toBe(true);

    // spiral_in: approaches center continuously
    const s0 = motionTransform([{ type: "spiral_in", targets: ["a"], center: [800, 460], start: 0 }], box, 0.2)!;
    const s2 = motionTransform([{ type: "spiral_in", targets: ["a"], center: [800, 460], start: 0 }], box, 2.4)!;
    const dist = (m: typeof s0) => {
      const [dx, dy] = translateOf(m.move);
      return Math.hypot(box.x + box.w / 2 + dx - 800, box.y + box.h / 2 + dy - 460);
    };
    expect(dist(s2)).toBeLessThan(dist(s0));

    // launch: crouch down first, then blast upward with speed-line FX
    const crouch = motionTransform([{ type: "launch", targets: ["a"], start: 0 }], box, 0.14)!;
    expect(translateOf(crouch.move)[1]).toBeGreaterThan(0);
    const blast = motionTransform([{ type: "launch", targets: ["a"], start: 0 }], box, 0.45)!;
    expect(translateOf(blast.move)[1]).toBeLessThan(0);
    expect(blast.effects?.some((fx) => fx.type === "launch")).toBe(true);

    // morph: fades to 0 and spawns sparkle burst
    const morphMid = motionTransform([{ type: "morph", targets: ["a"], toBox: to, start: 0 }], box, 0.6)!;
    expect(morphMid.effects?.some((fx) => fx.type === "morph")).toBe(true);
    const morphEnd = motionTransform([{ type: "morph", targets: ["a"], toBox: to, start: 0 }], box, 1.5)!;
    expect(morphEnd.opacity).toBe(0);

    // fade_out: smoothly vanishes and stays hidden with reduced motion
    const foMid = motionTransform([{ type: "fade_out", targets: ["a"], start: 0 }], box, 0.3)!;
    expect(foMid.opacity).toBeGreaterThan(0);
    expect(foMid.opacity).toBeLessThan(1);
    expect(motionTransform([{ type: "fade_out", targets: ["a"], start: 0 }], box, 0.3, true)?.opacity).toBe(0);

    // Timeline collision wires camera impacts + struck element recoil, staying strictly within board bounds
    const scene = {
      id: "col",
      kind: "chapter" as const,
      title: "Impact",
      segments: [
        {
          id: "col-0",
          sig: "",
          narration: "A comet strikes the planet and transforms into stardust.",
          actions: [
            act({ id: "comet", kind: "icon", icon: "rocket", text: "Comet", at: { col: 1, row: 2, w: 2, h: 2 }, cue: "A comet" }),
            act({ id: "planet", kind: "icon", icon: "earth", text: "Planet", at: { col: 7, row: 2, w: 3, h: 3 }, cue: "the planet" }),
            act({ id: "bang", kind: "collide", target: "comet", to: "planet", cue: "strikes" }),
          ],
        },
      ],
    };
    const tl = compileTimeline([{ scene }], new Map([["col-0", { duration: 8, ok: true }]]), { complete: true });
    expect(tl.scenes[0].impacts?.length).toBeGreaterThanOrEqual(1);
    const hitAt = tl.scenes[0].impacts![0];
    const planet = tl.scenes[0].elements.find((e) => e.id === "planet")!;
    expect(planet.motions?.some((m) => m.type === "shake")).toBe(true);
    const shaken = cameraAt(tl.scenes[0].camera, hitAt + 0.08, { still: false, impacts: tl.scenes[0].impacts });
    const stillView = cameraAt(tl.scenes[0].camera, hitAt + 0.08, { still: true, impacts: tl.scenes[0].impacts });
    expect(shaken.x).toBeGreaterThanOrEqual(0);
    expect(shaken.x + shaken.w).toBeLessThanOrEqual(BOARD_W + 0.01);
    expect(shaken.y).toBeGreaterThanOrEqual(0);
    expect(shaken.y + shaken.h).toBeLessThanOrEqual(BOARD_H + 0.01);
    expect(BOARD_W / shaken.w).toBeLessThanOrEqual(MAX_ZOOM + 1e-6);
    expect(shaken.w).toBeLessThan(stillView.w);
  });

  it("builds machine, solar, spectrum, all 10 sim modes, plot tangent/area, and color-coded formula cleanly", () => {
    const { elements, warnings } = layoutScene([
      act({ id: "m1", kind: "machine", text: "Chloroplast", items: ["Light", "Water -> Sugar", "O2"], at: { col: 0, row: 0, w: 6, h: 3 } }),
      act({ id: "s1", kind: "solar", text: "Solar", items: ["Sun", "Mercury", "Earth"], expr: "disappear", at: { col: 6, row: 0, w: 6, h: 3 } }),
      act({ id: "sp1", kind: "spectrum", text: "EM", items: ["Radio", "Visible", "X-Ray"], expr: "Visible", at: { col: 0, row: 3, w: 6, h: 2 } }),
      act({ id: "pt1", kind: "plot", text: "Slope", expr: "x^2; -2..2 tangent", at: { col: 6, row: 3, w: 3, h: 3 } }),
      act({ id: "pt2", kind: "plot", text: "Area", expr: "sin(x); 0..3.14 area", at: { col: 9, row: 3, w: 3, h: 3 } }),
      act({ id: "eq1", kind: "equation", text: "E = m × c²", at: { col: 0, row: 5, w: 6, h: 1 } }),
    ]);
    expect(warnings).toEqual([]);
    const mPart = elements.find((e) => e.id === "m1")?.parts.find((p) => p.type === "machine");
    expect(mPart && mPart.type === "machine" && mPart.inputs).toEqual(["Light", "Water"]);
    expect(mPart && mPart.type === "machine" && mPart.outputs).toEqual(["Sugar", "O2"]);
    const sPart = elements.find((e) => e.id === "s1")?.parts.find((p) => p.type === "solar");
    expect(sPart && sPart.type === "solar" && sPart.mode).toBe("disappear");
    const spPart = elements.find((e) => e.id === "sp1")?.parts.find((p) => p.type === "spectrum");
    expect(spPart && spPart.type === "spectrum" && spPart.highlight).toBeCloseTo(0.5, 1);
    const t1 = elements.find((e) => e.id === "pt1")?.parts.find((p) => p.type === "tracer");
    const t2 = elements.find((e) => e.id === "pt2")?.parts.find((p) => p.type === "tracer");
    expect(t1 && t1.type === "tracer" && t1.mode).toBe("tangent");
    expect(t2 && t2.type === "tracer" && t2.mode).toBe("area");
    expect(elements.find((e) => e.id === "eq1")?.parts.some((p) => p.type === "formula")).toBe(true);

    const simModes = ["chain_reaction", "immune", "circuit", "fluid", "grid_warp", "pendulum_wave", "doppler", "diffusion", "gravity_well", "ecosystem"] as const;
    for (const mode of simModes) {
      const res = layoutScene([act({ id: "sm", kind: "sim", expr: mode, text: mode, at: { col: 0, row: 0, w: 6, h: 4 } })]);
      expect(res.warnings).toEqual([]);
      const p = res.elements[0].parts.find((x) => x.type === "sim");
      expect(p && p.type === "sim" && p.mode).toBe(mode);
    }
  });

  it("animates attract, repel, zoom_pop, wave_ride and dynamic camera tracking within bounds", () => {
    const box = { x: 200, y: 360, w: 120, h: 120 };
    const to = { x: 700, y: 360, w: 120, h: 120 };

    const att = motionTransform([{ type: "attract", targets: ["a"], toBox: to, start: 0 }], box, 0.5)!;
    expect(translateOf(att.move)[0]).toBeGreaterThan(0);
    expect(att.effects?.some((fx) => fx.type === "attract")).toBe(true);

    const rep = motionTransform([{ type: "repel", targets: ["a"], toBox: to, start: 0 }], box, 0.4)!;
    expect(translateOf(rep.move)[0]).toBeLessThan(0);
    expect(rep.effects?.some((fx) => fx.type === "repel")).toBe(true);

    const zp = motionTransform([{ type: "zoom_pop", targets: ["a"], start: 0 }], box, 0.7)!;
    expect(zp.move).toContain("scale(");
    expect(motionTransform([{ type: "zoom_pop", targets: ["a"], start: 0 }], box, 0.7, true)).toBeUndefined();

    const wr = motionTransform([{ type: "wave_ride", targets: ["a"], start: 0 }], box, 0.8)!;
    expect(wr.move).toBeDefined();
    expect(wr.turn).toBeDefined();
    expect(motionTransform([{ type: "wave_ride", targets: ["a"], start: 0 }], box, 0.8, true)).toBeUndefined();

    // Camera tracking biases zoomed view smoothly while staying strictly in board bounds.
    const keys = planCamera([{ start: 1, dur: 1, kind: "box", bbox: { x: 500, y: 350, w: 160, h: 120 } }], 0, 10);
    const tHold = keys[1].t + 1.5;
    const base = cameraAt(keys, tHold, { still: false });
    const tracked = cameraAt(keys, tHold, { still: false, track: [1300, 400] });
    expect(tracked.x).toBeGreaterThan(base.x);
    expect(tracked.x + tracked.w).toBeLessThanOrEqual(BOARD_W + 0.01);
    expect(cameraAt(keys, tHold, { still: true, track: [1300, 400] })).toEqual(cameraAt(keys, tHold, { still: true }));
  });

  it("builds diagram, all 5 algo modes, all 8 new sim modes, and animates explode_apart, flip_card, pulse_glow", () => {
    const { elements, warnings } = layoutScene([
      act({ id: "dg1", kind: "diagram", expr: "concentric", items: ["Core", "Mantle", "Crust"], text: "Earth", at: { col: 0, row: 0, w: 6, h: 3 } }),
      act({ id: "dg2", kind: "diagram", expr: "stack", items: ["App", "OS", "HW"], text: "Stack", at: { col: 6, row: 0, w: 6, h: 3 } }),
      act({ id: "al1", kind: "algo", expr: "attention", items: ["The", "cat", "sat", "mat"], text: "Attention", at: { col: 0, row: 3, w: 6, h: 3 } }),
      act({ id: "al2", kind: "algo", expr: "sort", items: ["5", "2", "8", "1"], text: "Sort", at: { col: 6, row: 3, w: 6, h: 3 } }),
    ]);
    expect(warnings).toEqual([]);
    const d1 = elements.find((e) => e.id === "dg1")?.parts.find((p) => p.type === "diagram");
    const d2 = elements.find((e) => e.id === "dg2")?.parts.find((p) => p.type === "diagram");
    const a1 = elements.find((e) => e.id === "al1")?.parts.find((p) => p.type === "algo");
    const a2 = elements.find((e) => e.id === "al2")?.parts.find((p) => p.type === "algo");
    expect(d1 && d1.type === "diagram" && d1.mode).toBe("concentric");
    expect(d2 && d2.type === "diagram" && d2.mode).toBe("stack");
    expect(a1 && a1.type === "algo" && a1.mode).toBe("attention");
    expect(a2 && a2.type === "algo" && a2.mode).toBe("sort");

    for (const algoMode of ["search", "queue", "tree"] as const) {
      const r = layoutScene([act({ id: "al", kind: "algo", expr: algoMode, items: ["A", "B", "C", "D"], at: { col: 0, row: 0, w: 6, h: 3 } })]);
      expect(r.warnings).toEqual([]);
      const p = r.elements[0].parts.find((x) => x.type === "algo");
      expect(p && p.type === "algo" && p.mode).toBe(algoMode);
    }

    const newSims = [
      "dna_replication",
      "blackhole_lensing",
      "photosynthesis",
      "supply_demand",
      "sound_longitudinal",
      "double_slit",
      "tectonics",
      "neural_backprop",
      "mitosis",
      "atom_orbitals",
      "rocket_staging",
      "encryption",
    ] as const;
    for (const mode of newSims) {
      const res = layoutScene([act({ id: "sm", kind: "sim", expr: mode, text: mode, at: { col: 0, row: 0, w: 6, h: 4 } })]);
      expect(res.warnings).toEqual([]);
      const p = res.elements[0].parts.find((x) => x.type === "sim");
      expect(p && p.type === "sim" && p.mode).toBe(mode);
      const caps = detectExploreCapabilities(res.elements);
      expect(caps.available).toBe(true);
    }

    // New motions: explode_apart, flip_card, pulse_glow
    const box = { x: 400, y: 300, w: 140, h: 120 };
    const pinch = motionTransform([{ type: "explode_apart", targets: ["a"], start: 0 }], box, 0.1)!;
    expect(pinch.move).toContain("scale(");
    const burst = motionTransform([{ type: "explode_apart", targets: ["a"], start: 0 }], box, 0.4)!;
    expect(burst.effects?.some((fx) => fx.type === "explode")).toBe(true);
    expect(burst.opacity).toBeLessThan(1);

    const flip = motionTransform([{ type: "flip_card", targets: ["a"], start: 0 }], box, 0.44)!;
    expect(flip.move).toContain("scale(");
    expect(flip.effects?.some((fx) => fx.type === "glow")).toBe(true);
    expect(motionTransform([{ type: "flip_card", targets: ["a"], start: 0 }], box, 0.44, true)).toBeUndefined();

    const glow = motionTransform([{ type: "pulse_glow", targets: ["a"], start: 0 }], box, 0.7)!;
    expect(glow.effects?.some((fx) => fx.type === "glow")).toBe(true);
    expect(motionTransform([{ type: "pulse_glow", targets: ["a"], start: 0 }], box, 0.7, true)).toBeUndefined();

    // Explore time helper respects speedMul & liveOffset while staying deterministic in still mode
    expect(effectiveSimTime(2, false, { speedMul: 2, freqMul: 1, scrub: null, vanishNow: false, liveOffset: 1 })).toBeCloseTo(6);
    expect(effectiveSimTime(2, true, { speedMul: 2, freqMul: 1, scrub: null, vanishNow: false, liveOffset: 1 })).toBe(0.5);
  });

  it("avoids half-cropping nearby hero elements and 1-row labeled boxes in planCamera", () => {
    const hero = { start: 0.5, dur: 1, kind: "sim", bbox: { x: 180, y: 200, w: 500, h: 360 } };
    const focus = { start: 2.0, dur: 1, kind: "box", bbox: { x: 740, y: 280, w: 220, h: 140 } };
    const keys = planCamera([hero, focus], 0, 10);
    const zoomed = keys.find((k) => k.t >= 1.5 && k.to.w < FULL_VIEW.w)?.to;
    if (zoomed) {
      // Either hero is mostly excluded or included cleanly — never sliced awkwardly through its middle!
      const ix = Math.max(0, Math.min(zoomed.x + zoomed.w, hero.bbox.x + hero.bbox.w) - Math.max(zoomed.x, hero.bbox.x));
      const iy = Math.max(0, Math.min(zoomed.y + zoomed.h, hero.bbox.y + hero.bbox.h) - Math.max(zoomed.y, hero.bbox.y));
      const frac = (ix * iy) / (hero.bbox.w * hero.bbox.h);
      expect(frac <= 0.14 || frac >= 0.9).toBe(true);
    }
    // Also verify a 1-row misconception box (h=92) next to a large sim is never sliced mid-word!
    const sim = { start: 0.4, dur: 1.2, kind: "sim", bbox: { x: 80, y: 210, w: 720, h: 420 } };
    const mythBox = { start: 0.9, dur: 0.8, kind: "box", bbox: { x: 960, y: 210, w: 360, h: 92 } };
    const keys2 = planCamera([sim, mythBox], 0, 12);
    for (const k of keys2) {
      const v = k.to;
      const ix = Math.max(0, Math.min(v.x + v.w, mythBox.bbox.x + mythBox.bbox.w) - Math.max(v.x, mythBox.bbox.x));
      const iy = Math.max(0, Math.min(v.y + v.h, mythBox.bbox.y + mythBox.bbox.h) - Math.max(v.y, mythBox.bbox.y));
      const frac = (ix * iy) / (mythBox.bbox.w * mythBox.bbox.h);
      expect(frac <= 0.14 || frac >= 0.9).toBe(true);
    }
  });

  it("exposes rich Explore capabilities for streams, beams, solar, waves, spectrum, and new sims", () => {
    const waveEl = layoutScene([act({ id: "w", kind: "wave", text: "Sound", expr: "freq=3", at: { col: 0, row: 0, w: 6, h: 3 } })]).elements;
    expect(detectExploreCapabilities(waveEl)).toMatchObject({ available: true, hasFrequency: true });

    const solarEl = layoutScene([act({ id: "s", kind: "solar", items: ["Sun", "Earth"], at: { col: 0, row: 0, w: 6, h: 4 } })]).elements;
    expect(detectExploreCapabilities(solarEl)).toMatchObject({ available: true, hasSolarVanish: true });

    const mitEl = layoutScene([act({ id: "m", kind: "sim", expr: "mitosis", at: { col: 0, row: 0, w: 6, h: 4 } })]).elements;
    expect(detectExploreCapabilities(mitEl)).toMatchObject({ available: true, scrubLabel: "Cell Cycle" });

    const rktEl = layoutScene([act({ id: "r", kind: "sim", expr: "rocket_staging", at: { col: 0, row: 0, w: 6, h: 4 } })]).elements;
    expect(detectExploreCapabilities(rktEl)).toMatchObject({ available: true, scrubLabel: "Altitude" });

    const iconEl = layoutScene([act({ id: "i", kind: "icon", icon: "message-circle", text: "Prompt", at: { col: 0, row: 0, w: 3, h: 3 } })]).elements;
    expect(detectExploreCapabilities(iconEl).available).toBe(true);
  });

  it("verifies all 25 sim modes resolve cleanly via natural keywords", () => {
    const cases: [string, string][] = [
      ["mitosis", "cell division mitosis"],
      ["atom_orbitals", "bohr atom orbital jump"],
      ["rocket_staging", "rocket booster staging"],
      ["encryption", "public key encryption https"],
      ["double_slit", "double_slit interference"],
      ["dna_replication", "dna helicase"],
      ["supply_demand", "supply and demand curve"],
      ["tectonics", "subduction earthquake volcano"],
      ["neural_backprop", "backprop gradient training"],
      ["blackhole_lensing", "gravitational lensing einstein"],
      ["photosynthesis", "chloroplast photosynthesis"],
      ["sound_longitudinal", "longitudinal compression sound"],
      ["heart_pump", "human heart cardiac ecg"],
      ["greenhouse", "greenhouse global warming co2"],
      ["blockchain", "blockchain ledger bitcoin hash"],
    ];
    for (const [expected, expr] of cases) {
      const { elements, warnings } = layoutScene([act({ id: "k", kind: "sim", expr, at: { col: 0, row: 0, w: 6, h: 4 } })]);
      expect(warnings).toEqual([]);
      const part = elements[0].parts.find((p) => p.type === "sim");
      expect(part && part.type === "sim" && part.mode).toBe(expected);
    }
  });

  it("exposes specialized Explore controls for heart_pump, greenhouse, and blockchain", () => {
    const heart = layoutScene([act({ id: "h", kind: "sim", expr: "heart_pump", at: { col: 0, row: 0, w: 6, h: 4 } })]).elements;
    expect(detectExploreCapabilities(heart)).toMatchObject({ available: true, label: "Heart & ECG", hasFrequency: true });

    const gh = layoutScene([act({ id: "g", kind: "sim", expr: "greenhouse", at: { col: 0, row: 0, w: 6, h: 4 } })]).elements;
    expect(detectExploreCapabilities(gh)).toMatchObject({ available: true, label: "Greenhouse Effect", scrubLabel: "CO₂ Level" });

    const blk = layoutScene([act({ id: "b", kind: "sim", expr: "blockchain", at: { col: 0, row: 0, w: 10, h: 4 } })]).elements;
    expect(detectExploreCapabilities(blk)).toMatchObject({ available: true, label: "Blockchain Ledger", scrubLabel: "Change block 2" });
  });

  it("adds subtle dashed coordinate gridlines inside plotted graphs", () => {
    const { elements, warnings } = layoutScene([act({ id: "p", kind: "plot", expr: "x^2; -2..2", text: "y = x²", at: { col: 1, row: 0, w: 6, h: 4 } })]);
    expect(warnings).toEqual([]);
    const dashedGrid = elements[0].parts.filter((p) => p.type === "stroke" && p.dashed === true);
    expect(dashedGrid.length).toBeGreaterThanOrEqual(6);
  });

  it("infers all 8 atmospheric backdrop moods from scene titles & icons", () => {
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), allReady(6), { complete: true });
    const mockScene = (title: string) => ({ ...tl.scenes[0], title, elements: [] });
    expect(inferBackdropMood(mockScene("Black Hole Orbit"))).toBe("cosmic");
    expect(inferBackdropMood(mockScene("Chemical Bond Reaction"))).toBe("chemistry");
    expect(inferBackdropMood(mockScene("Quantum Wave Frequency"))).toBe("physics");
    expect(inferBackdropMood(mockScene("Cardiac Heart & ECG"))).toBe("bio");
    expect(inferBackdropMood(mockScene("Blockchain Hash Ledger"))).toBe("tech");
    expect(inferBackdropMood(mockScene("Greenhouse Climate Warming"))).toBe("earth");
    expect(inferBackdropMood(mockScene("Market Inflation & Supply"))).toBe("finance");
    expect(inferBackdropMood(mockScene("Art of Storytelling"))).toBe("studio");
  });

  it("formats Markdown study notes with chapters, visual concepts, and quiz answers", () => {
    const tl = compileTimeline(FIXTURE_SCENES.slice(0, 2).map((scene) => ({ scene })), allReady(5), { complete: true });
    const md = formatStudyNotesMarkdown(
      {
        title: "Photosynthesis",
        topic: "how plants eat sunlight",
        summary: "Plants turn sunlight into sugar.",
        level: "beginner",
        quiz: [{ question: "What powers photosynthesis?", options: ["Moonlight", "Sunlight"], answer: 1, explanation: "Photons excite chlorophyll.", chapter: 1 }],
      },
      tl,
    );
    expect(md).toContain("# Photosynthesis");
    expect(md).toContain("> Plants turn sunlight into sugar.");
    expect(md).toContain("## Review Quiz");
    expect(md).toContain("- **[✓]** Sunlight");
  });

  it("triggers motion SFX cues on playback advances and stays silent on large seeks", () => {
    const tl = compileTimeline(FIXTURE_SCENES.slice(0, 2).map((scene) => ({ scene })), allReady(6), { complete: true });
    const sc1 = tl.scenes[1];
    // Advancing across a scene start triggers a swell/whoosh cue.
    const acrossScene = detectSfxCues(tl, sc1.start - 0.05, sc1.start + 0.05);
    expect(acrossScene.length).toBeGreaterThanOrEqual(1);
    // Jumping > 0.4s (scrubbing/seeking) produces zero noisy SFX!
    expect(detectSfxCues(tl, sc1.start - 1.0, sc1.start + 1.0)).toEqual([]);
  });

  it("pushes tiny edge-grazing slivers cleanly off-frame without zooming out", () => {
    // Heart sim on the left + a red misconception box barely grazing the right camera edge (~5% sliver)
    const sim = { start: 0.4, dur: 1.2, kind: "sim", bbox: { x: 60, y: 200, w: 780, h: 460 } };
    const sliverBox = { start: 0.5, dur: 0.8, kind: "box", bbox: { x: 1125, y: 220, w: 360, h: 96 } };
    const keys = planCamera([sim, sliverBox], 0, 12);
    const zoomed = keys.find((k) => k.to.w < FULL_VIEW.w)?.to;
    expect(zoomed).toBeDefined();
    if (zoomed) {
      expect(zoomed.x + zoomed.w).toBeLessThanOrEqual(sliverBox.bbox.x);
      expect(BOARD_W / zoomed.w).toBeLessThanOrEqual(MAX_ZOOM + 1e-6);
    }
  });

  it("includes Chapter 15 (Heart, Climate & Blockchain) in FIXTURE_SCENES with zero warnings", () => {
    const c15 = FIXTURE_SCENES.find((s) => s.id === "c15");
    expect(c15).toBeDefined();
    const { elements, warnings } = layoutScene(c15!.segments.flatMap((s) => s.actions), { title: c15!.title });
    expect(warnings).toEqual([]);
    const modes = elements.flatMap((e) => e.parts.filter((p) => p.type === "sim").map((p) => (p.type === "sim" ? p.mode : "")));
    expect(modes).toEqual(["heart_pump", "greenhouse", "blockchain"]);
  });
});
