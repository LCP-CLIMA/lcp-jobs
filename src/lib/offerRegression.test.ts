import { describe, expect, it } from "vitest";
import offersSource from "../screens/OffersScreen.tsx?raw";
import { createOffer, defaultSettings } from "./defaults";
import {
  FREE_INSTALL,
  customerOfferText,
  emptyCascade,
  makeBlock,
  offerSellTotal,
  quoteCascade,
  withHeadCount,
} from "./offerCascade";
import { offerCard } from "./offerImage";

function savedRoundTrip(offer: ReturnType<typeof createOffer>) {
  return JSON.parse(JSON.stringify(offer)) as typeof offer;
}

describe("v19 Oferta behaviour that must survive", () => {
  it("does not wrap the Marka label around the brand chips", () => {
    expect(offersSource).not.toContain('<Field label="Marka">');
    expect(offersSource).toContain('aria-label="Marka"');
    expect(offersSource).toContain("aria-label={brand}");
  });

  it("hands the BTU size to a new single-split offer", () => {
    const settings = defaultSettings();
    const offer = { ...createOffer("18k"), btuSize: "18k" as const, cascade: emptyCascade(settings) };
    const block = makeBlock("single", settings, offer.btuSize || "12k");
    expect(offer.btuSize).toBe("18k");
    expect(block.size).toBe("18k");
    expect(block.units[0].size).toBe("18k");
  });

  it("keeps buy and sell fields on every unit and head", () => {
    const settings = defaultSettings();
    const single = makeBlock("single", settings, "12k");
    expect(single.units[0].unitBuy).toBeTruthy();
    expect(single.units[0].unitPrice).toBeTruthy();
    const multi = makeBlock("multi", settings);
    expect(multi.outdoorBuy).toBeTruthy();
    expect(multi.outdoorPrice).toBeTruthy();
    expect(multi.heads).toHaveLength(2);
    for (const head of multi.heads) {
      expect(head.unitBuy).toBeTruthy();
      expect(head.unitPrice).toBeTruthy();
    }
  });

  it("adds and removes indoor heads when the head count changes", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    const three = withHeadCount(block, 3, settings);
    expect(three.heads).toHaveLength(3);
    expect(three.headCount).toBe(3);
    const two = withHeadCount(three, 2, settings);
    expect(two.heads).toHaveLength(2);
    expect(two.heads[0].id).toBe(block.heads[0].id);
  });

  it("reopens a saved offer with the same selling prices and customer total", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    block.units[0].unitBuy = "76000";
    block.units[0].unitPrice = "120000";
    const offer = { ...createOffer("12k"), customerName: "Ana", cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "5000" } };
    const reopened = savedRoundTrip(offer);
    expect(reopened.cascade?.blocks[0].units[0].unitPrice).toBe("120000");
    expect(reopened.cascade?.blocks[0].units[0].unitBuy).toBe("76000");
    expect(offerSellTotal(reopened)).toBe(120000);
    expect(quoteCascade(reopened.cascade!, settings).sellTotal).toBe(120000);
  });

  it("keeps customer picture and print lines free of internal costs", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    block.units[0].unitBuy = "76000";
    block.units[0].unitPrice = "120000";
    block.units[0].laborOn = true;
    block.units[0].laborPrice = "10000";
    block.units[0].model = "RAS-12";
    block.units[0].serial = "SN9";
    const offer = { ...createOffer("12k"), customerName: "Ana", address: "Shkodër", phone: "069", showModel: true, showVat: true, cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "5000" } };
    const quote = quoteCascade(offer.cascade, settings);
    const text = customerOfferText(offer, settings);
    const card = offerCard(offer, quote, "22/12/2026", settings);
    expect(text).toContain(FREE_INSTALL);
    expect(text).toContain("Çmimi pa TVSH");
    expect(text).toContain("TVSH 21%");
    expect(text).toContain("Totali i ofertës");
    expect(text).toContain("Modeli: RAS-12");
    expect(text).toContain("Nr. serial: SN9");
    expect(text).not.toContain("76000");
    expect(text).not.toContain("76,000");
    expect(text).not.toContain("Punë dore");
    expect(text).not.toContain("Fitimi");
    expect(text).not.toContain("Kostoja");
    expect(card.total).toBe(120000);
    expect(card.showVat).toBe(true);
    expect(card.showModel).toBe(true);
    expect(JSON.stringify(card)).not.toContain("76000");
    expect(card.vat).toBe(quote.customerVat);
    expect(card.net).toBe(quote.customerNet);
    const hidden = customerOfferText({ ...offer, showModel: false, showVat: false }, settings);
    expect(hidden).toContain(FREE_INSTALL);
    expect(hidden).not.toContain("RAS-12");
    expect(hidden).not.toContain("TVSH");
    expect(hidden).toContain("Totali i ofertës: 120,000 ALL");
  });
});
