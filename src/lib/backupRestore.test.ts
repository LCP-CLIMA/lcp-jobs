import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BACKUP_BAD_FILE, buildBackup, buildJsonBackup, readBackup } from "./backup";
import { createInstallJob, defaultSettings } from "./defaults";
import { clearAppData, getAllJobs, getAllPhotos, mergeAll, putPhoto, replaceAll, saveJob } from "./db";
import { newPhoto } from "./photos";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
    clear: () => memory.clear(),
    key: (index: number) => [...memory.keys()][index] ?? null,
    get length() { return memory.size; },
  },
});

describe("backup export and restore", () => {
  beforeEach(async () => {
    memory.clear();
    await clearAppData();
  });

  it("round-trips a JSON backup after the phone data is cleared", async () => {
    const settings = defaultSettings();
    const job = createInstallJob(settings, "job-1");
    job.customerName = "Ana";
    job.invoiceNo = "NIVF-1";
    job.warrantyCode = "LCP-2026-0001";
    await saveJob(job);
    const blob = await buildJsonBackup({ jobs: [job], settings, photos: [], offers: [], bookings: [] });
    const parsed = JSON.parse(await blob.text()) as { appVersion?: string; schemaVersion?: number; exportedAt?: string; jobs: { invoiceNo?: string; warrantyCode?: string }[] };
    expect(parsed.schemaVersion).toBe(3);
    expect(parsed.appVersion).toContain("v24.4.1");
    expect(parsed.exportedAt).toBeTruthy();
    expect(parsed.jobs[0].invoiceNo).toBe("NIVF-1");
    expect(parsed.jobs[0].warrantyCode).toBe("LCP-2026-0001");
    await clearAppData();
    expect(await getAllJobs()).toEqual([]);
    const restored = await readBackup(blob);
    await replaceAll(restored);
    const jobs = await getAllJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].customerName).toBe("Ana");
    if (jobs[0].kind === "install") expect(jobs[0].warrantyCode).toBe("LCP-2026-0001");
  });

  it("merges without overwriting an existing job and can replace everything", async () => {
    const settings = defaultSettings();
    const existing = createInstallJob(settings, "same");
    existing.customerName = "Ekzistues";
    await saveJob(existing);
    const incoming = createInstallJob(settings, "same");
    incoming.customerName = "Nga kopja";
    const extra = createInstallJob(settings, "new");
    extra.customerName = "E re";
    const blob = await buildJsonBackup({ jobs: [incoming, extra], settings, photos: [], offers: [], bookings: [] });
    const backup = await readBackup(blob);
    await mergeAll(backup);
    const merged = await getAllJobs();
    expect(merged.find((job) => job.id === "same")?.customerName).toBe("Ekzistues");
    expect(merged.find((job) => job.id === "new")?.customerName).toBe("E re");
    await replaceAll(backup);
    const replaced = await getAllJobs();
    expect(replaced.find((job) => job.id === "same")?.customerName).toBe("Nga kopja");
    expect(replaced).toHaveLength(2);
  });

  it("rejects a corrupted file and keeps photo and video blobs", async () => {
    await expect(readBackup(new Blob(["{jo json"], { type: "application/json" }))).rejects.toThrow(BACKUP_BAD_FILE);
    await expect(readBackup(new Blob(["hello"], { type: "text/plain" }))).rejects.toThrow(BACKUP_BAD_FILE);
    const settings = defaultSettings();
    const photo = newPhoto("job-1", new Blob(["foto"], { type: "image/jpeg" }), "other");
    const video = newPhoto("job-1", new Blob(["video"], { type: "video/mp4" }), "other");
    await putPhoto(photo);
    await putPhoto(video);
    const zip = await buildBackup({ jobs: [], settings, photos: [photo, video], offers: [], bookings: [] });
    await clearAppData();
    expect(await getAllPhotos()).toEqual([]);
    const restored = await readBackup(zip);
    await replaceAll(restored);
    const media = await getAllPhotos();
    expect(media).toHaveLength(2);
    expect(media.find((item) => item.id === video.id)?.blob.type).toBe("video/mp4");
    expect(await media.find((item) => item.id === photo.id)?.blob.text()).toBe("foto");
  });
});
