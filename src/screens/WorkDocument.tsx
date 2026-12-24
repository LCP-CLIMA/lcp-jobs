import logo from "../assets/logo.jpg";
import { certificateLines } from "../lib/certificate";
import { COMPANY } from "../lib/company";
import type { InstallJob, Settings } from "../lib/types";

export function workDocumentLines(job: InstallJob, settings: Settings): string[] {
  return certificateLines(job, settings);
}

export function WorkDocument({ job, settings }: { job: InstallJob; settings: Settings }) {
  const lines = workDocumentLines(job, settings);
  const sections = lines.filter((line) => /^\d\./.test(line) || line === "CERTIFIKATË PUNE DHE GARANCIE" || line.startsWith("5. PËRJASHTIMET"));
  return (
    <article className="print-sheet work-document certificate" data-testid="work-document">
      <img className="offer-logo" src={logo} alt="L.C.P Clima" />
      {lines.map((line, index) => {
        if (index < 3) return <p key={`${index}-${line}`} className="cert-head">{line}</p>;
        if (line === "CERTIFIKATË PUNE DHE GARANCIE" || sections.includes(line) || /^\d\./.test(line)) {
          return <h3 key={`${index}-${line}`}>{line}</h3>;
        }
        return <p key={`${index}-${line}`}>{line}</p>;
      })}
      <div className="sign"><div className="sign-line" /><p>Klienti</p></div>
      <div className="sign"><div className="sign-line" /><p>LCP Clima</p></div>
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

/** Gmail compose URL. iOS opens the Gmail app; other devices open Gmail web. */
export function workGmailUrl(job: InstallJob, settings: Settings, isIos: boolean): string {
  const { to, subject, body } = workMailParts(job, settings);
  const enc = encodeURIComponent;
  const account = COMPANY.email || "lcpclima@gmail.com";
  if (isIos) return `googlegmail:///co?to=${enc(to)}&subject=${enc(subject)}&body=${enc(body)}&account=${enc(account)}`;
  return `https://mail.google.com/mail/?authuser=${enc(account)}&view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`;
}
