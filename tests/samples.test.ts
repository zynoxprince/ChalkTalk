import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cameraAt } from "@/lib/board/camera";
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

  it("never rests the camera on half of something", () => {
    const audio = new Map<string, AudioInfo>(scenes.flatMap((s) => s.segments).map((g) => [g.id, { ok: true, duration: estimateDuration(g.narration) }]));
    const tl = compileTimeline(scenes.map((scene) => ({ scene })), audio, { complete: true });
    let resting = 0;
    let cut = 0;
    for (const s of tl.scenes) {
      for (let t = s.start; t < s.contentEnd; t += 0.1) {
        const [v, next] = [cameraAt(s.camera, t), cameraAt(s.camera, t + 0.1)];
        if (Math.abs(v.x - next.x) + Math.abs(v.w - next.w) > 3) continue; // on its way
        resting++;
        const half = s.elements.some((e) => {
          if (e.kind === "title" || e.motion || e.transient || !e.parts.length || e.start + 0.2 > t || e.bbox.w < 40) return false;
          const b = e.bbox;
          const shown = (Math.max(0, Math.min(v.x + v.w, b.x + b.w) - Math.max(v.x, b.x)) * Math.max(0, Math.min(v.y + v.h, b.y + b.h) - Math.max(v.y, b.y))) / (b.w * b.h);
          return shown > 0.03 && shown < 0.97;
        });
        if (half) cut++;
      }
    }
    expect(cut / resting).toBeLessThan(0.01);
  });
});
