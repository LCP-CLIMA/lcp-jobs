import logo from "../assets/logo.jpg";
import { certificateLines } from "../lib/certificate";
import { COMPANY } from "../lib/company";
import { customerOfferLines } from "../lib/offerCascade";
import type { InstallJob, Settings } from "../lib/types";

export function workDocumentLines(job: InstallJob, settings: Settings): string[] {
  return certificateLines(job, settings);
}

function isSectionTitle(line: string): boolean {
  return line === "CERTIFIKATË PUNE DHE GARANCIE" || (/^[1-8]\. [A-ZÇË]/.test(line) && line === line.toUpperCase());
}

export function WorkDocument({ job, settings }: { job: InstallJob; settings: Settings }) {
  const lines = workDocumentLines(job, settings);
  const head = lines.slice(0, 4);
  const sections: string[][] = [];
  for (const line of lines.slice(4)) {
    if (/^[1-8]\. /.test(line) && line === line.toUpperCase()) sections.push([line]);
    else if (sections.length) sections[sections.length - 1].push(line);
    else sections.push([line]);
  }
  return (
    <article className="print-sheet work-document certificate" data-testid="work-document">
      <img className="offer-logo" src={logo} alt="L.C.P Clima" />
      {head.map((line, index) => index < 3
        ? <p key={`${index}-${line}`} className="cert-head">{line}</p>
        : <h3 key={`${index}-${line}`}>{line}</h3>)}
      {sections.map((section) => (
        <section key={section[0]} className="cert-section">
          {section.map((line, index) => isSectionTitle(line)
            ? <h3 key={`${index}-${line}`}>{line}</h3>
            : <p key={`${index}-${line}`}>{line}</p>)}
        </section>
      ))}
    </article>
  );
}

export function workMailto(job: InstallJob, settings: Settings): string {
  const { to, subject, body } = workMailParts(job, settings);
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function isIosDevice(userAgent = "", maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export function workMailParts(job: InstallJob, settings: Settings): { to: string; subject: string; body: string } {
  const to = job.email?.trim() || "";
  const name = (job.customerName || "").trim();
  const subject = name ? `Certifikatë pune dhe garancie - L.C.P CLIMA - ${name}` : "Certifikatë pune dhe garancie - L.C.P CLIMA";
  return { to, subject, body: workDocumentLines(job, settings).join("\n") };
}

/** Short Gmail body. The full 8-section certificate stays on Share and Print. */
export function workEmailSummary(job: InstallJob, _settings: Settings): string {
  const name = (job.customerName || "").trim() || "klient";
  const lines = [
    `Përshëndetje ${name},`,
    "",
    `Kodi i Garancisë: ${job.warrantyCode || "—"}`,
  ];
  const offer = {
    id: job.id,
    customerName: job.customerName,
    phone: job.phone,
    address: job.address,
    date: job.date,
    size: "" as const,
    lines: [],
    showVat: false,
    packageIds: [],
    notes: "",
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    showModel: true,
    cascade: job.cascadeSnapshot,
  };
  for (const line of customerOfferLines(offer)) {
    const serial = job.headSerials?.[line] || (line.includes("jashtme") ? job.serial : "");
    lines.push(serial ? `${line} · Nr. serial: ${serial}` : line);
  }
  if ((job.brand || "").trim()) lines.push(`Marka: ${job.brand.trim()}`);
  if ((job.model || "").trim()) lines.push(`Modeli: ${job.model.trim()}`);
  if ((job.serial || "").trim()) lines.push(`Nr. serial i njësisë së jashtme: ${job.serial.trim()}`);
  if ((job.invoiceNo || "").trim()) lines.push(`Kodi i faturës së fiskalizuar (NIVF): ${job.invoiceNo!.trim()}`);
  lines.push(
    "Të drejtat ligjore të konsumatorit mbeten sipas Ligjit nr. 9902/2008 dhe Ligjit nr. 116/2026.",
    "Certifikata e plotë e punës dhe garancisë është bashkëngjitur si PDF.",
    "",
    "L.C.P CLIMA",
    "Tel: +355 69 852 7648",
    `Email: ${COMPANY.email}`,
  );
  return lines.join("\n");
}

/** Gmail compose URL. iOS opens the Gmail app; other devices open Gmail web. */
export function workGmailUrl(job: InstallJob, settings: Settings, isIos: boolean): string {
  const to = job.email?.trim() || "";
  const name = (job.customerName || "").trim();
  const subject = name ? `Certifikatë pune dhe garancie - L.C.P CLIMA - ${name}` : "Certifikatë pune dhe garancie - L.C.P CLIMA";
  const body = workEmailSummary(job, settings);
  const enc = encodeURIComponent;
  const account = COMPANY.email || "lcpclima@gmail.com";
  if (isIos) return `googlegmail:///co?to=${enc(to)}&subject=${enc(subject)}&body=${enc(body)}&account=${enc(account)}`;
  return `https://mail.google.com/mail/?authuser=${enc(account)}&view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`;
}
