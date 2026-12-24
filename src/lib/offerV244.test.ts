import { describe, expect, it } from "vitest";
import { acceptCascadeOffer } from "./acceptOffer";
import { certificateLines, ensureCertificate, nextWarrantyCode } from "./certificate";
import { createOffer, defaultSettings, normalizeOffer, normalizeSettings } from "./defaults";
import { formatDate } from "./format";
import {
  DEFAULT_OFFER_WARRANTY_SUMMARY,
  GAS_WARRANTY,
  OLD_WARRANTY_CONDITION,
  WARRANTY_CONDITION,
  customerOfferText,
  makeBlock,
  offerExpiryISO,
} from "./offerCascade";
import { workDocumentLines, workGmailUrl } from "../screens/WorkDocument";

function acceptedJob() {
  const settings = defaultSettings();
  const block = makeBlock("single", settings, "12k");
  block.units[0].unitBuy = "40000";
  block.units[0].unitPrice = "80000";
  const offer = {
    ...createOffer("12k"),
    customerName: "Ana",
    phone: "0690000000",
    email: "ana@example.com",
    address: "Shkodër",
    date: "2026-12-24",
    offerDate: "2026-12-24",
    cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" },
  };
  return { settings, offer, job: acceptCascadeOffer(offer, settings, []).job };
}

describe("v24.4 legal offer text and certificate", () => {
  it("computes a 3-day offer expiry and fills the protective summary", () => {
    const { settings, offer } = acceptedJob();
    expect(settings.offerValidDays).toBe(3);
    expect(offerExpiryISO(offer, settings)).toBe("2026-12-27");
    expect(formatDate(offerExpiryISO(offer, settings))).toBe("27/12/2026");
    const text = customerOfferText(offer, settings);
    expect(text).toContain("Kjo ofertë vlen 3 ditë (deri më 27/12/2026)");
    expect(text).toContain("10 vjet për rrjedhjet e gazit në lidhjet e punuara nga LCP Clima");
    expect(text).not.toMatch(/10 vjet garanci(?! për rrjedhjet)/);
    expect(text).toContain("Të drejtat ligjore 2-vjeçare");
    const oneDay = customerOfferText(offer, { ...settings, offerValidDays: 1 });
    expect(oneDay).toContain("Kjo ofertë vlen 1 ditë");
  });

  it("migrates the old 10-year condition and keeps custom saved text", () => {
    const migrated = normalizeSettings({
      companyPhone: "069",
      offerWarrantyCondition: OLD_WARRANTY_CONDITION,
      offerInstallText: "Montim i ruajtur",
    });
    expect(migrated.offerWarrantyCondition).toBe(WARRANTY_CONDITION);
    expect(migrated.offerInstallText).toBe("Montim i ruajtur");
    expect(migrated.offerValidDays).toBe(3);
    expect(migrated.offerWarrantySummary).toBe(DEFAULT_OFFER_WARRANTY_SUMMARY);
    const custom = normalizeSettings({ offerWarrantyCondition: "Kusht i personalizuar i ruajtur." });
    expect(custom.offerWarrantyCondition).toBe("Kusht i personalizuar i ruajtur.");
    const offer = normalizeOffer({ id: "old", customerName: "Besa", date: "2026-12-20" });
    expect(offer.offerDate).toBe("2026-12-20");
    expect(offer.customerName).toBe("Besa");
  });

  it("assigns a stable warranty code only when paid and hides the selling price", () => {
    const { settings, job } = acceptedJob();
    expect(job.marketingPhotoConsent).toBe(false);
    expect(job.warrantyCode).toBeUndefined();
    const paid = ensureCertificate({ ...job, status: "paid", workFinished: true, cascadeSell: 80000, invoiceNo: "" }, [job]);
    expect(paid.warrantyCode).toBe("LCP-2026-0001");
    expect(paid.handoverDate).toBeTruthy();
    const again = ensureCertificate(paid, [paid, { ...job, id: "other", warrantyCode: "LCP-2026-0001" }]);
    expect(again.warrantyCode).toBe("LCP-2026-0001");
    expect(nextWarrantyCode([paid], 2026)).toBe("LCP-2026-0002");
    const blank = certificateLines(paid, settings).join("\n");
    expect(blank).toContain("CERTIFIKATË PUNE DHE GARANCIE");
    expect(blank).toContain("Kodi i Garancisë: LCP-2026-0001");
    expect(blank).not.toContain("NIVF");
    expect(blank).not.toContain("Totali i paguar");
    expect(blank).not.toContain("80000");
    expect(blank).not.toContain("80,000");
    expect(blank).not.toContain("TVSH");
    expect(blank).toContain("[ ] Pëlqim opsional");
    expect(blank).toContain("______");
    const filled = certificateLines({ ...paid, invoiceNo: "NIVF-7", serial: "OUT-9", customerName: "Besa" }, settings).join("\n");
    expect(filled).toContain("Kodi i faturës së fiskalizuar (NIVF): NIVF-7");
    expect(filled).toContain("Klienti: Besa");
    expect(filled).toContain("Nr. serial i njësisë së jashtme: OUT-9");
    expect(filled).toContain(GAS_WARRANTY);
    expect(filled).toContain("Ligji nr. 124/2024");
    expect(filled).toContain("Ligjit nr. 116/2026");
    const htmlish = workDocumentLines({ ...paid, invoiceNo: "NIVF-7" }, settings).join("\n");
    expect(htmlish).not.toContain("Totali i paguar");
    const mail = workGmailUrl({ ...paid, email: "ana@example.com" }, settings, false);
    expect(mail).toContain("authuser=lcpclima%40gmail.com");
    expect(decodeURIComponent(mail)).not.toContain("Totali i paguar");
  });
});
