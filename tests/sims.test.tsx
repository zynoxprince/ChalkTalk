import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { drawingOf, loadSim } from "@/components/board/sims";
import { SimStage, type SimViewProps } from "@/components/board/sims/kit";
import { DEFAULT_EXPLORE, detectExploreCapabilities, type ExploreOverrides } from "@/lib/board/explore";
import { layoutScene } from "@/lib/board/layout";
import { ALGOS, pickAlgo, pickSim, SIMS, type SimInfo } from "@/lib/board/sims";
import { textWidth } from "@/lib/board/text";
import { BOARD_THEMES } from "@/lib/board/themes";
import type { Action } from "@/lib/lesson/schema";

const all: { info: SimInfo; kind: "sim" | "algo" }[] = [...SIMS.map((info) => ({ info, kind: "sim" as const })), ...ALGOS.map((info) => ({ info, kind: "algo" as const }))];

/** The markup of one simulation at one moment. */
function draw(kind: "sim" | "algo", id: string, since: number, opts: { still?: boolean; explore?: Partial<ExploreOverrides>; items?: string[]; w?: number; h?: number; dark?: boolean } = {}) {
  const part = { type: kind, mode: id, x: 40, y: 60, w: opts.w ?? 900, h: opts.h ?? 480, color: "#2563eb", tint: "", wash: "", a: 0, b: 1, items: opts.items ?? [] } as SimViewProps["part"];
  const explore = opts.explore && { ...DEFAULT_EXPLORE, ...opts.explore };
  return renderToStaticMarkup(
    <svg>
      <SimStage draw={drawingOf(part.mode)!} part={part} lp={1} since={since} palette={BOARD_THEMES[opts.dark ? "slate" : "paper"]} still={!!opts.still} explore={explore} uid="t" />
    </svg>,
  );
}

type Matrix = [number, number, number, number, number, number];
const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];

/** Every word that can be seen in some markup, and how far it reaches to the left and right (not what's turned, nor single letters that slide out of a window). */
function wordsIn(svg: string): { text: string; from: number; to: number }[] {
  const out: { text: string; from: number; to: number }[] = [];
  const stack: { m: Matrix; shown: number; clipped: boolean }[] = [{ m: [1, 0, 0, 1, 0, 0], shown: 1, clipped: false }];
  let open: { text: string; x: number; size: number; anchor: string } | null = null;
  for (const [, close, tag, attrs, self, after] of svg.matchAll(/<(\/?)([\w]+)((?:\s[^>]*?)?)(\/?)>([^<]*)/g)) {
    const attr = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1];
    if (close) {
      const { m, shown, clipped } = stack[stack.length - 1];
      if (tag === "text" && open) {
        const size = Math.hypot(m[0], m[1]);
        const wide = textWidth(open.text, open.size) * size;
        const x = m[0] * open.x + m[4];
        const from = open.anchor === "middle" ? x - wide / 2 : open.anchor === "end" ? x - wide : x;
        if (shown > 0.3 && Math.abs(m[1]) < 0.02 && open.text.trim().length > (clipped ? 2 : 0)) out.push({ text: open.text, from, to: from + wide });
        open = null;
      }
      stack.pop();
      if (open) open.text += after;
      continue;
    }
    if (tag === "text") open = { text: "", x: Number(attr("x") ?? 0), size: Number(attr("font-size")), anchor: attr("text-anchor") ?? "start" };
    if (open) open.text += after;
    if (self) continue;
    let { m, shown, clipped } = stack[stack.length - 1];
    for (const [, what, args] of (attr("transform") ?? "").matchAll(/(\w+)\(([^)]*)\)/g)) {
      const [p, q, r] = args.trim().split(/[\s,]+/).map(Number);
      const turn = (p * Math.PI) / 180;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      if (what === "translate") m = times(m, [1, 0, 0, 1, p, q || 0]);
      else if (what === "scale") m = times(m, [p, 0, 0, q ?? p, 0, 0]);
      else if (what === "rotate") m = times(times(times(m, [1, 0, 0, 1, q || 0, r || 0]), [cos, sin, -sin, cos, 0, 0]), [1, 0, 0, 1, -(q || 0), -(r || 0)]);
    }
    shown *= Number(attr("opacity") ?? 1);
    clipped ||= !!attr("clip-path") || tag === "defs";
    stack.push({ m, shown, clipped });
  }
  return out;
}

