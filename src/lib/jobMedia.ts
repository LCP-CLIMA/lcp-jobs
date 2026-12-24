import { compressImage, newPhoto } from "./photos";
import type { InstallJob, PhotoRecord } from "./types";

export const MEDIA_FALLBACK_NOTE = "Shfletuesi nuk i bashkëngjit dot skedarët automatikisht — hapet Gmail dhe mund t'i shtosh nga galeria.";
export const MEDIA_SHARE_HINT = "Kur është aktive, hap menynë Share të telefonit me fotot/videot gati për Gmail (kujdes kufirin 25 MB të Gmail për video të gjata).";
const MAX_VIDEO_BYTES = 25_000_000;

export function includeMediaForCustomer(job: Pick<InstallJob, "includeMediaForCustomer"> | null | undefined): boolean {
  return job?.includeMediaForCustomer === true;
}

export function isVideoBlob(blob: Blob): boolean {
  return (blob.type || "").startsWith("video/");
}

export async function prepareJobMedia(jobId: string, file: Blob): Promise<PhotoRecord> {
  const video = isVideoBlob(file);
  if (video && file.size > MAX_VIDEO_BYTES) throw new Error("too big");
  const blob = video ? file : await compressImage(file);
  return newPhoto(jobId, blob, "other");
}

export function mediaShareFile(photo: PhotoRecord, index: number): File {
  const video = isVideoBlob(photo.blob);
  const ext = video ? ((photo.blob.type.split("/")[1] || "mp4").replace("quicktime", "mov")) : "jpg";
  const name = `${video ? "video" : "foto"}-${index + 1}.${ext}`;
  return new File([photo.blob], name, { type: photo.blob.type || (video ? "video/mp4" : "image/jpeg") });
}
