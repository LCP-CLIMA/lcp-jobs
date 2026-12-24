import logoUrl from "../assets/logo.jpg";
import {
  customerOfferLines,
  customerBenefitLines,
  offerExpiryISO,
  type CascadeQuote,
} from "./offerCascade";
import { formatDate } from "./format";
import type { Offer, Settings } from "./types";

export type OfferCard = {
  date: string;
  expiry?: string;
  name: string;
  address: string;
  phone: string;
  email?: string;
  systems: string[];
  customerLines: string[];
  includedLines: string[];
  units: { title: string; model: string; serial: string }[];
  showModel: boolean;
  showVat: boolean;
  laborTotal: number;
  total: number;
  vat: number;
  net: number;
};

const WIDTH = 1080;
const SCALE = 2;

function money(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ALL`;
}

export function offerCard(offer: Offer, quote: CascadeQuote, date: string, settings: Settings): OfferCard {
  return {
    date,
    expiry: formatDate(offerExpiryISO(offer, settings)),
    name: offer.customerName || "—",
    address: offer.address || "—",
    phone: offer.phone || "—",
    email: (offer.email || "").trim(),
    systems: quote.systems,
    customerLines: customerOfferLines(offer),
    includedLines: customerBenefitLines(offer, settings).map((line) => line.replace(/^•\s*/, "")),
    units: quote.units.map((unit) => ({ title: unit.title, model: unit.model, serial: unit.serial })),
    showModel: offer.showModel === true,
    showVat: offer.showVat === true,
    laborTotal: quote.laborTotal,
    total: quote.sellTotal,
    vat: quote.customerVat,
    net: quote.customerNet,
  };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function loadLogo(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Logo nuk u ngarkua."));
    image.src = logoUrl;
  });
}

/** Only the first wrapped line of a bullet item carries the bullet. */
export function bulletMarks(items: string[][]): boolean[] {
  return items.flatMap((lines) => lines.map((_, index) => index === 0));
}

export async function offerPngBlob(card: OfferCard): Promise<Blob> {
  const logo = await loadLogo();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kanavaca nuk u hap.");
  const pad = 64;
  const inner = WIDTH - pad * 2;
  ctx.font = "32px sans-serif";
  const benefitItems = card.includedLines.map((line) => wrap(ctx, line, inner - 36));
  const systemItems = card.customerLines.map((line) => wrap(ctx, line, inner - 36));
  const lineCount = (items: string[][]) => items.reduce((sum, lines) => sum + lines.length, 0);
  const height = 1024 + (card.email ? 44 : 0) + lineCount(systemItems) * 46 + systemItems.length * 8 + lineCount(benefitItems) * 42 + benefitItems.length * 8 + (card.showVat ? 120 : 40);
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#f6f4e8";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(40, 40, WIDTH - 80, height - 80);

  const drawLogo = Math.min(180, logo.width);
  const inset = 6;
  ctx.drawImage(logo, inset, inset, logo.width - inset * 2, logo.height - inset * 2, pad, 64, drawLogo, drawLogo * (logo.height / logo.width));
  let y = 64 + drawLogo * (logo.height / logo.width) + 72;
  ctx.fillStyle = "#0a1f33";
  ctx.font = "700 54px sans-serif";
  ctx.fillText("OFERTË", pad, y);
  y += 40;
  ctx.font = "28px sans-serif";
  ctx.fillStyle = "#4a5f75";
  ctx.fillText(card.date, pad, y);
  y += 36;
  if (card.expiry) ctx.fillText(`Vlen deri më ${card.expiry}`, pad, y);
  y += 48;
  ctx.fillStyle = "#0a1f33";
  ctx.font = "32px sans-serif";
  const contact = [`Emri: ${card.name}`, `Adresa: ${card.address}`, `Telefoni: ${card.phone}`];
  if (card.email) contact.push(`Email: ${card.email}`);
  for (const row of contact) {
    ctx.fillText(row, pad, y);
    y += 44;
  }
  y += 12;
  ctx.font = "700 34px sans-serif";
  for (const lines of systemItems) {
    lines.forEach((line, index) => {
      if (index === 0) ctx.fillText("•", pad, y);
      ctx.fillText(line, pad + 36, y);
      y += 46;
    });
    y += 8;
  }
  ctx.font = "32px sans-serif";
  y += 8;
  for (const lines of benefitItems) {
    lines.forEach((line, index) => {
      if (index === 0) ctx.fillText("•", pad, y);
      ctx.fillText(line, pad + 36, y);
      y += 42;
    });
    y += 8;
  }
  y += 20;
  if (card.showVat) {
    ctx.fillStyle = "#0a1f33";
    ctx.font = "28px sans-serif";
    ctx.fillText(`Çmimi pa TVSH: ${money(card.net)}`, pad, y);
    y += 40;
    ctx.fillText(`TVSH 21%: ${money(card.vat)}`, pad, y);
    y += 48;
  }
  ctx.fillStyle = "#0a1f33";
  ctx.fillRect(pad, y, inner, 88);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 32px sans-serif";
  ctx.fillText("Totali i ofertës", pad + 24, y + 54);
  ctx.textAlign = "right";
  ctx.fillText(money(card.total), WIDTH - pad - 24, y + 54);
  ctx.textAlign = "left";
  y += 130;
  ctx.fillStyle = "#4a5f75";
  ctx.font = "26px sans-serif";
  ctx.fillText("L.C.P CLIMA · +355 69 852 7648 · lcpclima@gmail.com", pad, y);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Imazhi nuk u krijua.");
  return blob;
}

export async function shareOfferImage(card: OfferCard): Promise<"shared" | "saved"> {
  const blob = await offerPngBlob(card);
  const file = new File([blob], "oferta-lcp-clima.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: "Ofertë L.C.P CLIMA" });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "oferta-lcp-clima.png";
  link.click();
  URL.revokeObjectURL(url);
  return "saved";
}
