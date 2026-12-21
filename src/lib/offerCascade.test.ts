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
  quoteCascade,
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
    expect(quote.sellTotal).toBe(23000);
    expect(quote.kit).toBe(200);
    expect(quote.equipmentBuy).toBe(10000);
    const gap = quote.sellTotal - quote.expenses;
    expect(quote.vatGap).toBeCloseTo(gap * 21 / 121, 6);
    expect(quote.profit).toBeCloseTo(gap / 1.21, 6);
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
    expect(text).toContain("Përfshirë TVSH 21%");
    expect(text).not.toContain("Çmimi i blerjes");
    expect(text).not.toContain("Thithja");
    const hidden = customerOfferText({ ...offer, showModel: false, showVat: false }, settings);
    expect(hidden).not.toContain("RAS-18");
    expect(hidden).not.toContain("TVSH");
  });
});