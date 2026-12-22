import logo from "../assets/logo.jpg";
import { COMPANY } from "../lib/company";
import { customerOfferLines, offerCopy } from "../lib/offerCascade";
import { formatDate } from "../lib/format";
import type { InstallJob, Offer, Settings } from "../lib/types";

function all(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ALL`;
}

export function workDocumentLines(job: InstallJob, settings: Settings): string[] {
  const offer: Offer = {
    id: job.sourceOfferId || job.id,
    customerName: job.customerName,
    phone: job.phone,
    address: job.address,
    date: job.date,
    size: "",
    lines: [],
    showVat: job.cascadeShowVat === true,
    packageIds: [],
    notes: "",
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    showModel: job.cascadeShowModel === true,
    cascade: job.cascadeSnapshot,
  };
  const lines = ["Fletë pune dhe garancie", job.customerName, job.phone, job.address].filter((line) => line.trim());
  if (job.installDate) lines.push(formatDate(job.installDate));
  for (const line of customerOfferLines(offer)) {
    const serial = job.headSerials?.[line] || (line.includes("jashtme") ? job.serial : "");
    lines.push(serial ? `${line} · Nr. serial: ${serial}` : line);
  }
  const copy = offerCopy(settings);
  if (copy.install) lines.push(copy.install);
  const warranty = (job.jobWarranty || "").trim();
  const condition = (job.jobWarrantyCondition || "").trim() || (warranty ? copy.condition : "");
  if (warranty) {
    lines.push(warranty);
    if (condition) lines.push(condition);
  }
  if (copy.membership) lines.push(copy.membership);
  lines.push(...copy.extra);
  if ((job.unitWarranty || "").trim()) lines.push(`Garancia e pajisjes: ${job.unitWarranty!.trim()}`);
  if ((job.customerNotes || "").trim()) lines.push(job.customerNotes!.trim());
  if (job.cascadeShowVat) {
    lines.push(`Çmimi pa TVSH: ${all(job.cascadeNet || 0)}`);
    lines.push(`TVSH 21%: ${all(job.cascadeVat || 0)}`);
  }
  lines.push(`Totali i paguar: ${all(job.cascadeSell || 0)}`);
  if ((job.invoiceNo || "").trim()) lines.push(`Fatura tatimore nr. ${job.invoiceNo!.trim()}`);
  lines.push("Ky dokument nuk zëvendëson faturën tatimore të fiskalizuar.");
  return lines;
}

export function WorkDocument({ job, settings }: { job: InstallJob; settings: Settings }) {
  const lines = workDocumentLines(job, settings);
  return (
    <article className="print-sheet work-document" data-testid="work-document">
      <img className="offer-logo" src={logo} alt="L.C.P Clima" />
      <p>{COMPANY.legal} · NUIS {COMPANY.nuis} · {COMPANY.city}{settings.companyPhone ? ` · ${settings.companyPhone}` : ""}</p>
      <h2>Fletë pune dhe garancie</h2>
      {job.customerName ? <p><b>Emri:</b> {job.customerName}</p> : null}
      {job.address ? <p><b>Adresa:</b> {job.address}</p> : null}
      {job.phone ? <p><b>Telefoni:</b> {job.phone}</p> : null}
      {job.installDate ? <p>{formatDate(job.installDate)}</p> : null}
      <ul className="offer-bullets">
        {lines.filter((line) => line !== "Fletë pune dhe garancie" && line !== job.customerName && line !== job.phone && line !== job.address && !line.startsWith("Totali") && !line.startsWith("Çmimi") && !line.startsWith("TVSH") && !line.startsWith("Fatura") && !line.startsWith("Ky dokument")).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {job.cascadeShowVat ? (
        <>
          <div className="kv"><span>Çmimi pa TVSH</span><b>{all(job.cascadeNet || 0)}</b></div>
          <div className="kv"><span>TVSH 21%</span><b>{all(job.cascadeVat || 0)}</b></div>
        </>
      ) : null}
      <div className="kv total-line"><span>Totali i paguar</span><b>{all(job.cascadeSell || 0)}</b></div>
      {job.invoiceNo?.trim() ? <p>Fatura tatimore nr. {job.invoiceNo.trim()}</p> : null}
      <div className="sign"><div className="sign-line" /><p>Klienti</p></div>
      <div className="sign"><div className="sign-line" /><p>LCP Clima</p></div>
      <p className="hint">Ky dokument nuk zëvendëson faturën tatimore të fiskalizuar.</p>
    </article>
  );
}
