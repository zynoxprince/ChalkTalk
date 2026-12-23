import { describe, expect, it } from "vitest";
import { springOut } from "@/lib/board/anim";
import { cameraAt, planCamera } from "@/lib/board/camera";
import { layoutScene } from "@/lib/board/layout";
import { fallTime, motionTransform } from "@/lib/board/motion";
import { lengthOf, pointAlong } from "@/lib/board/path";
import { penAt } from "@/lib/board/pen";
import { hatchFill, roughCurve, roughEllipse, roughLine, roughLinear, roughPath, roughRect } from "@/lib/board/rough";
import { frameAt, penState, type FrameItem } from "@/lib/board/state";
import { compileTimeline, type AudioInfo } from "@/lib/board/timeline";
import { FIXTURE_SCENES } from "@/lib/lesson/fixture";
import type { Action, MotionKind, Scene } from "@/lib/lesson/schema";

const strokesIn = (d: string) => (d.match(/M/g) ?? []).length;
const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const kinds = (paths: { kind: string }[]) => paths.map((p) => p.kind);

describe("hand-drawn strokes", () => {
  it("draws a box as one trip round, gone over twice, not as eight separate lines", () => {
    for (const seed of [1, 42, 9001]) {
      const [box, ...rest] = roughRect(100, 100, 300, 180, seed);
      expect(rest).toEqual([]);
      expect(strokesIn(box.d)).toBe(2);
      expect(box.laps).toBeCloseTo(2, 1);
      expect(box.span).toEqual([0, 1]);
      // The pen goes round the edge once, clockwise from the top left.
      expect(lengthOf(box.pen)).toBeGreaterThan(960 * 0.97);
      expect(lengthOf(box.pen)).toBeLessThan(960 * 1.05);
      const near = (f: number, x: number, y: number) => {
        const [px, py] = pointAlong(box.pen, f);
        expect(Math.hypot(px - x, py - y)).toBeLessThan(16);
      };
      near(0, 100, 100);
      near(300 / 960, 400, 100);
      near(480 / 960, 400, 280);
      near(780 / 960, 100, 280);
      near(1, 100, 100);
    }
  });

  it("goes over lines, curves, ellipses and corners as passes of equal length", () => {
    const shapes = [
      roughLine(0, 0, 200, 40, 3),
      roughCurve([[0, 0], [100, 60], [200, 0]], 3),
      roughEllipse(200, 200, 240, 160, 3),
      roughLinear([[0, 0], [20, 14], [0, 28]], 3),
      roughPath("M0 0 L100 0 L100 80 Z", 3),
    ];
    for (const paths of shapes) {
      expect(paths).toHaveLength(1);
      expect(paths[0].laps).toBeGreaterThan(1.8);
      expect(paths[0].laps).toBeLessThanOrEqual(2);
      expect(strokesIn(paths[0].d)).toBe(2);
    }
  });

  it("shades with a single back-and-forth scribble that stays inside the lines", () => {
    for (const seed of [2, 77, 4096]) {
      const [hatch, outline] = roughRect(0, 0, 300, 180, seed, { stroke: "#000", ...hatchFill("#9cf") });
      expect([hatch.kind, outline.kind]).toEqual(["hatch", "outline"]);
      expect(strokesIn(hatch.d)).toBe(1);
      const xy = numbers(hatch.d);
      const xs = xy.filter((_, i) => i % 2 === 0);
      const ys = xy.filter((_, i) => i % 2 === 1);
      expect(Math.min(...xs)).toBeGreaterThan(-6);
      expect(Math.max(...xs)).toBeLessThan(306);
      expect(Math.min(...ys)).toBeGreaterThan(-6);
      expect(Math.max(...ys)).toBeLessThan(186);
    }
  });

  it("draws the separate parts of a shape one after another", () => {
    const paths = roughPath("M0 0 L100 0 M0 200 L300 200", 5);
    expect(kinds(paths)).toEqual(["outline", "outline"]);
    expect(paths[0].span[0]).toBe(0);
    expect(paths[0].span[1]).toBeCloseTo(0.25, 1);
    expect(paths[1].span[0]).toBeCloseTo(paths[0].span[1]);
    expect(paths[1].span[1]).toBeCloseTo(1);
    // A star is hollow between its points: the shading lifts there instead of cutting across.
    const star = Array.from({ length: 10 }, (_, k) => {
      const r = k % 2 ? 40 : 100;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      return `${k ? "L" : "M"}${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    const shading = roughPath(`${star} Z`, 5, { stroke: "#000", ...hatchFill("#9cf", 10) }).filter((p) => p.kind === "hatch");
    expect(shading.length).toBeGreaterThan(1);
    expect(shading.length).toBeLessThan(9);
    expect(shading.at(-1)!.span[1]).toBeCloseTo(1);
  });

  it("keeps the pen on the ink of whatever is being drawn", () => {
    const act = (a: Partial<Action> & Pick<Action, "id" | "kind">): Action => ({ cue: "x", text: null, items: null, icon: null, at: null, from: null, to: null, target: null, color: null, expr: null, ...a });
    const { elements } = layoutScene([act({ id: "b", kind: "box", text: "Box", at: { col: 1, row: 1, w: 4, h: 2 } }), act({ id: "c", kind: "box", text: "C", at: { col: 8, row: 1, w: 3, h: 2 } }), act({ id: "a", kind: "arrow", from: "b", to: "c" })]);
    const pen = (id: string, p: number) => penState({ el: elements.find((e) => e.id === id)!, p } as unknown as FrameItem)!;
    const box = elements[0].bbox;
    const [q1, q2, q3] = [0.08, 0.2, 0.3].map((p) => pen("b", p));
    expect(q1.y).toBeLessThan(box.y + 20); // along the top first
    expect(q2.x).toBeGreaterThan(box.x + box.w * 0.5);
    expect(q3.y).toBeGreaterThan(box.y + box.h * 0.5);
    // Halfway along an arrow's shaft, the pen is halfway along the shaft.
    const shaft = elements[2].parts[0];
    if (shaft.type !== "stroke") throw new Error("expected a stroke");
    const mid = pen("a", (shaft.a + shaft.b) / 2);
    const [x0, x1] = [shaft.trail![0][0], shaft.trail!.at(-1)![0]];
    expect(mid.x).toBeCloseTo((x0 + x1) / 2, -1);
  });
});

describe("the hand", () => {
  const audio = new Map<string, AudioInfo>();
  for (const s of FIXTURE_SCENES) for (const g of s.segments) audio.set(g.id, { ok: true, duration: 7 });
  const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: true });

  it("never teleports: it lifts and travels between strokes, at a hand's speed", () => {
    let seen = 0;
    for (const scene of tl.scenes) {
      let last: ReturnType<typeof penAt> = null;
      for (let t = scene.start; t < scene.contentEnd; t += 1 / 60) {
        const pen = penAt(scene, t);
        if (pen) seen++;
        if (pen && last) expect(Math.hypot(pen.x - last.x, pen.y - last.y)).toBeLessThan(135);
        last = pen;
      }
    }
    expect(seen).toBeGreaterThan(1000);
  });

  it("is in the same place however you got there", () => {
    const scene = tl.scenes[1];
    const t = scene.start + 2.2;
    const first = penAt(scene, t);
    penAt(scene, scene.contentEnd);
    expect(penAt(scene, t)).toEqual(first);
  });

  it("draws one thing at a time", () => {
    const byHand = new Set(["box", "circle", "note", "text", "arrow", "flow-node", "list-item", "callout", "cross_out", "check", "underline", "highlight", "circle_around"]);
    for (const scene of tl.scenes) {
      const drawn = scene.elements.filter((e) => byHand.has(e.kind)).sort((a, b) => a.start - b.start);
      for (let i = 1; i < drawn.length; i++) {
        const overlap = drawn[i - 1].start + drawn[i - 1].dur - drawn[i].start;
        expect(overlap).toBeLessThan(0.75);
      }
    }
  });
});

describe("camera work", () => {
  it("moves without jolts, even when a new target comes up mid-move", () => {
    const beats = [
      { start: 1, dur: 1, kind: "box", actionId: "a", bbox: { x: 60, y: 200, w: 260, h: 160 } },
      { start: 1.7, dur: 1, kind: "box", actionId: "b", bbox: { x: 1240, y: 640, w: 260, h: 160 } },
      { start: 2.5, dur: 1, kind: "box", actionId: "c", bbox: { x: 80, y: 640, w: 260, h: 160 } },
    ];
    const keys = planCamera(beats, 0, 9);
    // The second move starts before the first is over, already moving.
    expect(keys.some((k, i) => i > 1 && k.t < keys[i - 1].t + keys[i - 1].dur && k.speed && Math.hypot(...k.speed) > 10)).toBe(true);
    const dt = 1 / 60;
    const at = (t: number) => {
      const v = cameraAt(keys, t);
      return [v.x + v.w / 2, v.y + v.h / 2, v.w];
    };
    for (let t = dt; t < 9; t += dt) {
      const [p, q, r] = [at(t - dt), at(t), at(t + dt)];
      const change = Math.hypot((r[0] - 2 * q[0] + p[0]) / dt, (r[1] - 2 * q[1] + p[1]) / dt);
      expect(change).toBeLessThan(130);
    }
  });
});

describe("springs and new motions", () => {
  it("starts from rest, overshoots a little and settles", () => {
    expect(springOut(0)).toBe(0);
    expect(springOut(0.004)).toBeLessThan(0.002);
    expect(springOut(1)).toBe(1);
    expect(springOut(0.999)).toBeCloseTo(1, 2);
    const peak = Math.max(...Array.from({ length: 100 }, (_, i) => springOut(i / 100)));
    expect(peak).toBeGreaterThan(1.04);
    expect(peak).toBeLessThan(1.1);
  });

  const box = { x: 200, y: 200, w: 100, h: 100 };
  const offset = (type: MotionKind, t: number, extra = {}, still = false) => motionTransform([{ type, targets: ["a"], start: 0, ...extra }], box, t, still)?.offset ?? [0, 0];

  it("drops things with gravity: faster as they fall, a bounce, then at rest on what's below", () => {
    const table = { x: 260, y: 700, w: 200, h: 60 };
    const land = fallTime(700 - 4 - 300);
    const y = (t: number) => offset("drop", t, { toBox: table })[1];
    expect(y(land * 0.5)).toBeCloseTo((700 - 4 - 300) * 0.25, 0);
    expect(y(land)).toBeGreaterThan(385);
    expect(y(land + 0.18)).toBeLessThan(y(land) - 30); // back in the air
    expect(y(land + 3)).toBeCloseTo(396, 0);
    expect(offset("drop", land + 3, { toBox: table })[0]).toBeCloseTo(110, 0);
    expect(offset("drop", 0.01, { toBox: table }, true)[1]).toBeCloseTo(396, 0);
  });

  it("lands on what's below, even if that's drawn later, and never on top of it", () => {
    const act = (over: Partial<Action>): Action => ({ id: "x", kind: "box", cue: "", text: null, items: null, icon: null, at: null, from: null, to: null, target: null, color: null, expr: null, ...over });
    const rest = (boxRow: number | null) => {
      const { elements, warnings } = layoutScene([
        act({ id: "apple", kind: "icon", icon: "apple", at: { col: 4, row: 0, w: 2, h: 2 } }),
        act({ id: "fall", kind: "drop", target: "apple" }),
        ...(boxRow === null ? [] : [act({ id: "table", text: "Table", at: { col: 3, row: boxRow, w: 4, h: 1 } })]),
      ]);
      expect(warnings).toEqual([]);
      const by = (id: string) => elements.find((e) => e.id === id)!;
      const spec = by("fall").motion!;
      const at = (t: number) => by("apple").bbox.y + by("apple").bbox.h + (motionTransform([{ ...spec, start: 0 }], by("apple").bbox, t)?.offset?.[1] ?? 0);
      return { at, start: at(0.0001), end: at(6), table: boxRow === null ? null : by("table").bbox.y };
    };
    const far = rest(4);
    expect(far.end).toBeLessThan(far.table!);
    expect(far.end).toBeGreaterThan(far.table! - 12);
    expect(rest(null).end).toBeGreaterThan(860); // nothing there: the bottom of the board
    // Already standing on it: it's tossed up, and comes back down to where it was.
    const near = rest(2);
    expect(near.at(0.3)).toBeLessThan(near.start - 100);
    expect(near.end).toBeCloseTo(near.start, 0);
  });

  it("swaps two elements, passing on opposite sides", () => {
    const scene: Scene = {
      id: "s",
      kind: "chapter",
      title: "Swap",
      segments: [
        {
          id: "s-0",
          sig: "",
          narration: "Here are two numbers and then they trade places.",
          actions: [
            { id: "a", kind: "box", cue: "two", text: "7", items: null, icon: null, at: { col: 1, row: 2, w: 2, h: 2 }, from: null, to: null, target: null, color: null, expr: null },
            { id: "b", kind: "box", cue: "two", text: "3", items: null, icon: null, at: { col: 8, row: 2, w: 2, h: 2 }, from: null, to: null, target: null, color: null, expr: null },
            { id: "m", kind: "swap", cue: "trade places", text: null, items: null, icon: null, at: null, from: null, to: "b", target: "a", color: null, expr: null },
          ],
        },
      ],
    };
    const t2 = compileTimeline([{ scene }], new Map([["s-0", { ok: true, duration: 9 }]]), { complete: true });
    expect(t2.scenes[0].warnings).toEqual([]);
    const [a, b] = ["a", "b"].map((id) => t2.scenes[0].elements.find((e) => e.id === id)!);
    const mid = (e: typeof a) => [e.bbox.x + e.bbox.w / 2, e.bbox.y + e.bbox.h / 2];
    const start = a.motions![0].start;
    const where = (e: typeof a, t: number) => {
      const o = motionTransform(e.motions, e.bbox, t)?.offset ?? [0, 0];
      return [mid(e)[0] + o[0], mid(e)[1] + o[1]];
    };
    expect(where(a, start + 3)[0]).toBeCloseTo(mid(b)[0], 0);
    expect(where(b, start + 3)[0]).toBeCloseTo(mid(a)[0], 0);
    const half = Array.from({ length: 40 }, (_, i) => start + i * 0.05).find((t) => where(a, t)[0] > (mid(a)[0] + mid(b)[0]) / 2)!;
    expect(Math.abs(where(a, half)[1] - where(b, half)[1])).toBeGreaterThan(100);
  });

  it("takes the arrows along when what they point at goes", () => {
    const act = (a: Partial<Action> & Pick<Action, "id" | "kind">): Action => ({ cue: "x", text: null, items: null, icon: null, at: null, from: null, to: null, target: null, color: null, expr: null, ...a });
    const actions = [
      act({ id: "a", kind: "box", text: "A", cue: "one", at: { col: 0, row: 2, w: 3, h: 2 } }),
      act({ id: "b", kind: "box", text: "B", cue: "two", at: { col: 6, row: 2, w: 3, h: 2 } }),
      act({ id: "go", kind: "arrow", cue: "three", from: "a", to: "b" }),
      act({ id: "bye", kind: "fade_out", cue: "nine", target: "b" }),
    ];
    const scene = { id: "s", kind: "chapter", title: "T", segments: [{ id: "g", narration: "one two three four five six seven eight nine ten eleven twelve", sig: "", actions }] } as unknown as Scene;
    const tl = compileTimeline([{ scene }], new Map([["g", { duration: 14, ok: true }]]), { complete: true });
    const find = (id: string) => tl.scenes[0].elements.find((e) => e.id === id)!;
    const shown = (id: string, t: number) => frameAt(tl, t).items.find((i) => i.el.id === id)?.motion?.opacity ?? 1;
    const leaves = find("bye").start + find("bye").dur;
    expect(shown("go", leaves - 0.2)).toBe(1);
    expect(shown("b", leaves + 1.2)).toBeLessThan(0.05);
    expect(shown("go", leaves + 1.2)).toBeLessThan(0.05);
    expect(shown("a", leaves + 1.2)).toBe(1);
  });

  it("tilts to an angle and stays there", () => {
    const turn = (t: number, still = false) => Number(motionTransform([{ type: "tilt", targets: ["a"], start: 0, factor: 23.5 }], box, t, still)!.turn!.match(/rotate\(([-\d.]+)/)![1]);
    expect(turn(3)).toBeCloseTo(23.5, 1);
    expect(turn(0.01, true)).toBeCloseTo(23.5, 1);
  });
});