describe("live simulations", () => {
  beforeAll(async () => {
    await Promise.all(all.map(({ info }) => loadSim(info.id as SimViewProps["part"]["mode"])));
  });

  it("names each one once", () => {
    const ids = all.map(({ info }) => info.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(all)("$info.id draws at any moment, by hand and as a still", ({ info, kind }) => {
    const shots = [
      ...[0, 0.04, 0.9, 3.3, 7.7, 14.6, 41, 600].map((t) => draw(kind, info.id, t)),
      ...[0, 0.37, 1].map((scrub) => draw(kind, info.id, 2, { explore: { scrub } })),
      ...[0.4, 2.6].map((freqMul) => draw(kind, info.id, 2, { explore: { freqMul } })),
      draw(kind, info.id, 5, { still: true }),
      draw(kind, info.id, 5, { w: 560, h: 420, dark: true }), // about as narrow as a lesson makes them
    ];
    for (const svg of shots) {
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(svg.length).toBeGreaterThan(1500);
    }
    // It moves, except when it's asked not to.
    expect(draw(kind, info.id, 1.1)).not.toBe(draw(kind, info.id, 2.3));
    expect(draw(kind, info.id, 1.1, { still: true })).toBe(draw(kind, info.id, 9.3, { still: true }));
    // The same moment always looks the same, however you got there.
    expect(draw(kind, info.id, 6.2)).toBe(draw(kind, info.id, 6.2));
  });

  it.each(all)("$info.id keeps its words inside its frame, however small a lesson makes it", ({ info, kind }) => {
    let seen = 0;
    for (const w of [640, 720, 1040]) {
      for (const t of [0.8, 3.3, 6.2, 9.4, 13.5, 18.7, 27]) {
        const words = wordsIn(draw(kind, info.id, t, { w, h: 460 }));
        seen += words.length;
        // The frame starts at x = 40 here; the measured widths are 6% on the safe side.
        for (const { text, from, to } of words) {
          const slack = (to - from) * 0.06 + 2;
          expect(from, `"${text}" at ${t} s, ${w} wide`).toBeGreaterThanOrEqual(40 - slack);
          expect(to, `"${text}" at ${t} s, ${w} wide`).toBeLessThanOrEqual(40 + w + slack);
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("says the same thing at every size", () => {
    for (const w of [560, 760, 1100]) {
      // sin(2 × 75°) = 0.5: half as far as at 45°.
      const words = draw("sim", "projectile", 4.4, { w, items: ["75°"] }).replace(/<[^>]+>/g, "");
      expect(words).toContain("75° goes 50% as far as 45°");
    }
  });

  it.each(all)("$info.id is found by its name, its label and the question it answers", ({ info, kind }) => {
    const pick = kind === "sim" ? pickSim : pickAlgo;
    expect({ byName: pick(info.id, ""), byLabel: pick(info.label, ""), byQuestion: pick(null, info.topic) }).toEqual({ byName: info.id, byLabel: info.id, byQuestion: info.id });
  });

  it.each(all.filter(({ info }) => info.scrub))("$info.id changes when its slider moves", ({ info, kind }) => {
    expect(draw(kind, info.id, 2, { explore: { scrub: 0.1 } })).not.toBe(draw(kind, info.id, 2, { explore: { scrub: 0.8 } }));
    const action: Action = { id: "a", kind, cue: "", text: null, items: null, icon: null, at: { col: 0, row: 0, w: 8, h: 4 }, near: null, to: null, expr: info.id, color: null } as unknown as Action;
    expect(detectExploreCapabilities(layoutScene([action]).elements)).toMatchObject({ available: true, label: info.label, scrubLabel: info.scrub });
  });

  it("works on the lesson's own examples", () => {
    expect(draw("algo", "merge_sort", 99, { items: ["pear", "fig", "apple"], still: true })).toMatch(/apple[\s\S]*Sorted!/);
    expect(draw("algo", "hash_table", 99, { items: ["Rosa", "Max", "Lin"], still: true })).toContain("Rosa");
    expect(draw("algo", "sort", 99, { items: ["9", "2", "7", "4"], still: true })).toContain("Sorted!");
    expect(draw("algo", "attention", 1, { items: ["The", "dog", "barked", "because", "it", "saw", "a", "cat"], still: true })).toMatch(/“it”[\s\S]*“dog”/);
  });
});
