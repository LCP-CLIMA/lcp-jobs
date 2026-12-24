import { useEffect, useState } from "react";
import { deletePhoto, getPhotos, putPhoto } from "../lib/db";
import { includeMediaForCustomer, isVideoBlob, MEDIA_FALLBACK_NOTE, MEDIA_SHARE_HINT, mediaShareFile, prepareJobMedia } from "../lib/jobMedia";
import { ensureCertificate, SUPPLY_OPTIONS } from "../lib/certificate";
import { customerOfferLines, includedOfferLines, offerCopy } from "../lib/offerCascade";
import type { JobRecord } from "../lib/types";
import { isFinished } from "../lib/status";
import type { InstallJob, Offer, PhotoRecord, Settings } from "../lib/types";
import { Field } from "../ui";
import { isIosDevice, WorkDocument, workDocumentLines, workGmailUrl, workMailParts } from "./WorkDocument";

function all(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ALL`;
}

function useUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

function MediaThumb({ photo }: { photo: PhotoRecord }) {
  const url = useUrl(photo.blob);
  if (!url) return null;
  if (isVideoBlob(photo.blob)) return <video src={url} muted playsInline />;
  return <img src={url} alt={photo.caption || "Foto e punës"} />;
}

export function AcceptedJobScreen({
  job,
  offer,
  settings,
  jobs = [],
  onSave,
  onUndo,
  onDelete,
  onPrint,
}: {
  job: InstallJob;
  offer?: Offer;
  settings: Settings;
  jobs?: JobRecord[];
  onSave: (job: InstallJob) => void;
  onUndo: () => void;
  onDelete: () => void;
  onPrint: () => void;
}) {
  const [draft, setDraft] = useState(() => ensureCertificate(job, jobs));
  const [askUndo, setAskUndo] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [media, setMedia] = useState<PhotoRecord[]>([]);
  const [mediaError, setMediaError] = useState("");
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
  useEffect(() => {
    void getPhotos(job.id).then(setMedia);
  }, [job.id]);
  useEffect(() => {
    const ready = ensureCertificate(job, jobs);
    if (ready.warrantyCode && ready.warrantyCode !== job.warrantyCode) {
      setDraft(ready);
      onSave(ready);
    }
  }, [job, jobs, onSave]);
  function save(next: InstallJob) {
    const stamped = ensureCertificate({ ...next, updatedAt: new Date().toISOString() }, jobs);
    setDraft(stamped);
    onSave(stamped);
  }
  async function addMedia(files: FileList | null) {
    if (!files?.length) return;
    setMediaError("");
    try {
      const next = [...media];
      for (const file of Array.from(files)) {
        const photo = await prepareJobMedia(draft.id, file);
        await putPhoto(photo);
        next.push(photo);
      }
      setMedia(next);
      setShareNote("");
    } catch {
      setMediaError("Nuk u ruajt skedari. Përdor një foto ose një video më të shkurtër.");
    }
  }
  function openGmail() {
    const ios = isIosDevice(navigator.userAgent, navigator.maxTouchPoints || 0);
    const href = workGmailUrl(draft, settings, ios);
    const full = workDocumentLines(draft, settings).join("\n");
    void navigator.clipboard?.writeText(full).catch(() => undefined);
    if (ios) window.location.href = href;
    else window.open(href, "_blank", "noopener");
  }
  async function sendToCustomer(kind: "email" | "share") {
    if (kind === "email" && !(draft.email || "").trim()) setShareNote("Shto emailin e klientit më sipër");
    const attach = includeMediaForCustomer(draft) && media.length > 0;
    if (attach) {
      const files = media.map((photo, index) => mediaShareFile(photo, index));
      const { subject, body } = workMailParts(draft, settings);
      try {
        if (navigator.canShare?.({ files })) {
          await navigator.share({ title: subject, text: body, files });
          setShareNote("U nda.");
          return;
        }
      } catch {
        /* fall through to the Gmail note */
      }
      setShareNote(MEDIA_FALLBACK_NOTE);
      if (kind === "email") {
        openGmail();
        setShareNote(`${MEDIA_FALLBACK_NOTE} Email-i u hap me përmbledhje të shkurtër; për certifikatën e plotë shtyp Print → Ruaj si PDF dhe bashkëngjite.`);
      } else void shareWork(draft, settings).then((note) => setShareNote(`${MEDIA_FALLBACK_NOTE} ${note}`));
      return;
    }
    if (kind === "email") {
      openGmail();
      setShareNote("Email-i u hap me përmbledhje të shkurtër; për certifikatën e plotë shtyp Print → Ruaj si PDF dhe bashkëngjite.");
    } else void shareWork(draft, settings).then(setShareNote);
  }
  return (
    <div className="stack" data-testid="accepted-job">
      <section className="card stack no-print">
        <h2>{draft.customerName || "Pa emër"}</h2>
        <p className="hint">{draft.phone}</p>
        <Field label="Adresa">
          <textarea data-testid="job-address" value={draft.address || ""} onChange={(event) => save({ ...draft, address: event.target.value })} />
        </Field>
        <Field label="Modeli">
          <input data-testid="job-model" value={draft.model || ""} onChange={(event) => save({ ...draft, model: event.target.value })} />
        </Field>
        <p>Totali: {all(draft.cascadeSell || 0)}</p>
        <p>Fitimi: {all(draft.cascadeProfit || 0)}</p>
        {draft.warrantyCode ? <p className="hint" data-testid="certificate-badge">Certifikata gati · {draft.warrantyCode}</p> : null}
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
        <div className="stack" data-testid="job-media">
          <h3>Foto dhe video të punës</h3>
          <label className="btn">
            Shto foto ose video
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              hidden
              data-testid="job-media-input"
              onChange={(event) => {
                void addMedia(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {mediaError ? <p className="warn">{mediaError}</p> : null}
          {media.length === 0 ? <p className="hint">Ende pa foto ose video.</p> : null}
          <div className="photos">
            {media.map((photo) => (
              <div key={photo.id} className="shot" data-testid="job-media-item">
                <MediaThumb photo={photo} />
                <button
                  type="button"
                  className="tag"
                  data-testid="delete-job-media"
                  onClick={() => {
                    void deletePhoto(photo.id);
                    setMedia((list) => list.filter((item) => item.id !== photo.id));
                    setShareNote("");
                  }}
                >
                  Fshi
                </button>
              </div>
            ))}
          </div>
          <label className="check-row">
            <input
              data-testid="include-media-customer"
              type="checkbox"
              checked={draft.includeMediaForCustomer === true}
              onChange={(event) => {
                setShareNote("");
                save({ ...draft, includeMediaForCustomer: event.target.checked });
              }}
            />
            <span>Përfshi fotot dhe videot për klientin</span>
          </label>
          <p className="hint">{MEDIA_SHARE_HINT}</p>
        </div>
        <details className="stack" data-testid="certificate-extra">
          <summary>Të dhëna shtesë për certifikatën</summary>
          <Field label="Përdorimi">
            <select data-testid="use-type" value={draft.useType || "Familjar"} onChange={(event) => save({ ...draft, useType: event.target.value === "Biznes" ? "Biznes" : "Familjar" })}>
              <option value="Familjar">Familjar</option>
              <option value="Biznes">Biznes</option>
            </select>
          </Field>
          <Field label="Furnizimi">
            <select data-testid="supply-source" value={draft.supplySource || SUPPLY_OPTIONS[0]} onChange={(event) => save({ ...draft, supplySource: event.target.value })}>
              {SUPPLY_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </Field>
          <Field label="Data e dorëzimit">
            <input data-testid="handover-date" type="date" value={draft.handoverDate || draft.installDate || draft.date} onChange={(event) => save({ ...draft, handoverDate: event.target.value })} />
          </Field>
          <Field label="Azot, bar">
            <input data-testid="nitrogen-bar" inputMode="decimal" value={draft.nitrogenBar || ""} onChange={(event) => save({ ...draft, nitrogenBar: event.target.value })} />
          </Field>
          <Field label="Azot, min">
            <input data-testid="nitrogen-min" inputMode="decimal" value={draft.nitrogenMin || ""} onChange={(event) => save({ ...draft, nitrogenMin: event.target.value })} />
          </Field>
          <Field label="Vakum, min">
            <input data-testid="vacuum-min" inputMode="decimal" value={draft.vacuumMin || ""} onChange={(event) => save({ ...draft, vacuumMin: event.target.value })} />
          </Field>
          <Field label="Temperatura e daljes, °C">
            <input data-testid="outlet-temp" inputMode="decimal" value={draft.outletTempC || ""} onChange={(event) => save({ ...draft, outletTempC: event.target.value })} />
          </Field>
          <label className="check-row">
            <input data-testid="test-ok" type="checkbox" checked={draft.testOk !== false} onChange={(event) => save({ ...draft, testOk: event.target.checked })} />
            <span>Prova teknike në rregull</span>
          </label>
          <label className="check-row">
            <input data-testid="marketing-photo-consent" type="checkbox" checked={draft.marketingPhotoConsent === true} onChange={(event) => save({ ...draft, marketingPhotoConsent: event.target.checked })} />
            <span>Pëlqim për foto montimi pa të dhëna identifikuese (Ligji nr. 124/2024)</span>
          </label>
        </details>
        {!finished ? <button type="button" className="btn gold" data-testid="finish-job" onClick={() => save({ ...draft, workFinished: true, status: "done" })}>Puna përfundoi</button> : null}
        {finished && draft.status !== "paid" ? <button type="button" className="btn gold" data-testid="confirm-payment" onClick={() => save({ ...draft, workFinished: true, status: "paid" })}>Konfirmo pagesën</button> : null}
        {finished ? (
          <div className="actions">
            <button type="button" className="btn" data-testid="print-work" onClick={onPrint}>Print</button>
            <button type="button" className="btn" data-testid="share-work" onClick={() => void sendToCustomer("share")}>Share</button>
            <button type="button" className="btn" data-testid="email-work" onClick={() => void sendToCustomer("email")}>Dërgo me email</button>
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
