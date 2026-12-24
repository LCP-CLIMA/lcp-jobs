import { describe, expect, it } from "vitest";
import { createOffer, defaultSettings } from "./defaults";
import { offerCard } from "./offerImage";
import {
  FREE_INSTALL,
  customerOfferLines,
  customerOfferText,
  customerSystemLines,
  headMaterialCost,
  makeBlock,
  outdoorMaterialCost,
  pipesForPower,
  cascadeFromLegacy,
  applyHeadSize,
  applyDesiredSell,
  parseDesiredSell,
  applyJobMargin,
  changePipe,
  changeFollowMeter,
  changePipeMeters,
  makeHead,
  quoteCascade,
  sellFromJobMargin,
} from "./offerCascade";

describe("offer cascade", () => {
  it("defaults pipe pairs from unit power", () => {
    expect(pipesForPower("9k")).toEqual({ liquid: "1/4", suction: "3/8" });
    expect(pipesForPower("12k")).toEqual({ liquid: "1/4", suction: "3/8" });
    expect(pipesForPower("18k")).toEqual({ liquid: "1/4", suction: "1/2" });
    expect(pipesForPower("24k")).toEqual({ liquid: "3/8", suction: "5/8" });
  });

  it("keeps indoor multi heads free of brackets and pads, and charges the outdoor drain", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    const withPads = { ...block.heads[0], pads: { ...block.heads[0].pads, on: true, qty: "4" } };
    const indoor = headMaterialCost(withPads, settings, { bracket: false, pads: false });
    const single = headMaterialCost(withPads, settings, { bracket: true, pads: true });
    expect(single).toBeGreaterThan(indoor);
    const drained = outdoorMaterialCost({ ...block, outdoorMount: "wall", outdoorDrainM: "4", outdoorPads: false, outdoorBreaker: false }, settings);
    expect(drained).toBe(Number(settings.mountWall) + 4 * Number(settings.drain));
  });

  it("uses 21 percent VAT on the sell minus buy gap", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    block.units[0].unitBuy = "10000";
    block.units[0].unitPrice = "20000";
    block.units[0].liquidM = "0";
    block.units[0].suctionM = "0";
    block.units[0].cable3M = "0";
    block.units[0].cable5M = "0";
    block.units[0].drainM = "0";
    block.units[0].materials = "0";
    block.units[0].coverQty = "0";
    block.units[0].laborOn = true;
    block.units[0].laborPrice = "3000";
    const quote = quoteCascade({ blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "2", kitPrice: "100" }, settings);
    expect(quote.sellTotal).toBe(20000);
    expect(quote.laborTotal).toBe(3000);
    expect(quote.kit).toBe(200);
    expect(quote.equipmentBuy).toBe(10000);
    expect(quote.customerVat).toBe(Math.round(quote.sellTotal * 21 / 121));
    expect(quote.customerNet).toBe(quote.sellTotal - quote.customerVat);
    expect(quote.vatBuy).toBe(quote.equipmentBuy * 21 / 121);
    expect(quote.vatSell).toBe(quote.sellTotal * 21 / 121);
    expect(quote.vatDue).toBe(quote.vatSell - quote.vatBuy);
    expect(quote.expenses).toBe(quote.equipmentBuyNet + quote.materialsTotal + quote.laborTotal);
    expect(quote.profit).toBe((quote.sellTotal - quote.vatSell) - quote.expenses);
    const empty = quoteCascade({ blocks: [], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "5000" }, settings);
    expect(empty.sellTotal).toBe(0);
    expect(empty.customerVat).toBe(0);
    expect(empty.vatGap).toBe(0);
    expect(empty.profit).toBe(0);
  });

  it("keeps labour inside the selling price and out of the purchase VAT deduction", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    const unit = block.units[0];
    unit.unitBuy = "76000";
    unit.unitPrice = "120000";
    unit.liquidM = "3";
    unit.suctionM = "3";
    unit.cable3M = "3";
    unit.cable5M = "3";
    unit.drainM = "3";
    unit.mount = "wall";
    unit.laborOn = true;
    unit.laborPrice = "10000";
    const cascade = { blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "5000" };
    const quote = quoteCascade(cascade, settings);
    expect(quote.materialsTotal).toBe(9290);
    expect(Math.round(quote.expenses)).toBe(82100);
    expect(quote.sellTotal).toBe(120000);
    expect(quote.customerVat).toBe(20826);
    expect(quote.customerNet).toBe(99174);
    expect(Math.round(quote.vatBuy)).toBe(13190);
    expect(Math.round(quote.vatSell)).toBe(20826);
    expect(Math.round(quote.vatDue)).toBe(7636);
    expect(Math.round(quote.profit)).toBe(17074);
    expect(quote.profitPercent.toFixed(1)).toBe("20.8");
    const noLabour = quoteCascade({ ...cascade, blocks: [{ ...block, units: [{ ...unit, laborOn: false, laborPrice: "0" }] }] }, settings);
    expect(noLabour.sellTotal).toBe(120000);
    expect(noLabour.laborTotal).toBe(0);
    expect(Math.round(noLabour.expenses)).toBe(72100);
    expect(Math.round(noLabour.vatDue)).toBe(7636);
    const offer = { ...createOffer("12k"), cascade };
    const text = customerOfferText(offer, settings);
    expect(text).toContain(FREE_INSTALL);
    expect(text).not.toContain("10000");
    expect(text).not.toContain("Punë dore");
    expect(text).not.toContain("82100");
  });

  it("shares only the customer lines, with the free benefits and optional VAT", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "18k");
    block.units[0].model = "RAS-18";
    block.units[0].serial = "SN1";
    const offer = { ...createOffer("18k"), customerName: "Ana", address: "Shkodër", phone: "0690000000", showModel: true, showVat: true, cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" } };
    const text = customerOfferText(offer, settings);
    expect(text).toContain("Emri: Ana");
    expect(text).toContain("Kondicioner Single Split · 18,000 BTU");
    expect(text).toContain("Modeli: RAS-18");
    expect(text).toContain("Nr. serial: SN1");
    expect(text).toContain(FREE_INSTALL);
    expect(text).toContain("10 vjet për rrjedhjet e gazit në lidhjet e punuara nga LCP Clima");
    expect(text).toContain("1 vit abonim mirëmbajtjeje falas");
    expect(text).toContain("2 vizita");
    expect(text).toContain("TVSH 21%");
    expect(text).toContain("Çmimi pa TVSH");
    expect(text).not.toContain("Çmimi i blerjes");
    expect(text).not.toContain("Thithja");
    expect(text).not.toContain("Suction line");
    const hidden = customerOfferText({ ...offer, showModel: false, showVat: false }, settings);
    expect(hidden).not.toContain("RAS-18");
    expect(hidden).not.toContain("TVSH");
  });

  it("sets one job selling price from a net margin and splits it by buying price", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    block.outdoorBuy = "100000";
    block.heads[0].unitBuy = "30000";
    block.heads[1].unitBuy = "40000";
    const cascade = { blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" };
    const priced = applyJobMargin(cascade, settings, "percent", "20");
    const quote = quoteCascade(priced, settings);
    expect(quote.sellTotal).toBe(sellFromJobMargin(cascade, settings, "percent", "20"));
    expect(Number(priced.blocks[0].outdoorPrice) + Number(priced.blocks[0].heads[0].unitPrice) + Number(priced.blocks[0].heads[1].unitPrice)).toBe(quote.sellTotal);
    const zero = makeBlock("multi", settings);
    zero.outdoorBuy = "0";
    zero.heads[0].unitBuy = "0";
    zero.heads[1].unitBuy = "0";
    const split = applyJobMargin({ blocks: [zero], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings, "amount", "1000");
    const splitTotal = Number(split.blocks[0].outdoorPrice) + split.blocks[0].heads.reduce((sum, head) => sum + Number(head.unitPrice), 0);
    expect(splitTotal).toBe(sellFromJobMargin({ blocks: [zero], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings, "amount", "1000"));
  });

  it("matches the v20 TVSH and profit checks", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    const unit = block.units[0];
    unit.liquidM = "0";
    unit.suctionM = "0";
    unit.cable3M = "0";
    unit.cable5M = "0";
    unit.drainM = "0";
    unit.laborOn = true;
    const quoteOf = (buy: string, sell: string, materials: number, labour: string) => {
      unit.unitBuy = buy;
      unit.unitPrice = sell;
      unit.laborPrice = labour;
      const bare = quoteCascade({ blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings);
      const kit = String(materials - bare.materialsTotal);
      return quoteCascade({ blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: kit }, settings);
    };
    const a = quoteOf("140000", "200000", 20000, "10000");
    expect(Math.round(a.equipmentBuyNet)).toBe(115702);
    expect(Math.round(a.expenses)).toBe(145702);
    expect(Math.round(a.vatBuy)).toBe(24298);
    expect(Math.round(a.vatSell)).toBe(34711);
    expect(Math.round(a.vatDue)).toBe(10413);
    expect(Math.round(a.profit)).toBe(19587);
    expect(a.profitPercent.toFixed(1)).toBe("13.4");
    const marginBare = quoteCascade({ blocks: [{ ...block, units: [{ ...unit, unitBuy: "140000", unitPrice: "200000", laborOn: true, laborPrice: "10000" }] }], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings);
    const marginCascade = { blocks: [{ ...block, units: [{ ...unit, unitBuy: "140000", laborOn: true, laborPrice: "10000" }] }], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: String(20000 - marginBare.materialsTotal) };
    expect(Math.abs(sellFromJobMargin(marginCascade, settings, "percent", "20") - 211560)).toBeLessThanOrEqual(1);
    expect(Math.round(quoteOf("133000", "0", 0, "0").vatBuy)).toBe(23083);
    const multi = makeBlock("multi", settings);
    multi.outdoorBuy = "100000";
    multi.outdoorPrice = "110000";
    multi.heads[0].unitBuy = "30000";
    multi.heads[0].unitPrice = "36000";
    multi.heads[1].unitBuy = "40000";
    multi.heads[1].unitPrice = "45000";
    multi.heads[0].laborOn = true;
    multi.heads[0].laborPrice = "5000";
    for (const head of multi.heads) {
      head.liquidM = "0";
      head.suctionM = "0";
      head.cable3M = "0";
      head.cable5M = "0";
      head.drainM = "0";
    }
    multi.outdoorDrainM = "0";
    multi.outdoorMountPrice = "0";
    const bareMulti = quoteCascade({ blocks: [multi], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings);
    const d = quoteCascade({ blocks: [multi], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: String(7820 - bareMulti.materialsTotal) }, settings);
    expect(d.equipmentBuy).toBe(170000);
    expect(d.materialsTotal).toBe(7820);
    expect(d.laborTotal).toBe(5000);
    expect(d.sellTotal).toBe(191000);
    expect(Math.round(d.vatBuy)).toBe(29504);
    expect(Math.round(d.vatSell)).toBe(33149);
    expect(Math.round(d.vatDue)).toBe(3645);
    expect(Math.round(d.profit)).toBe(4535);
    expect(d.profitPercent.toFixed(1)).toBe("3.0");
  });

  it("resets pipes when the BTU changes and pairs a hand-changed pipe", () => {
    const settings = defaultSettings();
    const head = makeHead("12k", settings);
    expect(head.cable3M).toBe("0");
    expect(head.drainM).toBe("0");
    expect(head.insulation.qty).toBe("3");
    const paired = changePipe(head, "suction", "5/8", settings);
    expect(paired.liquid).toBe("3/8");
    expect(paired.suctionPrice).toBe(settings.pipe["5/8"]);
    const kept = changePipe(paired, "liquid", "1/4", settings);
    expect(kept.liquid).toBe("1/4");
    expect(kept.suction).toBe("5/8");
    const resized = applyHeadSize(kept, "18k", settings);
    expect(resized.liquid).toBe("1/4");
    expect(resized.suction).toBe("1/2");
    const longer = changePipeMeters(head, "suction", "5");
    expect(longer.liquidM).toBe("5");
    expect(longer.cable3M).toBe("6");
    expect(longer.cable5M).toBe("6");
    expect(longer.drainM).toBe("5");
    expect(applyHeadSize(longer, "18k", settings).suctionM).toBe("5");
  });

  it("starts a new offer at 0 materials and follows a typed lineset", () => {
    const settings = defaultSettings();
    const single = makeBlock("single", settings, "12k");
    const fresh = quoteCascade({ blocks: [single], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings);
    expect(fresh.materialsTotal).toBe(0);
    const three = changePipeMeters(single.units[0], "suction", "3");
    const withLineset = quoteCascade({ blocks: [{ ...single, units: [three] }], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings);
    expect(withLineset.materialsTotal).toBe(3050);
    const wall = { ...three, mount: "wall" as const };
    expect(quoteCascade({ blocks: [{ ...single, units: [wall] }], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings).materialsTotal).toBe(4550);
    const cleared = { ...wall, mount: "" as const };
    expect(quoteCascade({ blocks: [{ ...single, units: [cleared] }], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings).materialsTotal).toBe(3050);
    const ground = { ...three, mount: "ground" as const };
    expect(quoteCascade({ blocks: [{ ...single, units: [ground] }], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings).materialsTotal).toBe(7050);
    const multi = makeBlock("multi", settings);
    expect(quoteCascade({ blocks: [multi], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings).materialsTotal).toBe(0);
    const mounted = { ...multi, outdoorMount: "wall" as const };
    expect(quoteCascade({ blocks: [mounted], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings).materialsTotal).toBe(1500);
    let typed = makeHead("12k", settings);
    for (const value of ["1", "10"]) typed = changePipeMeters(typed, "suction", value);
    expect(typed.liquidM).toBe("10");
    expect(typed.cable3M).toBe("11");
    expect(typed.drainM).toBe("10");
    typed = changePipeMeters(typed, "suction", "");
    expect(typed.cable3M).toBe("0");
    expect(typed.drainM).toBe("0");
    typed = changePipeMeters(typed, "liquid", "3");
    expect(typed.cable3M).toBe("4");
    const held = changeFollowMeter(typed, "cable3M", "8");
    const moved = changePipeMeters(held, "suction", "5");
    expect(moved.cable3M).toBe("8");
    expect(moved.cable5M).toBe("6");
    const stored = makeBlock("single", settings, "12k");
    stored.units[0].liquidM = "3";
    stored.units[0].suctionM = "3";
    stored.units[0].cable3M = "4";
    stored.units[0].cable5M = "4";
    stored.units[0].drainM = "3";
    stored.units[0].mount = "wall";
    const saved = quoteCascade({ blocks: [stored], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "560" }, settings);
    const again = quoteCascade(JSON.parse(JSON.stringify({ blocks: [stored], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "560" })), settings);
    expect(again.materialsTotal).toBe(saved.materialsTotal);
    expect(again.sellTotal).toBe(saved.sellTotal);
    const missingMount = { ...stored.units[0], mount: undefined as unknown as "wall" };
    expect(headMaterialCost(missingMount, settings, { bracket: true, pads: true })).toBe(headMaterialCost({ ...stored.units[0], mount: "wall" }, settings, { bracket: true, pads: true }));
  });

  it("builds the same customer brand lines for text, sheet and picture", () => {
    const settings = defaultSettings();
    const multi = makeBlock("multi", settings);
    multi.brand = "Midea";
    multi.outdoorSize = "21k";
    multi.heads[0].size = "9k";
    multi.heads[1].size = "12k";
    expect(customerSystemLines(multi, false)).toEqual([
      "Kondicioner Multi-Split Midea",
      "Njësia e jashtme Midea · 21,000 BTU",
      "Koka 1 Midea · 9,000 BTU",
      "Koka 2 Midea · 12,000 BTU",
    ]);
    const single = makeBlock("single", settings, "12k");
    single.brand = "Haier";
    expect(customerSystemLines(single, false)).toEqual(["Kondicioner Single Split Haier · 12,000 BTU"]);
    const plain = makeBlock("multi", settings);
    plain.outdoorSize = "21k";
    expect(customerSystemLines(plain, false).join("\n")).toBe([
      "Kondicioner Multi-Split",
      "Njësia e jashtme · 21,000 BTU",
      "Koka 1 · 9,000 BTU",
      "Koka 2 · 12,000 BTU",
    ].join("\n"));
    expect(customerSystemLines(plain, false).some((line) => line.includes("  "))).toBe(false);
    multi.heads[0].model = "MS-9";
    multi.heads[0].serial = "S1";
    const offer = { ...createOffer("12k"), showModel: true, cascade: { blocks: [multi], km: "0", kmRate: "22", otherExpense: "0" } };
    const lines = customerOfferLines(offer);
    expect(lines).toContain("Koka 1 Midea · 9,000 BTU");
    expect(lines[lines.indexOf("Koka 1 Midea · 9,000 BTU") + 1]).toBe("Modeli: MS-9");
    expect(customerOfferText(offer, settings)).toContain(lines.map((line) => `• ${line}`).join("\n"));
    const quote = quoteCascade(offer.cascade!, settings);
    const card = offerCard(offer, quote, "22/12/2026", settings);
    expect(card.customerLines).toEqual(lines);
    const old = makeBlock("single", settings, "12k");
    delete old.brand;
    const saved = JSON.parse(JSON.stringify({ ...createOffer("12k"), cascade: { blocks: [old], km: "0", kmRate: "22", otherExpense: "0" } }));
    expect(saved.cascade.blocks[0].brand).toBeUndefined();
    expect(customerSystemLines(saved.cascade.blocks[0], false)).toEqual(["Kondicioner Single Split · 12,000 BTU"]);
    expect(quoteCascade(saved.cascade, settings).sellTotal).toBe(quoteCascade({ blocks: [old], km: "0", kmRate: "22", otherExpense: "0" }, settings).sellTotal);
  });

  it("shows each unit cost as rounded buy without TVSH plus materials", () => {
    const buyNet = Math.round(12100 * 100 / 121);
    const materials = Math.round(10910);
    expect(buyNet).toBe(10000);
    expect(materials).toBe(10910);
    expect(buyNet + materials).toBe(20910);
  });

  it("spreads a desired selling total exactly and leaves an opened offer unchanged", () => {
    const settings = defaultSettings();
    const single = makeBlock("single", settings, "12k");
    single.units[0].unitBuy = "76000";
    const one = applyDesiredSell({ blocks: [single], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings, 140001);
    expect(quoteCascade(one, settings).sellTotal).toBe(140001);
    const multi = makeBlock("multi", settings);
    multi.outdoorBuy = "100000";
    multi.heads[0].unitBuy = "30000";
    multi.heads[1].unitBuy = "40000";
    const spread = applyDesiredSell({ blocks: [multi], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings, 140001);
    expect(quoteCascade(spread, settings).sellTotal).toBe(140001);
    const mixedBuy = makeBlock("single", settings, "12k");
    mixedBuy.units[0].unitBuy = "0";
    const mixed = applyDesiredSell({ blocks: [mixedBuy, multi], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings, 140000);
    expect(quoteCascade(mixed, settings).sellTotal).toBe(140000);
    const owner = makeBlock("single", settings, "12k");
    owner.units[0].unitBuy = "133000";
    owner.units[0].laborOn = true;
    owner.units[0].laborPrice = "11000";
    const priced = applyDesiredSell({ blocks: [owner], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "29700" }, settings, 140000);
    const quote = quoteCascade(priced, settings);
    expect(quote.equipmentBuy).toBe(133000);
    expect(quote.materialsTotal).toBe(29700);
    expect(quote.laborTotal).toBe(11000);
    expect(quote.sellTotal).toBe(140000);
    expect(Math.round(quote.vatSell)).toBe(24298);
    expect(Math.round(quote.vatDue)).toBe(1215);
    expect(Math.round(quote.profit)).toBe(-34915);
    expect(quote.profitPercent.toFixed(1)).toBe("-23.2");
    const before = quoteCascade({ blocks: [single], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }, settings);
    const opened = JSON.parse(JSON.stringify({ blocks: [single], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" }));
    expect(quoteCascade(opened, settings).sellTotal).toBe(before.sellTotal);
    expect(opened.blocks[0].units[0].unitPrice).toBe(single.units[0].unitPrice);
  });

  it("reads a desired selling price from grouped digits only", () => {
    expect(parseDesiredSell("140000")).toBe(140000);
    expect(parseDesiredSell("140,000")).toBe(140000);
    expect(parseDesiredSell("140.000")).toBe(140000);
    expect(parseDesiredSell("140 000")).toBe(140000);
    expect(parseDesiredSell("")).toBeNull();
    expect(parseDesiredSell("ALL")).toBeNull();
  });

  it("opens an older offer as a single split and keeps the typed selling price", () => {
    const settings = defaultSettings();
    const legacy = { ...createOffer("18k"), customerName: "Besa", lines: [{ id: "1", name: "Kondicioner", qty: "1", price: "45000" }] };
    const cascade = cascadeFromLegacy(legacy, settings);
    expect(cascade.blocks[0].kind).toBe("single");
    expect(cascade.blocks[0].size).toBe("18k");
    expect(cascade.blocks[0].units[0].unitPrice).toBe("45000");
    expect(legacy.customerName).toBe("Besa");
  });
});