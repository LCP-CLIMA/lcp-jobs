import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { acceptCascadeOffer } from "./acceptOffer";
import { ensureCertificate } from "./certificate";
import { dayState, jobEntries } from "./calendar";
import { createOffer, defaultSettings, normalizeJob } from "./defaults";
import { getOffers, readNow, replaceAll, saveOffer } from "./db";
import { makeBlock } from "./offerCascade";
import { workDocumentLines, workEmailSummary, workGmailUrl } from "../screens/WorkDocument";

function paidJob() {
  const settings = defaultSettings();
  const block = makeBlock("single", settings, "12k");
  block.units[0].unitBuy = "40000";
  block.units[0].unitPrice = "80000";
  block.units[0].model = "FTXF35";
  const offer = {
    ...createOffer("12k"),
    customerName: "Ana",
    phone: "0690000000",
    email: "ana@example.com",
    address: "Shkodër",
    date: "2026-12-24",
    cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" },
  };
  const job = acceptCascadeOffer(offer, settings, []).job;
  return { settings, offer, job: ensureCertificate({ ...job, status: "paid", workFinished: true, serial: "OUT-1", invoiceNo: "NIVF-9" }, [job]) };
}

describe("v24.4.1 email, calendar, restore", () => {
  it("keeps Gmail compose URLs short and leaves Share on the full certificate", () => {
    const { settings, job } = paidJob();
    const ios = workGmailUrl(job, settings, true);
    const web = workGmailUrl(job, settings, false);
    expect(ios.length).toBeLessThan(1800);
    expect(web.length).toBeLessThan(1800);
    const summary = workEmailSummary(job, settings);
    expect(summary).toContain("Përshëndetje Ana");
    expect(summary).toContain(`Kodi i Garancisë: ${job.warrantyCode}`);
    expect(summary).toContain("FTXF35");
    expect(summary).toContain("OUT-1");
    expect(summary).toContain("NIVF-9");
    expect(summary).toContain("Ligjit nr. 9902/2008");
    expect(summary).toContain("Ligjit nr. 116/2026");
    expect(summary).toContain("Certifikata e plotë e punës dhe garancisë është bashkëngjitur si PDF.");
    expect(summary).not.toContain("Totali");
    expect(summary).not.toContain("TVSH");
    expect(summary).not.toContain("80000");
    const blank = workEmailSummary({ ...job, invoiceNo: "" }, settings);
    expect(blank).not.toContain("NIVF");
    const share = workDocumentLines(job, settings).join("\n");
    expect(share).toContain("8. DEKLARATA");
    expect(share).toContain("Modeli: FTXF35");
    expect(share).not.toContain("Totali i paguar");
  });

  it("keeps one calendar entry and does not mark a paid day as full", () => {
    const settings = defaultSettings();
    const { offer, job } = paidJob();
    const again = acceptCascadeOffer({ ...offer, acceptedJobId: job.id }, settings, [job, job]);
    expect(again.created).toBe(false);
    expect(again.job.id).toBe(job.id);
    const paid = { ...job, status: "paid" as const, workFinished: true };
    expect(jobEntries([paid, paid])).toHaveLength(1);
    const state = dayState(paid.date, settings, [], [paid]);
    expect(state.free).toBe(3);
    expect(state.booked).toBe(0);
    const done = dayState(paid.date, settings, [], [{ ...paid, status: "done" }]);
    expect(done.booked).toBe(0);
  });

  it("reloads offers with jobs after a restore and keeps saved job fields", async () => {
    const settings = defaultSettings();
    const offer = { ...createOffer("12k"), customerName: "Besa" };
    await saveOffer(offer);
    const { job } = paidJob();
    await replaceAll({ jobs: [job], settings, photos: [], offers: [offer], bookings: [] });
    const loaded = await readNow();
    expect(loaded.offers.some((item) => item.id === offer.id && item.customerName === "Besa")).toBe(true);
    expect((await getOffers()).some((item) => item.customerName === "Besa")).toBe(true);
    const kept = normalizeJob({ ...job, warrantyCode: "LCP-2026-0007", invoiceNo: "NIVF-3", address: "Rruga e re", model: "FTXF35" });
    expect(kept.kind).toBe("install");
    if (kept.kind === "install") {
      expect(kept.warrantyCode).toBe("LCP-2026-0007");
      expect(kept.invoiceNo).toBe("NIVF-3");
      expect(kept.address).toBe("Rruga e re");
      expect(kept.model).toBe("FTXF35");
    }
  });
});
