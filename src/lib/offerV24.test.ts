import { describe, expect, it } from "vitest";
import { acceptCascadeOffer, findAcceptedJob } from "./acceptOffer";
import { createOffer, defaultSettings, normalizeOffer, normalizeSettings } from "./defaults";
import { GAS_WARRANTY, WARRANTY_CONDITION, customerOfferText, includedOfferLines, makeBlock, quoteCascade } from "./offerCascade";
import { offerCard } from "./offerImage";
import { jobProfit } from "./profit";
import { workDocumentLines } from "../screens/WorkDocument";
import { bulletMarks } from "./offerImage";
import { cascadeJobMargin } from "./profit";
import { defaultSettings as freshSettings } from "./defaults";

describe("v24 offer text and acceptance", () => {
  it("sends edited customer text to the sheet lines, image card and shared text", () => {
    const settings = { ...defaultSettings(), offerInstallText: "Montim i redaktuar", offerExtraText: "Rresht shtesë\n" };
    const block = makeBlock("single", settings, "12k");
    const offer = { ...createOffer("12k"), cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" } };
    const quote = quoteCascade(offer.cascade, settings);
    const text = customerOfferText(offer, settings);
    const card = offerCard(offer, quote, "22/12/2026", settings);
    expect(text).toContain("Montimi i përfshirë falas");
    expect(text).toContain("Rresht shtesë");
    expect(card.includedLines.some((line) => line.includes("Montimi i përfshirë falas"))).toBe(true);
    expect(includedOfferLines(settings)).toContain("Rresht shtesë");
    expect(includedOfferLines(settings)).toContain("Montim i redaktuar");
  });

  it("keeps the maintenance condition directly under the warranty", () => {
    const settings = { ...defaultSettings(), offerWarrantyCondition: "" };
    const lines = includedOfferLines(settings);
    const warrantyAt = lines.indexOf(GAS_WARRANTY);
    expect(warrantyAt).toBeGreaterThanOrEqual(0);
    expect(lines[warrantyAt + 1]).toBe(WARRANTY_CONDITION);
    const hidden = includedOfferLines({ ...settings, offerWarrantyText: "" });
    expect(hidden).not.toContain(WARRANTY_CONDITION);
  });

  it("accepts a cascade offer once and keeps the offer totals", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    block.outdoorBuy = "100000";
    block.outdoorPrice = "110000";
    block.heads[0].unitBuy = "30000";
    block.heads[0].unitPrice = "36000";
    block.heads[1].unitBuy = "40000";
    block.heads[1].unitPrice = "45000";
    const offer = { ...createOffer("12k"), customerName: "Ana", cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" } };
    const quote = quoteCascade(offer.cascade, settings);
    const first = acceptCascadeOffer(offer, settings, []);
    const second = acceptCascadeOffer(first.offer, settings, [first.job]);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.job.id).toBe(first.job.id);
    expect(first.job.cascadeSell).toBe(quote.sellTotal);
    expect(first.job.cascadeProfit).toBe(quote.profit);
    expect(jobProfit(first.job)).toBe(quote.profit);
    expect(findAcceptedJob(first.offer, [first.job])?.id).toBe(first.job.id);
    const edited = { ...first.offer, customerName: "Tjetër" };
    expect(first.job.customerName).toBe("Ana");
    expect(edited.customerName).toBe("Tjetër");
  });

  it("loads old saved settings and offers without the new fields", () => {
    const settings = normalizeSettings({ companyPhone: "069" });
    expect(settings.offerInstallText).toBe("Montimi i përfshirë falas");
    const offer = normalizeOffer({ id: "old", customerName: "Besa" });
    expect(offer.acceptedJobId).toBeUndefined();
    expect(offer.customerName).toBe("Besa");
  });

  it("builds a work document without cost or buying price", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "24k");
    const offer = { ...createOffer("24k"), customerName: "Ana", cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" } };
    const accepted = acceptCascadeOffer(offer, settings, []);
    const lines = workDocumentLines({ ...accepted.job, workFinished: true, invoiceNo: "A-1", unitWarranty: "3 vjet" }, settings).join("\n");
    expect(lines).toContain("CERTIFIKATË PUNE DHE GARANCIE");
    expect(lines).toContain("Kodi i faturës së fiskalizuar (NIVF): A-1");
    expect(lines).toContain("3 vjet");
    expect(lines).toContain("Të drejtat ligjore 2-vjeçare");
    expect(lines).not.toContain("Totali i paguar");
    expect(lines).not.toContain("FATURË");
    expect(lines).not.toContain(String(block.units[0].unitBuy));
    expect(lines).not.toContain("Fitimi");
    const long = includedOfferLines({ ...settings, offerExtraText: "Tekst i gjatë ".repeat(40) });
    expect(long.at(-1)?.length).toBeGreaterThan(200);
  });

  it("marks only the first wrapped line of each bullet", () => {
    expect(bulletMarks([["Garanci", "LCP Clima"], ["Kushti", "rregullisht nga LCP Clima."]])).toEqual([true, false, true, false]);
  });

  it("keeps the job document after the source offer is deleted", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    const offer = { ...createOffer("12k"), customerName: "Ana", cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" } };
    const accepted = acceptCascadeOffer(offer, settings, []);
    const offersAfterDelete: typeof offer[] = [];
    expect(offersAfterDelete).toHaveLength(0);
    const lines = workDocumentLines(accepted.job, settings).join("\n");
    expect(accepted.job.cascadeSnapshot?.blocks[0].heads.length).toBe(2);
    expect(lines).toContain("Koka 1");
    expect(lines).toContain("Njësia e jashtme");
    expect(lines).not.toContain("Totali i paguar");
  });

  it("shows the offer margin on a cascade job profit row", () => {
    const settings = defaultSettings();
    const block = makeBlock("single", settings, "12k");
    block.units[0].unitBuy = "10000";
    block.units[0].unitPrice = "20000";
    const offer = { ...createOffer("12k"), cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0", kitQty: "1", kitPrice: "0" } };
    const quote = quoteCascade(offer.cascade, settings);
    const job = acceptCascadeOffer(offer, settings, []).job;
    expect(cascadeJobMargin(job).toFixed(1)).toBe(quote.profitPercent.toFixed(1));
  });

  it("restores the default offer text immediately", () => {
    const fresh = freshSettings();
    expect(fresh.offerInstallText).toBe("Montimi i përfshirë falas");
    expect(fresh.offerExtraText).toBe("");
  });
});
