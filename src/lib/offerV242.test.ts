import { describe, expect, it } from "vitest";
import { acceptCascadeOffer } from "./acceptOffer";
import { createOffer, defaultSettings, normalizeJob, normalizeOffer, normalizeSettings } from "./defaults";
import {
  GAS_WARRANTY,
  WARRANTY_2,
  WARRANTY_5,
  WARRANTY_CONDITION,
  customerOfferText,
  defaultWarrantyOptions,
  includedOfferLines,
  isTenYearWarranty,
  makeBlock,
  quoteCascade,
  warrantyOptionsOf,
} from "./offerCascade";
import { offerCard } from "./offerImage";
import { workDocumentLines, workMailto } from "../screens/WorkDocument";

function sampleOffer(settings = defaultSettings()) {
  const block = makeBlock("single", settings, "12k");
  return {
    ...createOffer("12k"),
    customerName: "Ana",
    phone: "0690000000",
    address: "Shkodër",
    cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" },
  };
}

describe("v24.2 email, warranty options and NIVF", () => {
  it("copies customer email onto the accepted job and shows it only when filled", () => {
    const settings = defaultSettings();
    const offer = { ...sampleOffer(settings), email: "ana@example.com" };
    const accepted = acceptCascadeOffer(offer, settings, []);
    expect(accepted.job.email).toBe("ana@example.com");
    const text = customerOfferText(offer, settings);
    const card = offerCard(offer, quoteCascade(offer.cascade, settings), "22/12/2026", settings);
    expect(text).toContain("Email: ana@example.com");
    expect(card.email).toBe("ana@example.com");
    const blank = customerOfferText({ ...offer, email: "  " }, settings);
    expect(blank).not.toContain("Email:");
    expect(offerCard({ ...offer, email: "" }, quoteCascade(offer.cascade, settings), "22/12/2026", settings).email).toBe("");
    const jobLines = workDocumentLines({ ...accepted.job, email: "ana@example.com" }, settings).join("\n");
    expect(jobLines).toContain("Email: ana@example.com");
    expect(workDocumentLines({ ...accepted.job, email: "" }, settings).join("\n")).not.toContain("Email: ana@example.com");
  });

  it("builds a mailto link with recipient, subject and the work sheet body", () => {
    const settings = defaultSettings();
    const block = makeBlock("multi", settings);
    const offer = { ...sampleOffer(settings), email: "ana@example.com", cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" } };
    const job = acceptCascadeOffer(offer, settings, []).job;
    const filled = { ...job, invoiceNo: "NIVF-9", unitWarranty: "3 vjet", customerNotes: "U montua", serial: "OUT-1" };
    const href = workMailto(filled, settings);
    expect(href.startsWith("mailto:ana%40example.com?")).toBe(true);
    expect(decodeURIComponent(href)).toContain("Certifikatë pune dhe garancie - L.C.P CLIMA - Ana");
    const body = decodeURIComponent(href.split("&body=")[1] || "");
    expect(body).toContain("CERTIFIKATË PUNE DHE GARANCIE");
    expect(body).toContain("Nr. serial: OUT-1");
    expect(body).toContain(GAS_WARRANTY);
    expect(body).toContain("Të drejtat ligjore 2-vjeçare");
    expect(body).toContain("3 vjet");
    expect(body).toContain("U montua");
    expect(body).not.toContain("Totali i paguar");
    expect(body).toContain("Kodi i faturës së fiskalizuar (NIVF): NIVF-9");
    expect(body).toContain("Ky dokument nuk zëvendëson faturën tatimore të fiskalizuar.");
    const empty = workMailto({ ...filled, email: "" }, settings);
    expect(empty.startsWith("mailto:?")).toBe(true);
  });

  it("switches warranty options on the offer, settings and accepted job", () => {
    const settings = defaultSettings();
    const offer = sampleOffer(settings);
    expect(customerOfferText(offer, settings)).toContain("10 vjet për rrjedhjet e gazit në lidhjet e punuara nga LCP Clima");
    expect(customerOfferText(offer, settings)).toContain("5-vjeçare dhe 10-vjeçare");
    const five = { ...offer, warrantyOptionId: "opt2" };
    const fiveText = customerOfferText(five, settings);
    expect(fiveText).toContain("5 vjet për lidhjet dhe montimin");
    expect(fiveText).toContain("5-vjeçare dhe 10-vjeçare");
    const two = { ...offer, warrantyOptionId: "opt3" };
    expect(customerOfferText(two, settings)).toContain("2 vjet standarde");
    const card = offerCard(five, quoteCascade(five.cascade, settings), "22/12/2026", settings);
    expect(card.includedLines.some((line) => line.includes("5 vjet për lidhjet"))).toBe(true);
    const accepted = acceptCascadeOffer(five, settings, []);
    expect(accepted.job.jobWarranty).toBe(WARRANTY_5);
    expect(accepted.job.jobWarrantyCondition).toBe(WARRANTY_CONDITION);
    expect(workDocumentLines(accepted.job, settings).join("\n")).toContain(WARRANTY_5);
    expect(workDocumentLines(accepted.job, settings).join("\n")).toContain("[✓]");
  });

  it("keeps the 10-year maintenance condition and restores default warranty options", () => {
    expect(isTenYearWarranty(GAS_WARRANTY, "opt1")).toBe(true);
    expect(isTenYearWarranty(WARRANTY_5, "opt2")).toBe(false);
    expect(includedOfferLines(defaultSettings(), "opt2")).toContain(WARRANTY_CONDITION);
    expect(includedOfferLines(defaultSettings(), "opt3")).not.toContain(WARRANTY_CONDITION);
    expect(isTenYearWarranty("Garanci 10 vjet për montimin", "opt2")).toBe(true);
    const edited = {
      ...defaultSettings(),
      warrantyOptions: defaultWarrantyOptions().map((option) => option.id === "opt2" ? { ...option, label: "Pesë vjet", text: "Garanci 10-vjeçare e redaktuar" } : option),
    };
    const offer = { ...sampleOffer(edited), warrantyOptionId: "opt2" };
    const lines = includedOfferLines(edited, "opt2");
    expect(lines).toContain("Garanci 10-vjeçare e redaktuar");
    expect(lines[lines.indexOf("Garanci 10-vjeçare e redaktuar") + 1]).toBe(WARRANTY_CONDITION);
    expect(customerOfferText(offer, edited)).toContain("5-vjeçare dhe 10-vjeçare");
    const reset = normalizeSettings({
      ...edited,
      offerWarrantyText: defaultSettings().offerWarrantyText,
      warrantyOptions: defaultWarrantyOptions(),
    });
    expect(warrantyOptionsOf(reset).map((option) => option.text)).toEqual([GAS_WARRANTY, WARRANTY_5, WARRANTY_2]);
    const older = normalizeSettings({ companyPhone: "069", offerWarrantyText: "Garanci 10-vjeçare e ruajtur" });
    expect(older.warrantyOptions?.[0].text).toBe("Garanci 10-vjeçare e ruajtur");
    expect(includedOfferLines(older, "opt1")).toContain("Garanci 10-vjeçare e ruajtur");
    expect(includedOfferLines(older, "opt1")).toContain(WARRANTY_CONDITION);
  });

  it("prints Fatura e Fiskalizuar NIVF and keeps email through backup normalize", () => {
    const settings = defaultSettings();
    const offer = normalizeOffer({ ...sampleOffer(settings), email: "besa@example.com", warrantyOptionId: "opt2" });
    expect(offer.email).toBe("besa@example.com");
    expect(offer.warrantyOptionId).toBe("opt2");
    const job = normalizeJob({
      ...acceptCascadeOffer(offer, settings, []).job,
      invoiceNo: "AL-22",
      email: "besa@example.com",
    });
    expect(job.kind).toBe("install");
    if (job.kind === "install") expect(job.email).toBe("besa@example.com");
    const lines = workDocumentLines(job.kind === "install" ? { ...job, invoiceNo: "AL-22" } : acceptCascadeOffer(offer, settings, []).job, settings).join("\n");
    expect(lines).toContain("Kodi i faturës së fiskalizuar (NIVF): AL-22");
    expect(lines).not.toContain("Fatura tatimore nr.");
    expect(lines).not.toContain("fature.al");
  });
});
