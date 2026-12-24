import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { acceptCascadeOffer } from "./acceptOffer";
import { createOffer, defaultSettings, normalizeJob } from "./defaults";
import { deleteJob, deletePhoto, getAllJobs, getPhotos, putPhoto, saveJob } from "./db";
import { includeMediaForCustomer, mediaShareFile } from "./jobMedia";
import { makeBlock } from "./offerCascade";
import { newPhoto } from "./photos";
import { isIosDevice, workGmailUrl } from "../screens/WorkDocument";

function sampleJob() {
  const settings = defaultSettings();
  const block = makeBlock("single", settings, "12k");
  const offer = {
    ...createOffer("12k"),
    customerName: "Ana",
    email: "ana@example.com",
    cascade: { blocks: [block], km: "0", kmRate: "22", otherExpense: "0" },
  };
  return { settings, job: acceptCascadeOffer(offer, settings, []).job };
}

describe("v24.3 Gmail compose and job media", () => {
  it("builds the iOS Gmail app URL and the desktop Gmail web URL", () => {
    const { settings, job } = sampleJob();
    const ios = workGmailUrl(job, settings, true);
    const web = workGmailUrl(job, settings, false);
    expect(ios.startsWith("googlegmail:///co?")).toBe(true);
    expect(ios).toContain("account=lcpclima%40gmail.com");
    expect(ios).toContain("to=ana%40example.com");
    expect(decodeURIComponent(ios)).toContain("Certifikatë pune dhe garancie - L.C.P CLIMA - Ana");
    expect(web.startsWith("https://mail.google.com/mail/?authuser=lcpclima%40gmail.com&view=cm&fs=1")).toBe(true);
    expect(web).toContain("to=ana%40example.com");
    expect(web).toContain("&su=");
    expect(web).toContain("&body=");
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0)).toBe(false);
  });

  it("defaults includeMediaForCustomer to false and persists the toggle", async () => {
    const { job } = sampleJob();
    expect(includeMediaForCustomer(job)).toBe(false);
    expect(normalizeJob({ kind: "install", id: "old-job" }).kind).toBe("install");
    const fresh = normalizeJob({ kind: "install", id: "old-job" });
    if (fresh.kind === "install") expect(fresh.includeMediaForCustomer).toBeUndefined();
    const on = { ...job, includeMediaForCustomer: true };
    await saveJob(on);
    const loaded = (await getAllJobs()).find((item) => item.id === job.id);
    expect(loaded?.kind).toBe("install");
    if (loaded?.kind === "install") expect(includeMediaForCustomer(loaded)).toBe(true);
    const again = normalizeJob(on);
    if (again.kind === "install") expect(again.includeMediaForCustomer).toBe(true);
  });

  it("adds and deletes job photos and videos, and removes them with the job", async () => {
    const { job } = sampleJob();
    await saveJob(job);
    const photo = newPhoto(job.id, new Blob(["photo"], { type: "image/jpeg" }), "other");
    const video = newPhoto(job.id, new Blob(["video"], { type: "video/mp4" }), "other");
    await putPhoto(photo);
    await putPhoto(video);
    const stored = await getPhotos(job.id);
    expect(stored.map((item) => item.id).sort()).toEqual([photo.id, video.id].sort());
    expect(mediaShareFile(stored.find((item) => item.id === video.id)!, 0).name).toContain("video-");
    await deletePhoto(photo.id);
    expect((await getPhotos(job.id)).map((item) => item.id)).toEqual([video.id]);
    await deleteJob(job.id);
    expect(await getPhotos(job.id)).toEqual([]);
    expect((await getAllJobs()).some((item) => item.id === job.id)).toBe(false);
  });
});
