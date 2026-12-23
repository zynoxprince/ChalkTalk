import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ICON_NAMES } from "@/lib/board/icons";
import { layoutScene } from "@/lib/board/layout";
import { ALGOS, SIMS } from "@/lib/board/sims";
import { compileTimeline, estimateDuration, findCue, type AudioInfo } from "@/lib/board/timeline";
import { repairSegments } from "@/lib/lesson/repair";
import type { SavedLesson } from "@/lib/lesson/saved";

const dir = "public/samples";
const lessons = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && !f.startsWith("dev-"))
  .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as SavedLesson);

describe.each(lessons)("ready-made lesson: $slug", (lesson) => {
  const scenes = lesson.scenes;

  it("draws every board without a complaint", () => {
    for (const scene of scenes) {
      const { warnings } = layoutScene(scene.segments.flatMap((s) => s.actions), { title: scene.title });
      expect({ scene: scene.id, warnings }).toEqual({ scene: scene.id, warnings: [] });
    }
  });

  it("only uses cues the narrator says, and nothing the repair step would drop", () => {
    for (const scene of scenes)
      for (const seg of scene.segments) {
        for (const a of seg.actions) expect({ id: `${seg.id} ${a.id}`, cue: a.cue, said: findCue(seg.narration, a.cue) !== null }).toEqual({ id: `${seg.id} ${a.id}`, cue: a.cue, said: true });
        const [fixed] = repairSegments([seg], { sceneId: scene.id, sign: () => "" });
        expect(fixed.actions.length).toBe(seg.actions.length);
      }
  });

  it("knows every icon and simulation by name", () => {
    const sims = new Set<string>([...SIMS, ...ALGOS].map((s) => s.id));
    for (const a of scenes.flatMap((s) => s.segments).flatMap((s) => s.actions)) {
      if (a.icon) expect(ICON_NAMES).toContain(a.icon);
      if (a.kind === "sim" || a.kind === "algo") expect(sims).toContain(a.expr);
    }
  });

  it("never leaves a board empty for long, and has something alive in every chapter", () => {
    const audio = new Map<string, AudioInfo>(scenes.flatMap((s) => s.segments).map((g) => [g.id, { ok: true, duration: estimateDuration(g.narration) }]));
    const tl = compileTimeline(scenes.map((scene) => ({ scene })), audio, { complete: true });
    for (const s of tl.scenes.filter((x) => x.kind === "chapter")) {
      const drawn = s.elements.filter((e) => e.kind !== "title");
      expect({ scene: s.id, late: Math.min(...drawn.map((e) => e.start)) - s.start > 2.2 }).toEqual({ scene: s.id, late: false });
      expect(drawn.some((e) => e.ambient || e.motion)).toBe(true);
    }
  });
});
