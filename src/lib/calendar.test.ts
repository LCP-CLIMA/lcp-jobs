import { describe, expect, it } from "vitest";
import { confirmWhatsAppText, dayState, findOverlap, firstFree, freeBanner, googleTemplateUrl, reminderWhatsAppText, waDigits, weekdayOf, whatsappLink } from "./calendar";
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

  it("normalizes Albanian phones and writes the confirmation and reminder texts", () => {
    expect(waDigits("069 852 7648")).toBe("355698527648");
    expect(waDigits("+355 69 852 7648")).toBe("355698527648");
    expect(waDigits("00355698527648")).toBe("355698527648");
    expect(waDigits("698527648")).toBe("355698527648");
    const withAddress = booking({});
    expect(confirmWhatsAppText(withAddress)).toBe("Përshëndetje Ana, konfirmojmë rezervimin tuaj me L.C.P CLIMA për Pastrim AC më 22/12/2026 në orën 08:30, në adresën: Shkodër. Për çdo ndryshim na shkruani ose na telefononi në +355 69 852 7648. Faleminderit!");
    expect(reminderWhatsAppText(booking({ address: "" }))).toBe("Përshëndetje Ana, ju kujtojmë rezervimin tuaj me L.C.P CLIMA për Pastrim AC më 22/12/2026 në orën 08:30. Ju lutemi na konfirmoni nëse orari mbetet në fuqi. Faleminderit!");
    expect(confirmWhatsAppText(withAddress)).toContain("rezervimin");
    expect(reminderWhatsAppText(withAddress)).toContain("rezervimin");
    expect(confirmWhatsAppText(withAddress)).not.toContain("terminin");
    expect(reminderWhatsAppText(withAddress)).not.toContain("terminin");
    expect(whatsappLink("0690000000", "Përshëndetje")).toBe("https://wa.me/355690000000?text=P%C3%ABrsh%C3%ABndetje");
    expect(whatsappLink("", "Përshëndetje")).toBe("https://wa.me/?text=P%C3%ABrsh%C3%ABndetje");
  });
});
