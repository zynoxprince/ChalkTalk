import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { drawingOf, loadSim } from "@/components/board/sims";
import { SimStage, type SimViewProps } from "@/components/board/sims/kit";
import { DEFAULT_EXPLORE, detectExploreCapabilities, type ExploreOverrides } from "@/lib/board/explore";
import { layoutScene } from "@/lib/board/layout";
import { ALGOS, pickAlgo, pickSim, SIMS, type SimInfo } from "@/lib/board/sims";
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
