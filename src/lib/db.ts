import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import {
  defaultSettings,
  exampleService,
  hitachiExample,
  normalizeJob,
  normalizeOffer,
  normalizeSettings,
  profitExample,
} from "./defaults";
import { makeSamplePhoto } from "./photos";
import type { Booking, JobRecord, Offer, PhotoRecord, Settings } from "./types";

interface Schema extends DBSchema {
  jobs: { key: string; value: JobRecord };
  photos: { key: string; value: PhotoRecord; indexes: { "by-job": string } };
  offers: { key: string; value: Offer };
  kv: { key: string; value: { key: string; value: Settings } };
  bookings: { key: string; value: Booking };
}

export type Loaded = {
  jobs: JobRecord[];
  settings: Settings;
  persisted: boolean | null;
  bookings: Booking[];
  offers: Offer[];
};

let opening: Promise<IDBPDatabase<Schema>> | null = null;

function database(): Promise<IDBPDatabase<Schema>> {
  if (!opening) {
    opening = openDB<Schema>("lcp-clima", 3, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("jobs")) db.createObjectStore("jobs", { keyPath: "id" });
        if (!db.objectStoreNames.contains("photos")) {
          const photos = db.createObjectStore("photos", { keyPath: "id" });
          photos.createIndex("by-job", "jobId");
        }
        if (!db.objectStoreNames.contains("offers")) db.createObjectStore("offers", { keyPath: "id" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv", { keyPath: "key" });
        if (!db.objectStoreNames.contains("bookings")) db.createObjectStore("bookings", { keyPath: "id" });
      },
    });
  }
  return opening;
}

async function persistStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

let loaded: Promise<Loaded> | null = null;

export function loadApp(): Promise<Loaded> {
  if (!loaded) loaded = load();
  return loaded;
}

