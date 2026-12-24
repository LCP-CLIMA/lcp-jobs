import { formatDate } from "./format";
import type { Booking, CalendarSettings, JobRecord, Settings } from "./types";

export const TZ = "Europe/Tirane";
export const WEEKDAYS = ["E Diel", "E Hënë", "E Martë", "E Mërkurë", "E Enjte", "E Premte", "E Shtunë"];
export const MONTHS = ["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"];

export const SERVICE_LABEL: Record<Booking["service"], string> = {
  clean: "Pastrim AC",
  install: "Montim",
  repair: "Riparim / Kontroll",
  quote: "Vizitë ofertë",
};

export const DURATIONS: { min: number; label: string }[] = [
  { min: 60, label: "1 orë" },
  { min: 90, label: "1.5 orë" },
  { min: 120, label: "2 orë" },
  { min: 180, label: "3 orë" },
  { min: 240, label: "4 orë" },
];

export function defaultCalendar(): CalendarSettings {
  return {
    workDays: [false, true, true, true, true, true, false],
    slots: [
      { start: "08:30", end: "11:00" },
      { start: "11:30", end: "14:00" },
      { start: "14:30", end: "17:00" },
    ],
    googleUrl: "",
    googleToken: "",
  };
}

export function calendarOf(settings: Settings): CalendarSettings {
  const base = defaultCalendar();
  const raw = settings.calendar;
  if (!raw) return base;
  return {
    workDays: raw.workDays?.length === 7 ? raw.workDays : base.workDays,
    slots: raw.slots?.length ? raw.slots : base.slots,
    googleUrl: raw.googleUrl ?? "",
    googleToken: raw.googleToken ?? "",
  };
}

function part(parts: Intl.DateTimeFormatPart[], type: string): string {
  return parts.find((item) => item.type === type)?.value ?? "";
}

/** Calendar day and clock in Europe/Tirane, not the phone's zone. */
export function tiraneNow(now = new Date()): { date: string; minutes: number; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    date: `${part(parts, "year")}-${part(parts, "month")}-${part(parts, "day")}`,
    minutes: Number(part(parts, "hour")) * 60 + Number(part(parts, "minute")),
    weekday: weekdayMap[part(parts, "weekday")] ?? 0,
  };
}

export function weekdayOf(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days, 12));
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(next.getUTCDate()).padStart(2, "0");
  return `${next.getUTCFullYear()}-${mm}-${dd}`;
}

