import { describe, expect, it } from "vitest";
import { defaultSettings } from "./defaults";
import { cascadeLines, cascadeTotal, makeBlock, pipesForPower, setCascadePrice } from "./offerCascade";
import { createOffer } from "./defaults";

describe("offer cascade", () => {
  it("defaults pipe pairs from unit power", () => {
    expect(pipesForPower("9k")).toEqual({ liquid: "1/4", suction: "3/8" });
    expect(pipesForPower("12k")).toEqual({ liquid: "1/4", suction: "3/8" });
    expect(pipesForPower("18k")).toEqual({ liquid: "1/4", suction: "1/2" });
    expect(pipesForPower("24k")).toEqual({ liquid: "3/8", suction: "5/8" });
  });

  it("prices a single split and lets the unit price be edited", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    const cascade = { blocks: [block], km: "10", kmRate: "22", otherExpense: "0" };
    const lines = cascadeLines(cascade);
    expect(lines.some((line) => line.label.includes("12K"))).toBe(true);
    expect(lines.some((line) => line.label.includes("Thithja 3/8"))).toBe(true);
    expect(lines.some((line) => line.label.includes("Lëngu 1/4"))).toBe(true);
    expect(lines.find((line) => line.label === "Karburant")?.total).toBe(220);
    const before = cascadeTotal(cascade);
    const offer = setCascadePrice({ ...createOffer("12k"), cascade }, `${block.id}.units.0.unitPrice`, "30000");
    expect(cascadeTotal(offer.cascade!)).toBe(before - 20500 + 30000);
  });

  it("prices a multi-split with two heads and the outdoor unit", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    const lines = cascadeLines({ blocks: [block], km: "0", kmRate: "22", otherExpense: "500" });
    expect(lines.some((line) => line.label.includes("Njësia e jashtme 27K"))).toBe(true);
    expect(lines.filter((line) => line.label.includes("Koka")).length).toBeGreaterThan(2);
    expect(lines.some((line) => line.label === "Shpenzim tjetër")).toBe(true);
  });
});
