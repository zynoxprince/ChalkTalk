import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { hasRichActor, RichActor } from "@/components/board/RichActors";
import { ICON_NAMES } from "@/lib/board/icons";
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
