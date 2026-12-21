import { describe, expect, it } from "vitest";
import { dayState, findOverlap, firstFree, freeBanner, googleTemplateUrl, weekdayOf } from "./calendar";
import { defaultSettings } from "./defaults";
import type { Booking } from "./types";

const booking = (patch: Partial<Booking>): Booking => ({
  id: "b1",
  customerName: "Ana",
  phone: "0690000000",
  service: "clean",
  date: "2026-12-22",
  start: "08:30",
  durationMin: 150,
  address: "Shkodër",
  notes: "",
  createdAt: "",
  updatedAt: "",
  ...patch,
});

describe("calendar", () => {
  it("treats Saturday as a day off and finds the next free slot", () => {
    expect(weekdayOf("2026-12-26")).toBe(6);
    const settings = defaultSettings();
    expect(dayState("2026-12-26", settings, [], []).off).toBe(true);
    const slot = firstFree(settings, [], [], new Date("2026-12-21T07:00:00Z"));
    expect(slot?.date).toBe("2026-12-21");
    expect(slot?.start).toBe("08:30");
    expect(freeBanner(slot)).toContain("21/12");
    expect(freeBanner(slot)).toContain("08:30");
  });

  it("warns when a new booking overlaps one already saved", () => {
    const hit = findOverlap(
      { id: "new", date: "2026-12-22", start: "10:00", durationMin: 60 },
      [booking({})],
    );
    expect(hit?.customerName).toBe("Ana");
    const clear = findOverlap(
      { id: "new", date: "2026-12-22", start: "11:30", durationMin: 60 },
      [booking({})],
    );
    expect(clear).toBeUndefined();
  });

  it("builds a Google Calendar link in Europe/Tirane", () => {
    const url = googleTemplateUrl(booking({}));
    expect(url).toContain("ctz=Europe%2FTirane");
    expect(url).toContain("20261222T083000");
  });
});