async function load(): Promise<Loaded> {
  const db = await database();
  const existing = await db.get("kv", "settings");
  if (!existing) {
    const settings = defaultSettings();
    await db.put("kv", { key: "settings", value: settings });
    await db.put("jobs", hitachiExample());
    await db.put("jobs", profitExample());
    await db.put("jobs", exampleService());
    try {
      const blob = await makeSamplePhoto();
      await db.put("photos", {
        id: "example-photo",
        jobId: hitachiExample().id,
        caption: "Example photo (foto shembull). Delete this.",
        createdAt: "2026-11-22T09:00:00.000Z",
        tag: "before",
        blob,
      });
    } catch {
      /* sample photo is optional */
    }
  }
  const settings = normalizeSettings((await db.get("kv", "settings"))?.value);
  await db.put("kv", { key: "settings", value: settings });
  const jobs = (await db.getAll("jobs")).map((job) => normalizeJob(job));
  const bookings = await readBookings(db);
  const offers = (await db.getAll("offers")).map((offer) => normalizeOffer(offer)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const persisted = await persistStorage();
  return { jobs, settings, persisted, bookings, offers };
}

function cacheBookings(bookings: Booking[]) {
  try { localStorage.setItem("lcp-bookings", JSON.stringify(bookings)); } catch { /* private mode */ }
}

async function readBookings(db: IDBPDatabase<Schema>): Promise<Booking[]> {
  const stored = await db.getAll("bookings");
  if (stored.length) {
    cacheBookings(stored);
    return stored;
  }
  try {
    const cached = JSON.parse(localStorage.getItem("lcp-bookings") || "[]") as Booking[];
    if (Array.isArray(cached) && cached.length) {
      for (const booking of cached) await db.put("bookings", booking);
      return cached;
    }
  } catch { /* ignore a broken cache */ }
  return [];
}

export async function getBookings(): Promise<Booking[]> {
  const db = await database();
  return readBookings(db);
}

export async function saveBooking(booking: Booking): Promise<void> {
  const db = await database();
  await db.put("bookings", booking);
  cacheBookings(await db.getAll("bookings"));
}

export async function deleteBooking(id: string): Promise<void> {
  const db = await database();
  await db.delete("bookings", id);
  cacheBookings(await db.getAll("bookings"));
}

export async function getAllJobs(): Promise<JobRecord[]> {
  const db = await database();
  return (await db.getAll("jobs")).map((job) => normalizeJob(job));
}

export async function readNow(): Promise<Loaded> {
  const db = await database();
  const settings = normalizeSettings((await db.get("kv", "settings"))?.value);
  await db.put("kv", { key: "settings", value: settings });
  const jobs = (await db.getAll("jobs")).map((job) => normalizeJob(job));
  const bookings = await readBookings(db);
  const offers = (await db.getAll("offers")).map((offer) => normalizeOffer(offer)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  let persisted: boolean | null = null;
  try {
    persisted = (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    persisted = null;
  }
  return { jobs, settings, persisted, bookings, offers };
}

export async function saveJob(job: JobRecord): Promise<void> {
  const db = await database();
  await db.put("jobs", job);
}

export async function deleteJob(id: string): Promise<void> {
  const db = await database();
  const photos = await db.getAllFromIndex("photos", "by-job", id);
  const tx = db.transaction(["jobs", "photos"], "readwrite");
  for (const photo of photos) tx.objectStore("photos").delete(photo.id);
  tx.objectStore("jobs").delete(id);
  await tx.done;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await database();
  await db.put("kv", { key: "settings", value: settings });
}

export async function getPhotos(jobId: string): Promise<PhotoRecord[]> {
  const db = await database();
  const photos = await db.getAllFromIndex("photos", "by-job", jobId);
  return photos.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getAllPhotos(): Promise<PhotoRecord[]> {
  const db = await database();
  return db.getAll("photos");
}

export async function putPhoto(photo: PhotoRecord): Promise<void> {
  const db = await database();
  await db.put("photos", photo);
}

export async function deletePhoto(id: string): Promise<void> {
  const db = await database();
  await db.delete("photos", id);
}

export async function replaceAll(input: { jobs: JobRecord[]; settings: Settings; photos: PhotoRecord[]; offers?: Offer[]; bookings?: Booking[] }): Promise<void> {
  const db = await database();
  const tx = db.transaction(["jobs", "photos", "offers", "kv", "bookings"], "readwrite");
  await tx.objectStore("jobs").clear();
  await tx.objectStore("photos").clear();
  await tx.objectStore("offers").clear();
  if (input.bookings) await tx.objectStore("bookings").clear();
  for (const job of input.jobs) tx.objectStore("jobs").put(normalizeJob(job));
  for (const photo of input.photos) tx.objectStore("photos").put(photo);
  for (const offer of input.offers ?? []) tx.objectStore("offers").put(normalizeOffer(offer));
  for (const booking of input.bookings ?? []) tx.objectStore("bookings").put(booking);
  tx.objectStore("kv").put({ key: "settings", value: normalizeSettings(input.settings) });
  await tx.done;
  if (input.bookings) cacheBookings(input.bookings);
}

/** Add backup records whose ids are not already on this phone. Existing records stay. */
export async function mergeAll(input: { jobs: JobRecord[]; settings: Settings; photos: PhotoRecord[]; offers?: Offer[]; bookings?: Booking[] }): Promise<void> {
  const db = await database();
  const jobIds = new Set((await db.getAllKeys("jobs")).map(String));
  const photoIds = new Set((await db.getAllKeys("photos")).map(String));
  const offerIds = new Set((await db.getAllKeys("offers")).map(String));
  const bookingIds = new Set((await db.getAllKeys("bookings")).map(String));
  const tx = db.transaction(["jobs", "photos", "offers", "bookings"], "readwrite");
  for (const job of input.jobs) {
    if (!jobIds.has(job.id)) tx.objectStore("jobs").put(normalizeJob(job));
  }
  for (const photo of input.photos) {
    if (!photoIds.has(photo.id)) tx.objectStore("photos").put(photo);
  }
  for (const offer of input.offers ?? []) {
    if (!offerIds.has(offer.id)) tx.objectStore("offers").put(normalizeOffer(offer));
  }
  for (const booking of input.bookings ?? []) {
    if (!bookingIds.has(booking.id)) tx.objectStore("bookings").put(booking);
  }
  await tx.done;
  cacheBookings(await db.getAll("bookings"));
}

export async function clearAppData(): Promise<void> {
  const db = await database();
  const tx = db.transaction(["jobs", "photos", "offers", "bookings"], "readwrite");
  await tx.objectStore("jobs").clear();
  await tx.objectStore("photos").clear();
  await tx.objectStore("offers").clear();
  await tx.objectStore("bookings").clear();
  await tx.done;
  cacheBookings([]);
}

export async function getOffers(): Promise<Offer[]> {
  const db = await database();
  return (await db.getAll("offers")).map((offer) => normalizeOffer(offer)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveOffer(offer: Offer): Promise<void> {
  const db = await database();
  await db.put("offers", offer);
}

export async function deleteOffer(id: string): Promise<void> {
  const db = await database();
  await db.delete("offers", id);
}

export async function storageEstimate(): Promise<{ usage?: number; quota?: number; persisted: boolean | null }> {
  let persisted: boolean | null = null;
  try {
    persisted = (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    persisted = null;
  }
  try {
    const estimate = await navigator.storage?.estimate?.();
    return { usage: estimate?.usage, quota: estimate?.quota, persisted };
  } catch {
    return { persisted };
  }
}

export async function askPersist(): Promise<boolean | null> {
  return persistStorage();
}
