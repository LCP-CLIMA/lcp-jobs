import { createInstallJob } from "./defaults";
import { offerCopy, quoteCascade } from "./offerCascade";
import type { InstallJob, JobRecord, Offer, Settings } from "./types";

export function findAcceptedJob(offer: Offer, jobs: JobRecord[]): InstallJob | undefined {
  return jobs.find((job): job is InstallJob => job.kind === "install" && (job.id === offer.acceptedJobId || job.sourceOfferId === offer.id));
}

/** Create one installation from a cascade offer. A second call returns the existing job. */
export function acceptCascadeOffer(offer: Offer, settings: Settings, jobs: JobRecord[]): { offer: Offer; job: InstallJob; created: boolean } {
  const existing = findAcceptedJob(offer, jobs);
  if (existing) return { offer: { ...offer, acceptedJobId: existing.id }, job: existing, created: false };
  if (!offer.cascade) throw new Error("Oferta nuk ka pajisje.");
  const quote = quoteCascade(offer.cascade, settings);
  const copy = offerCopy(settings, offer.warrantyOptionId || "opt1");
  const base = createInstallJob(settings);
  const brand = offer.cascade.blocks.map((block) => block.brand || "").filter(Boolean).join(", ");
  const job: InstallJob = {
    ...base,
    customerName: offer.customerName,
    phone: offer.phone,
    email: (offer.email || "").trim(),
    address: offer.address,
    date: offer.date,
    status: "scheduled",
    brand,
    model: offer.cascade.blocks.flatMap((block) => block.kind === "single" ? block.units.map((unit) => unit.model || "") : [block.outdoorModel || "", ...block.heads.map((head) => head.model || "")]).filter(Boolean).join(", "),
    sourceOfferId: offer.id,
    cascadeSnapshot: structuredClone(offer.cascade),
    cascadeShowVat: offer.showVat === true,
    cascadeShowModel: offer.showModel === true,
    cascadeSell: quote.sellTotal,
    cascadeProfit: quote.profit,
    cascadeCost: quote.expenses,
    cascadeVat: quote.customerVat,
    cascadeNet: quote.customerNet,
    jobWarranty: copy.warranty,
    jobWarrantyCondition: copy.condition,
    warrantyOptionId: offer.warrantyOptionId || "opt1",
    useType: "Familjar",
    supplySource: "Pajisje & tubacion nga LCP Clima",
    testOk: true,
    marketingPhotoConsent: false,
    showVatOnQuote: offer.showVat === true,
    money: {
      ...base.money!,
      sellingPrice: String(quote.sellTotal),
      unitSell: String(quote.sellTotal),
      unitBuy: String(Math.round(quote.equipmentBuy)),
    },
  };
  return { offer: { ...offer, acceptedJobId: job.id, updatedAt: new Date().toISOString() }, job, created: true };
}

export function undoCascadeAccept(_offer: Offer, job: InstallJob): boolean {
  return job.status !== "done" && job.status !== "paid" && job.workFinished !== true;
}
