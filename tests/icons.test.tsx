import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { hasRichActor, RichActor } from "@/components/board/RichActors";
import { ICON_EXTENTS } from "@/lib/board/iconExtents";
import { ICON_NAMES, iconNodes, resolveIcon } from "@/lib/board/icons";
import { layoutScene } from "@/lib/board/layout";
import { BOARD_THEMES } from "@/lib/board/themes";

const drawn = ICON_NAMES.filter(hasRichActor);
const draw = (name: string, lp: number, age: number, still = false) =>
  renderToStaticMarkup(<svg><RichActor name={name} x={10} y={20} size={240} color="#2563eb" lp={lp} age={age} still={still} palette={BOARD_THEMES.paper} uid="t" /></svg>);

it.each(drawn)("the illustrated %s draws at any moment, and holds still when asked", (name) => {
  for (const [lp, age] of [[0.02, 0], [0.4, 0], [0.8, 0], [1, 0.3], [1, 2.9], [1, 4.4], [1, 77.7]]) {
    const svg = draw(name, lp, age);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    expect(svg.length).toBeGreaterThan(120);
  }
  expect(draw(name, 1, 1, true)).toBe(draw(name, 1, 8, true));
});

it("knows where every picture is inside its square", () => {
  expect(Object.keys(ICON_EXTENTS).sort()).toEqual([...ICON_NAMES].sort());
  for (const [name, [x0, y0, x1, y1]] of Object.entries(ICON_EXTENTS)) {
    expect(x1 - x0, name).toBeGreaterThan(20);
    expect(y1 - y0, name).toBeGreaterThan(4);
    expect(Math.min(x0, y0), name).toBeGreaterThanOrEqual(-10);
    expect(Math.max(x1, y1), name).toBeLessThanOrEqual(110);
  }
});

it.each(ICON_NAMES)("%s stays in its place on the board, right above its caption", (icon) => {
  const [e] = layoutScene([{ id: "i", kind: "icon", cue: "x", text: "Label", icon, items: null, at: { col: 5, row: 2, w: 2, h: 2 }, from: null, to: null, target: null, color: null, expr: null }]).elements;
  const [picture, caption] = e.hull!;
  expect(picture.x).toBeGreaterThanOrEqual(40 + 5 * (1520 / 12));
  expect(picture.x + picture.w).toBeLessThanOrEqual(40 + 7 * (1520 / 12));
  expect(picture.y).toBeGreaterThanOrEqual(140 + 2 * (730 / 6));
  expect(caption.y + caption.h).toBeLessThanOrEqual(140 + 4 * (730 / 6));
  const gap = caption.y - (picture.y + picture.h);
  expect(gap).toBeGreaterThanOrEqual(0);
  // Only a mere line of an icon ("minus") floats well above its words.
  expect(gap).toBeLessThan(icon === "minus" || icon === "equal" ? 90 : 48);
});

// A lesson about pi shouldn't show an infinity sign: every word leads to a picture of that thing.
it.each([
  ["food", "utensils"],
  ["sugar", "candy"],
  ["email", "mail"],
  ["city", "building-2"],
  ["danger", "triangle-alert"],
  ["king", "crown"],
  ["virus", "virus"],
  ["bacteria", "bacteria"],
  ["cell", "cell"],
  ["insect", "bug"],
  ["robot", "bot"],
  ["AI", "bot"],
  ["breathing", "lungs"],
])("%s is drawn as %s", (word, name) => {
  expect(resolveIcon(word)).toBe(name);
  expect(hasRichActor(name)).toBe(true);
  expect(iconNodes(name)?.length).toBeGreaterThan(0);
});

it("draws different things differently", () => {
  const same = [["truck", "car"], ["bus", "car"], ["pi", "infinity"], ["calculator", "infinity"], ["pizza", "coffee"], ["mail", "file"], ["hammer", "wrench"], ["map", "compass"], ["bug", "virus"], ["crown", "trophy"], ["store", "shopping-cart"], ["building", "landmark"], ["wifi", "satellite"], ["puzzle", "layers"]];
  for (const [a, b] of same) expect(draw(a, 1, 2), `${a} and ${b}`).not.toBe(draw(b, 1, 2));
});