export function minutesOf(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

export function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function endClock(start: string, durationMin: number): string {
  return clock(minutesOf(start) + durationMin);
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function jobEntries(jobs: JobRecord[]): Booking[] {
  const seen = new Set<string>();
  return jobs
    .filter((job) => {
      if (job.status === "quote" || !/^\d{4}-\d{2}-\d{2}/.test(job.date || "") || seen.has(job.id)) return false;
      seen.add(job.id);
      return true;
    })
    .map((job) => ({
      id: `job-${job.id}`,
      customerName: job.customerName || "Punë",
      phone: job.phone || "",
      service: job.kind === "service" ? "repair" as const : "install" as const,
      date: job.date.slice(0, 10),
      start: "08:30",
      durationMin: 510,
      address: job.address || "",
      notes: "Shërbime & Montime",
      source: "job" as const,
      jobId: job.id,
      blocksDay: job.status === "scheduled" || job.status === "progress",
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    }));
}

export type Busy = Booking & { blocksDay?: boolean };

export function busyOn(date: string, bookings: Booking[], jobs: JobRecord[]): Busy[] {
  const own = bookings.filter((item) => item.date === date);
  const linked = jobEntries(jobs).filter((item) => item.date === date);
  return [...own, ...linked];
}

export function slotTaken(start: string, end: string, busy: Busy[]): Busy | undefined {
  const startMin = minutesOf(start);
  const endMin = minutesOf(end);
  return busy.find((item) => {
    if (item.source === "job" && !item.blocksDay) return false;
    if (item.blocksDay) return true;
    return overlaps(startMin, endMin, minutesOf(item.start), minutesOf(item.start) + item.durationMin);
  });
}

export function dayState(date: string, settings: Settings, bookings: Booking[], jobs: JobRecord[]): { off: boolean; free: number; booked: number } {
  const cal = calendarOf(settings);
  if (!cal.workDays[weekdayOf(date)]) return { off: true, free: 0, booked: 0 };
  const busy = busyOn(date, bookings, jobs);
  if (busy.some((item) => item.blocksDay)) return { off: false, free: 0, booked: cal.slots.length };
  let free = 0;
  let booked = 0;
  for (const slot of cal.slots) {
    if (slotTaken(slot.start, slot.end, busy)) booked += 1;
    else free += 1;
  }
  return { off: false, free, booked };
}

export function firstFree(settings: Settings, bookings: Booking[], jobs: JobRecord[], now = new Date()): { date: string; start: string; end: string } | null {
  const cal = calendarOf(settings);
  const today = tiraneNow(now);
  for (let offset = 0; offset < 60; offset += 1) {
    const date = addDays(today.date, offset);
    if (!cal.workDays[weekdayOf(date)]) continue;
    const busy = busyOn(date, bookings, jobs);
    if (busy.some((item) => item.blocksDay)) continue;
    for (const slot of cal.slots) {
      if (offset === 0 && minutesOf(slot.start) <= today.minutes) continue;
      if (!slotTaken(slot.start, slot.end, busy)) return { date, start: slot.start, end: slot.end };
    }
  }
  return null;
}

export function freeBanner(slot: { date: string; start: string } | null): string {
  if (!slot) return "Nuk ka vend të lirë në 60 ditët e ardhshme.";
  return `Vendi i parë i lirë: ${WEEKDAYS[weekdayOf(slot.date)]}, ${formatDate(slot.date).slice(0, 5)} · ${slot.start}`;
}

export function findOverlap(candidate: Pick<Booking, "id" | "date" | "start" | "durationMin">, busy: Busy[]): Busy | undefined {
  const start = minutesOf(candidate.start);
  const end = start + candidate.durationMin;
  return busy.find((item) => {
    if (item.id === candidate.id) return false;
    if (item.blocksDay) return true;
    return overlaps(start, end, minutesOf(item.start), minutesOf(item.start) + item.durationMin);
  });
}

function stamp(date: string, hhmm: string): string {
  return `${date.replace(/-/g, "")}T${hhmm.replace(":", "")}00`;
}

export function googleTemplateUrl(booking: Booking): string {
  const end = endClock(booking.start, booking.durationMin);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${SERVICE_LABEL[booking.service]} · ${booking.customerName}`,
    dates: `${stamp(booking.date, booking.start)}/${stamp(booking.date, end)}`,
    ctz: TZ,
    details: [booking.phone, booking.notes].filter(Boolean).join("\n"),
    location: booking.address || "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function bookingIcs(booking: Booking): string {
  const end = endClock(booking.start, booking.durationMin);
  const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LCP Clima//Kalendar//SQ",
    "BEGIN:VEVENT",
    `UID:${booking.id}@lcp-clima`,
    `DTSTART;TZID=${TZ}:${stamp(booking.date, booking.start)}`,
    `DTEND;TZID=${TZ}:${stamp(booking.date, end)}`,
    `SUMMARY:${escape(`${SERVICE_LABEL[booking.service]} · ${booking.customerName}`)}`,
    `LOCATION:${escape(booking.address || "")}`,
    `DESCRIPTION:${escape([booking.phone, booking.notes].filter(Boolean).join("\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** Digits for wa.me. Albanian mobiles become 355…, including 06…, +355…, and 00355…. */
export function waDigits(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `355${digits.slice(1)}`;
  else if (digits.length === 9 && digits.startsWith("6")) digits = `355${digits}`;
  return digits;
}

export function whatsappLink(phone: string, text?: string): string {
  const digits = waDigits(phone);
  const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

function addressClause(address: string): string {
  const place = address.trim();
  return place ? `, në adresën: ${place}` : "";
}

export function confirmWhatsAppText(booking: Pick<Booking, "customerName" | "service" | "date" | "start" | "address">): string {
  const name = booking.customerName.trim() || "klient";
  return `Përshëndetje ${name}, konfirmojmë rezervimin tuaj me L.C.P CLIMA për ${SERVICE_LABEL[booking.service]} më ${formatDate(booking.date)} në orën ${booking.start}${addressClause(booking.address)}. Për çdo ndryshim na shkruani ose na telefononi në +355 69 852 7648. Faleminderit!`;
}

export function reminderWhatsAppText(booking: Pick<Booking, "customerName" | "service" | "date" | "start" | "address">): string {
  const name = booking.customerName.trim() || "klient";
  return `Përshëndetje ${name}, ju kujtojmë rezervimin tuaj me L.C.P CLIMA për ${SERVICE_LABEL[booking.service]} më ${formatDate(booking.date)} në orën ${booking.start}${addressClause(booking.address)}. Ju lutemi na konfirmoni nëse orari mbetet në fuqi. Faleminderit!`;
}

export type WaKind = "confirm" | "reminder";
export type WaSent = { confirm?: string; reminder?: string };

const WA_KEY = "lcp-wa-booking";

function readWaMap(): Record<string, WaSent> {
  try {
    const raw = JSON.parse(localStorage.getItem(WA_KEY) || "{}") as Record<string, WaSent>;
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

export function waSentOf(id: string): WaSent {
  return readWaMap()[id] || {};
}

export function markWaSent(id: string, kind: WaKind, at = new Date().toISOString()): WaSent {
  const all = readWaMap();
  const next = { ...(all[id] || {}), [kind]: at };
  all[id] = next;
  try { localStorage.setItem(WA_KEY, JSON.stringify(all)); } catch { /* private mode */ }
  return next;
}

export function clearWaSent(id: string) {
  const all = readWaMap();
  if (!(id in all)) return;
  delete all[id];
  try { localStorage.setItem(WA_KEY, JSON.stringify(all)); } catch { /* private mode */ }
}

export function waStamp(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  return `${part(parts, "day")}/${part(parts, "month")} ${part(parts, "hour")}:${part(parts, "minute")}`;
}

export type GoogleEvent = {
  id: string;
  title: string;
  date: string;
  start: string;
  durationMin: number;
  location: string;
  description: string;
  lcpBookingId: string;
};

export async function pullGoogle(settings: Settings): Promise<GoogleEvent[]> {
  const cal = calendarOf(settings);
  if (!cal.googleUrl || !cal.googleToken) return [];
  const url = new URL(cal.googleUrl);
  url.searchParams.set("token", cal.googleToken);
  url.searchParams.set("action", "list");
  const response = await fetch(url.toString());
  const data = await response.json() as { ok?: boolean; events?: GoogleEvent[]; error?: string };
  if (!data.ok || !Array.isArray(data.events)) throw new Error(data.error || "Google Calendar nuk u lexua.");
  return data.events;
}

export async function pushGoogle(settings: Settings, action: "create" | "update" | "delete", booking: Booking): Promise<string> {
  const cal = calendarOf(settings);
  if (!cal.googleUrl || !cal.googleToken) return booking.googleEventId || "";
  const response = await fetch(cal.googleUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ token: cal.googleToken, action, booking }),
  });
  const data = await response.json() as { ok?: boolean; googleEventId?: string; error?: string };
  if (!data.ok) throw new Error(data.error || "Google Calendar nuk u përditësua.");
  return data.googleEventId || booking.googleEventId || "";
}

export function googleAsBookings(events: GoogleEvent[], local: Booking[]): Booking[] {
  const known = new Set(local.map((item) => item.googleEventId).filter(Boolean));
  const localIds = new Set(local.map((item) => item.id));
  return events
    .filter((event) => !known.has(event.id) && !(event.lcpBookingId && localIds.has(event.lcpBookingId)))
    .map((event) => ({
      id: `g-${event.id}`,
      customerName: event.title || "Google Calendar",
      phone: "",
      service: "repair" as const,
      date: event.date,
      start: event.start || "08:30",
      durationMin: event.durationMin || 60,
      address: event.location || "",
      notes: event.description || "",
      googleEventId: event.id,
      source: "google" as const,
      createdAt: "",
      updatedAt: "",
    }));
}
