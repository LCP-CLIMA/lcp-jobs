import logo from "../assets/logo.jpg";
import { COMPANY } from "../lib/company";
import { customerOfferLines, isTenYearWarranty, offerCopy } from "../lib/offerCascade";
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
  const email = (job.email || "").trim();
  const lines = ["Fletë pune dhe garancie", job.customerName, job.phone, email ? `Email: ${email}` : "", job.address].filter((line) => line.trim());
  for (const line of customerOfferLines(offer)) {
    const serial = job.headSerials?.[line] || (line.includes("jashtme") ? job.serial : "");
    lines.push(serial ? `${line} · Nr. serial: ${serial}` : line);
  }
  const copy = offerCopy(settings);
  if (copy.install) lines.push(copy.install);
  const warranty = (job.jobWarranty || "").trim();
  const storedCondition = (job.jobWarrantyCondition || "").trim();
  const condition = storedCondition || (warranty && isTenYearWarranty(warranty) ? ((settings.offerWarrantyCondition || "").trim() || copy.condition) : "");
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
  if ((job.invoiceNo || "").trim()) lines.push(`Fatura e Fiskalizuar NIVF: ${job.invoiceNo!.trim()}`);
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
      {job.email?.trim() ? <p><b>Email:</b> {job.email.trim()}</p> : null}
      {job.installDate ? <p>{formatDate(job.installDate)}</p> : null}
      <ul className="offer-bullets">
        {lines.filter((line) => line !== "Fletë pune dhe garancie" && line !== job.customerName && line !== job.phone && line !== job.address && !line.startsWith("Email:") && line !== formatDate(job.installDate || "") && !line.startsWith("Totali") && !line.startsWith("Çmimi") && !line.startsWith("TVSH") && !line.startsWith("Fatura") && !line.startsWith("Ky dokument")).map((line) => (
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
      {job.invoiceNo?.trim() ? <p>Fatura e Fiskalizuar NIVF: {job.invoiceNo.trim()}</p> : null}
      <div className="sign"><div className="sign-line" /><p>Klienti</p></div>
      <div className="sign"><div className="sign-line" /><p>LCP Clima</p></div>
      <p className="hint">Ky dokument nuk zëvendëson faturën tatimore të fiskalizuar.</p>
    </article>
  );
}

export function workMailto(job: InstallJob, settings: Settings): string {
  const to = job.email?.trim() || "";
  const name = (job.customerName || "").trim();
  const subject = name ? `Fletë pune dhe garancie - L.C.P CLIMA - ${name}` : "Fletë pune dhe garancie - L.C.P CLIMA";
  const body = workDocumentLines(job, settings).join("\n");
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function isIosDevice(userAgent = "", maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export function workMailParts(job: InstallJob, settings: Settings): { to: string; subject: string; body: string } {
  const to = job.email?.trim() || "";
  const name = (job.customerName || "").trim();
  const subject = name ? `Fletë pune dhe garancie - L.C.P CLIMA - ${name}` : "Fletë pune dhe garancie - L.C.P CLIMA";
  return { to, subject, body: workDocumentLines(job, settings).join("\n") };
}

/** Gmail compose URL. iOS opens the Gmail app; other devices open Gmail web. */
export function workGmailUrl(job: InstallJob, settings: Settings, isIos: boolean): string {
  const { to, subject, body } = workMailParts(job, settings);
  const enc = encodeURIComponent;
  const account = COMPANY.email || "lcpclima@gmail.com";
  if (isIos) return `googlegmail:///co?to=${enc(to)}&subject=${enc(subject)}&body=${enc(body)}&account=${enc(account)}`;
  return `https://mail.google.com/mail/?authuser=${enc(account)}&view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`;
}
