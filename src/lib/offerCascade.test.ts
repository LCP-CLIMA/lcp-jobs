import { describe, expect, it } from "vitest";
import { createOffer, defaultSettings } from "./defaults";
import {
  FREE_INSTALL,
  FREE_MEMBERSHIP,
  GAS_WARRANTY,
  customerOfferText,
  headMaterialCost,
  makeBlock,
  outdoorMaterialCost,
  pipesForPower,
  cascadeFromLegacy,
  marginFromSell,
  quoteCascade,
  sellFromMargin,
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
    const drained = outdoorMaterialCost({ ...block, outdoorDrainM: "4", outdoorPads: false, outdoorBreaker: false }, settings);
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
    expect(quote.vatGap).toBe(Math.round((quote.sellTotal - quote.equipmentBuy - quote.materialsTotal) * 21 / 121));
    expect(quote.profit).toBe(quote.sellTotal - quote.equipmentBuy - quote.materialsTotal - quote.laborTotal - quote.vatGap);
    const empty = quoteCascade({ blocks: [], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "5000" }, settings);
    expect(empty.sellTotal).toBe(0);
    expect(empty.customerVat).toBe(0);
    expect(empty.vatGap).toBe(0);
    expect(empty.profit).toBe(0);
  });

  it("shares only the customer lines, with the free benefits and optional VAT", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "18k");
    block.units[0].model = "RAS-18";
    block.units[0].serial = "SN1";
    const offer = { ...createOffer("18k"), customerName: "Ana", address: "Shkodër", phone: "0690000000", showModel: true, showVat: true, cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" } };
    const text = customerOfferText(offer, settings);
    expect(text).toContain("Emri: Ana");
    expect(text).toContain("Kondicioner Single Split · 18K");
    expect(text).toContain("Modeli: RAS-18");
    expect(text).toContain("Nr. serial: SN1");
    expect(text).toContain(FREE_INSTALL);
    expect(text).toContain(GAS_WARRANTY);
    expect(text).toContain(FREE_MEMBERSHIP);
    expect(text).toContain("2 vizita në vit");
    expect(text).toContain("TVSH 21%");
    expect(text).toContain("Çmimi pa TVSH");
    expect(text).not.toContain("Çmimi i blerjes");
    expect(text).not.toContain("Thithja");
    expect(text).not.toContain("Suction line");
    const hidden = customerOfferText({ ...offer, showModel: false, showVat: false }, settings);
    expect(hidden).not.toContain("RAS-18");
    expect(hidden).not.toContain("TVSH");
  });

  it("fills the selling price from a margin and keeps that margin when the buy price changes", () => {
    expect(sellFromMargin("10000", "amount", "2500")).toBe("12500");
    expect(sellFromMargin("10000", "percent", "20")).toBe("12000");
    expect(sellFromMargin("0", "percent", "20")).toBe("0");
    expect(sellFromMargin("", "amount", "500")).toBe("500");
    expect(marginFromSell("10000", "12500", "amount")).toBe("2500");
    expect(marginFromSell("10000", "12000", "percent")).toBe("20");
    expect(marginFromSell("0", "500", "percent")).toBe("");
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