import JSZip from "jszip";
import { normalizeJob, normalizeOffer, normalizeSettings } from "./defaults";
import { APP_VERSION } from "./version";
import type { Booking, JobRecord, Offer, PhotoRecord, Settings } from "./types";

export const BACKUP_SCHEMA = 3;
export const LAST_BACKUP_KEY = "lcp-last-backup-at";
export const BACKUP_BAD_FILE = "Skedari nuk është një kopje rezervë e vlefshme e LCP Jobs.";

export type BackupBundle = {
  jobs: JobRecord[];
  settings: Settings;
  photos: PhotoRecord[];
  offers?: Offer[];
  bookings?: Booking[];
  localStorage?: Record<string, string>;
  exportedAt?: string;
  appVersion?: string;
  schemaVersion?: number;
};

type PhotoMeta = {
  id: string;
  jobId: string;
  caption?: string;
  createdAt?: string;
  tag?: PhotoRecord["tag"];
  mime?: string;
  file: string;
};

export function collectLocalStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key) continue;
      const value = localStorage.getItem(key);
      if (value != null) out[key] = value;
    }
  } catch { /* private mode */ }
  return out;
}

export function applyLocalStorage(values: Record<string, string> | undefined, mode: "merge" | "replace") {
  if (!values) return;
  try {
    for (const [key, value] of Object.entries(values)) {
      if (mode === "merge" && localStorage.getItem(key) != null) continue;
      localStorage.setItem(key, value);
    }
  } catch { /* private mode */ }
}

export function markBackupExported(at = new Date().toISOString()) {
  try { localStorage.setItem(LAST_BACKUP_KEY, at); } catch { /* private mode */ }
}

export function lastBackupAt(): string {
  try { return localStorage.getItem(LAST_BACKUP_KEY) || ""; } catch { return ""; }
}

export function backupAgeWarning(now = Date.now()): string {
  const at = lastBackupAt();
  if (!at) return "Asnjë kopje rezervë ende. Eksporto të dhënat që të mos humbasin.";
  const age = now - new Date(at).getTime();
  if (Number.isFinite(age) && age > 7 * 24 * 60 * 60 * 1000) return "Kopja e fundit rezervë është më e vjetër se 7 ditë.";
  return "";
}

function snapshot(bundle: BackupBundle, includePhotos: boolean) {
  return {
    schemaVersion: BACKUP_SCHEMA,
    version: 2,
    app: "lcp-clima",
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: bundle.settings,
    jobs: bundle.jobs,
    offers: bundle.offers ?? [],
    bookings: bundle.bookings ?? [],
    localStorage: bundle.localStorage ?? collectLocalStorage(),
    photoCount: includePhotos ? bundle.photos.length : 0,
  };
}

export async function buildJsonBackup(bundle: BackupBundle): Promise<Blob> {
  return new Blob([JSON.stringify(snapshot(bundle, false))], { type: "application/json" });
}

export async function buildBackup(bundle: BackupBundle): Promise<Blob> {
  const zip = new JSZip();
  const exportedAt = new Date().toISOString();
  zip.file(
    "README.txt",
    [
      "LCP Clima backup",
      `Exported: ${exportedAt}`,
      `Jobs: ${bundle.jobs.length}`,
      `Offers: ${bundle.offers?.length ?? 0}`,
      `Photos: ${bundle.photos.length}`,
      "",
      "Restore: open LCP Clima → Settings (Cilësimet) → Import backup, and choose this zip.",
      "This file contains customer names, phone numbers, addresses and job photos. Keep it private.",
    ].join("\n"),
  );
  zip.file("backup.json", JSON.stringify({ ...snapshot(bundle, true), exportedAt }));
  const meta: PhotoMeta[] = bundle.photos.map((photo) => {
    const mime = photo.blob.type || "image/jpeg";
    const ext = mime.startsWith("video/") ? (mime.split("/")[1] || "mp4").replace("quicktime", "mov") : "jpg";
    return {
      id: photo.id,
      jobId: photo.jobId,
      caption: photo.caption,
      createdAt: photo.createdAt,
      tag: photo.tag,
      mime,
      file: `photos/${photo.id}.${ext}`,
    };
  });
  zip.file("photos.json", JSON.stringify(meta));
  for (const photo of bundle.photos) {
    const item = meta.find((entry) => entry.id === photo.id);
    if (item) zip.file(item.file, await photo.blob.arrayBuffer());
  }
  return zip.generateAsync({ type: "blob" });
}

function asBundle(raw: {
  version?: number;
  schemaVersion?: number;
  settings?: Settings;
  jobs?: JobRecord[];
  offers?: Offer[];
  bookings?: Booking[];
  localStorage?: Record<string, string>;
  exportedAt?: string;
  appVersion?: string;
}): BackupBundle {
  if (!Array.isArray(raw.jobs)) throw new Error(BACKUP_BAD_FILE);
  const schema = raw.schemaVersion ?? raw.version;
  if (schema !== 1 && schema !== 2 && schema !== 3) throw new Error(BACKUP_BAD_FILE);
  return {
    jobs: raw.jobs.map((job) => normalizeJob(job)),
    settings: normalizeSettings(raw.settings),
    photos: [],
    offers: (raw.offers ?? []).map((offer) => normalizeOffer(offer)),
    bookings: Array.isArray(raw.bookings) ? raw.bookings : [],
    localStorage: raw.localStorage && typeof raw.localStorage === "object" ? raw.localStorage : {},
    exportedAt: raw.exportedAt,
    appVersion: raw.appVersion,
    schemaVersion: schema,
  };
}

export async function readJsonBackup(file: Blob): Promise<BackupBundle> {
  try {
    const raw = JSON.parse(await file.text()) as Parameters<typeof asBundle>[0];
    return asBundle(raw);
  } catch (error) {
    if (error instanceof Error && error.message === BACKUP_BAD_FILE) throw error;
    throw new Error(BACKUP_BAD_FILE);
  }
}

export async function readBackup(file: Blob): Promise<BackupBundle> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zipMagic = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!zipMagic) return readJsonBackup(new Blob([bytes], { type: file.type }));
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error(BACKUP_BAD_FILE);
  }
  const rawFile = zip.file("backup.json");
  if (!rawFile) throw new Error(BACKUP_BAD_FILE);
  let bundle: BackupBundle;
  try {
    bundle = asBundle(JSON.parse(await rawFile.async("string")) as Parameters<typeof asBundle>[0]);
  } catch (error) {
    if (error instanceof Error && error.message === BACKUP_BAD_FILE) throw error;
    throw new Error(BACKUP_BAD_FILE);
  }
  const photos: PhotoRecord[] = [];
  const metaFile = zip.file("photos.json");
  if (metaFile) {
    const meta = JSON.parse(await metaFile.async("string")) as PhotoMeta[];
    for (const item of meta) {
      const entry = zip.file(item.file) || zip.file(`photos/${item.id}.jpg`);
      if (!entry) continue;
      const payload = await entry.async("arraybuffer");
      photos.push({
        id: item.id,
        jobId: item.jobId,
        caption: item.caption ?? "",
        createdAt: item.createdAt ?? new Date().toISOString(),
        tag: item.tag ?? "other",
        blob: new Blob([payload], { type: item.mime || "image/jpeg" }),
      });
    }
  }
  return { ...bundle, photos };
}

export async function shareOrDownload(blob: Blob, filename: string): Promise<"shared" | "saved"> {
  const type = filename.endsWith(".json") ? "application/json" : "application/zip";
  const file = new File([blob], filename, { type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: "LCP Clima backup" });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return "saved";
}
