import { useState } from "react";
import { customerOfferLines, includedOfferLines, offerCopy } from "../lib/offerCascade";
import { isFinished } from "../lib/status";
import type { InstallJob, Offer, Settings } from "../lib/types";
import { Field } from "../ui";
import { WorkDocument, workMailto } from "./WorkDocument";

function all(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ALL`;
}

export function AcceptedJobScreen({
  job,
  offer,
  settings,
  onSave,
  onUndo,
  onDelete,
  onPrint,
}: {
  job: InstallJob;
  offer?: Offer;
  settings: Settings;
  onSave: (job: InstallJob) => void;
  onUndo: () => void;
  onDelete: () => void;
  onPrint: () => void;
}) {
  const [draft, setDraft] = useState(job);
  const [askUndo, setAskUndo] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const snapshotOffer: Offer = {
    id: offer?.id || draft.sourceOfferId || draft.id,
    customerName: draft.customerName,
    phone: draft.phone,
    address: draft.address,
    date: draft.date,
    size: "",
    lines: [],
    showVat: draft.cascadeShowVat === true,
    packageIds: [],
    notes: "",
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt,
    showModel: true,
    cascade: draft.cascadeSnapshot,
  };
  const lines = customerOfferLines(snapshotOffer);
  const finished = draft.workFinished === true || isFinished(draft.status);
  function save(next: InstallJob) {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setDraft(stamped);
    onSave(stamped);
  }
  return (
    <div className="stack" data-testid="accepted-job">
      <section className="card stack no-print">
        <h2>{draft.customerName || "Pa emër"}</h2>
        <p className="hint">{draft.phone} · {draft.address}</p>
        <p>Totali: {all(draft.cascadeSell || 0)}</p>
        <p>Fitimi: {all(draft.cascadeProfit || 0)}</p>
        <Field label="Email i klientit">
          <input type="email" data-testid="job-email" value={draft.email || ""} onChange={(event) => save({ ...draft, email: event.target.value })} />
        </Field>
        <Field label="Data e montimit">
          <input data-testid="install-date" type="date" value={draft.installDate || draft.date} onChange={(event) => save({ ...draft, installDate: event.target.value })} />
        </Field>
        <Field label="Nr. serial i njësisë së jashtme">
          <input data-testid="outdoor-serial" value={draft.serial || ""} onChange={(event) => save({ ...draft, serial: event.target.value })} />
        </Field>
        {lines.filter((line) => line.startsWith("Koka ")).map((line) => (
          <Field key={line} label={`Nr. serial · ${line}`}>
            <input value={draft.headSerials?.[line] || ""} onChange={(event) => save({ ...draft, headSerials: { ...draft.headSerials, [line]: event.target.value } })} />
          </Field>
        ))}
        <Field label="Fatura e Fiskalizuar NIVF">
          <input data-testid="invoice-no" value={draft.invoiceNo || ""} onChange={(event) => save({ ...draft, invoiceNo: event.target.value })} />
        </Field>
        <Field label="Shënime për klientin">
          <textarea data-testid="customer-notes" value={draft.customerNotes || ""} onChange={(event) => save({ ...draft, customerNotes: event.target.value })} />
        </Field>
        <Field label="Garancia">
          <textarea value={draft.jobWarranty ?? offerCopy(settings).warranty} onChange={(event) => save({ ...draft, jobWarranty: event.target.value })} />
        </Field>
        <Field label="Kushti i garancisë">
          <textarea value={draft.jobWarrantyCondition ?? offerCopy(settings).condition} onChange={(event) => save({ ...draft, jobWarrantyCondition: event.target.value })} />
        </Field>
        <Field label="Garancia e pajisjes">
          <input data-testid="unit-warranty" value={draft.unitWarranty || ""} onChange={(event) => save({ ...draft, unitWarranty: event.target.value })} />
        </Field>
        {!finished ? <button type="button" className="btn gold" data-testid="finish-job" onClick={() => save({ ...draft, workFinished: true, status: "done" })}>Puna përfundoi</button> : null}
        {finished ? (
          <div className="actions">
            <button type="button" className="btn" data-testid="print-work" onClick={onPrint}>Print</button>
            <button type="button" className="btn" data-testid="share-work" onClick={() => void shareWork(draft, settings).then(setShareNote)}>Share</button>
            <button type="button" className="btn" data-testid="email-work" onClick={() => {
              if (!(draft.email || "").trim()) setShareNote("Shto emailin e klientit më sipër");
              window.location.href = workMailto(draft, settings);
            }}>Dërgo me email</button>
          </div>
        ) : null}
        {!finished ? <button type="button" className="btn" data-testid="undo-accept" onClick={() => setAskUndo(true)}>Kthe në ofertë</button> : null}
        {shareNote ? <p className="hint" data-testid="share-note">{shareNote}</p> : null}
        <button type="button" className="btn danger" data-testid="delete-job" onClick={() => setAskDelete(true)}>Fshi punën</button>
        {askDelete ? (
          <div className="callout">
            <p>Të fshihet kjo punë?</p>
            <button type="button" className="btn danger" data-testid="confirm-delete-job" onClick={onDelete}>Po</button>
          </div>
        ) : null}
        {askUndo ? (
          <div className="callout">
            <p>Të kthehet kjo punë në ofertë?</p>
            <button type="button" className="btn danger" data-testid="confirm-undo" onClick={onUndo}>Po</button>
          </div>
        ) : null}
      </section>
      <WorkDocument job={draft} settings={settings} />
      <p hidden>{includedOfferLines(settings).join(" ")}</p>
    </div>
  );
}

async function shareWork(job: InstallJob, settings: Settings): Promise<string> {
  const { workDocumentLines } = await import("./WorkDocument");
  const text = workDocumentLines(job, settings).join("\n");
  try {
    if (navigator.share) {
      await navigator.share({ title: "Fletë pune dhe garancie", text });
      return "U nda.";
    }
  } catch {
    /* fall through to copy */
  }
  try {
    await navigator.clipboard.writeText(text);
    return "U kopjua për shpërndarje";
  } catch {
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "flete-pune.txt";
    link.click();
    URL.revokeObjectURL(url);
    return "U shkarkua";
  }
}
