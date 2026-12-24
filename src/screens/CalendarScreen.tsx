import { useEffect, useMemo, useState } from "react";
import {
  DURATIONS,
  MONTHS,
  SERVICE_LABEL,
  WEEKDAYS,
  addDays,
  bookingIcs,
  busyOn,
  calendarOf,
  clearWaSent,
  confirmWhatsAppText,
  dayState,
  endClock,
  findOverlap,
  firstFree,
  freeBanner,
  googleAsBookings,
  googleTemplateUrl,
  markWaSent,
  pullGoogle,
  pushGoogle,
  reminderWhatsAppText,
  slotTaken,
  tiraneNow,
  waSentOf,
  waStamp,
  weekdayOf,
  whatsappLink,
  type WaSent,
} from "../lib/calendar";
import { deleteBooking, saveBooking } from "../lib/db";
import { formatDate } from "../lib/format";
import type { Booking, BookingService, JobRecord, Settings } from "../lib/types";
import { DateField, Field } from "../ui";

const SERVICES: BookingService[] = ["clean", "install", "repair", "quote"];

function blank(date: string, start: string, durationMin: number): Booking {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    customerName: "",
    phone: "",
    service: "clean",
    date,
    start,
    durationMin,
    address: "",
    notes: "",
    source: "app",
    createdAt: now,
    updatedAt: now,
  };
}

export function CalendarScreen({
  settings,
  jobs,
  bookings,
  onBookings,
  onOpenJob,
}: {
  settings: Settings;
  jobs: JobRecord[];
  bookings: Booking[];
  onBookings: (bookings: Booking[]) => void;
  onOpenJob: (id: string) => void;
}) {
  const cal = calendarOf(settings);
  const today = tiraneNow().date;
  const [selected, setSelected] = useState(today);
  const [monthOpen, setMonthOpen] = useState(false);
  const [google, setGoogle] = useState<Booking[]>([]);
  const [syncNote, setSyncNote] = useState(cal.googleUrl ? "Duke lexuar Google Calendar…" : "Google Calendar nuk është lidhur.");
  const [draft, setDraft] = useState<Booking | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const visible = useMemo(() => [...bookings, ...google], [bookings, google]);
  const free = firstFree(settings, visible, jobs);
  const state = dayState(selected, settings, visible, jobs);
  const busy = busyOn(selected, visible, jobs);

  async function refresh() {
    if (!cal.googleUrl || !cal.googleToken) {
      setSyncNote("Google Calendar nuk është lidhur.");
      return;
    }
    setSyncNote("Duke lexuar Google Calendar…");
    try {
      const events = await pullGoogle(settings);
      setGoogle(googleAsBookings(events, bookings));
      setSyncNote(`Google Calendar: ${events.length} ngjarje.`);
    } catch (error) {
      setSyncNote(error instanceof Error ? error.message : "Google Calendar nuk u lexua.");
    }
  }

  useEffect(() => { void refresh(); }, [settings.calendar?.googleUrl, settings.calendar?.googleToken]);

  async function persist(next: Booking) {
    const saved = { ...next, updatedAt: new Date().toISOString(), syncState: "pending" as const };
    await saveBooking(saved);
    const list = bookings.some((item) => item.id === saved.id) ? bookings.map((item) => item.id === saved.id ? saved : item) : [saved, ...bookings];
    onBookings(list);
    if (cal.googleUrl && cal.googleToken) {
      try {
        const googleEventId = await pushGoogle(settings, saved.googleEventId ? "update" : "create", saved);
        const synced = { ...saved, googleEventId, syncState: "synced" as const };
        await saveBooking(synced);
        onBookings(list.map((item) => item.id === synced.id ? synced : item));
        setSyncNote("U ruajt dhe u dërgua te Google Calendar.");
      } catch {
        setSyncNote("U ruajt në telefon. Google Calendar do të provohet përsëri me Rifresko.");
      }
    }
    setDraft(null);
    setEditingId(null);
  }

  async function remove(booking: Booking) {
    await deleteBooking(booking.id);
    clearWaSent(booking.id);
    onBookings(bookings.filter((item) => item.id !== booking.id));
    if (booking.googleEventId && cal.googleUrl && cal.googleToken) {
      try { await pushGoogle(settings, "delete", booking); } catch { setSyncNote("U fshi në telefon. Fshirja te Google Calendar dështoi."); }
    }
    setDraft(null);
  }

  function downloadIcs(booking: Booking) {
    const blob = new Blob([bookingIcs(booking)], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rezervim-${booking.date}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const week = Array.from({ length: 7 }, (_, index) => addDays(selected, index - weekdayOffset(selected)));
  const monthDays = monthGrid(selected);

  return (
    <div className="stack" data-testid="calendar-screen">
      <button
        type="button"
        className="free-banner"
        data-testid="first-free"
        onClick={() => {
          if (!free) return;
          setSelected(free.date);
          setDraft(blank(free.date, free.start, 150));
        }}
      >
        {freeBanner(free)}
      </button>

      <div className="sync-pill">
        <span data-testid="sync-status">{syncNote}</span>
        <button type="button" className="btn" data-testid="sync-refresh" onClick={() => void refresh()}>Rifresko</button>
      </div>

      <div className="size-chips">
        <button type="button" className={`chip${monthOpen ? "" : " on"}`} onClick={() => setMonthOpen(false)}>7 ditë</button>
        <button type="button" className={`chip${monthOpen ? " on" : ""}`} onClick={() => setMonthOpen(true)}>Muaji</button>
      </div>

      {monthOpen ? (
        <div className="month-grid" data-testid="month-grid">
          <strong className="month-title">{MONTHS[Number(selected.slice(5, 7)) - 1]} {selected.slice(0, 4)}</strong>
          {monthDays.map((date) => <DayChip key={date} date={date} selected={selected} settings={settings} bookings={visible} jobs={jobs} onPick={setSelected} />)}
        </div>
      ) : (
        <div className="week-strip" data-testid="week-strip">
          {week.map((date) => <DayChip key={date} date={date} selected={selected} settings={settings} bookings={visible} jobs={jobs} onPick={setSelected} />)}
        </div>
      )}

      <section className="card stack">
        <h2>{WEEKDAYS[weekdayOf(selected)]} · {formatDate(selected)}</h2>
        {state.off ? <p className="warn" data-testid="day-off">Pushim</p> : null}
        {!state.off && cal.slots.map((slot) => {
          const taken = slotTaken(slot.start, slot.end, busy);
          if (taken?.blocksDay) return null;
          if (taken) return <BookedCard key={slot.start} booking={taken} onEdit={() => { if (taken.source === "app" || !taken.source) { setEditingId(taken.id); setDraft(taken); } }} onOpenJob={onOpenJob} onDelete={() => void remove(taken)} onIcs={() => downloadIcs(taken)} />;
          return (
            <button key={slot.start} type="button" className="slot free" data-testid={`free-${slot.start}`} onClick={() => setDraft(blank(selected, slot.start, 150))}>
              <strong>{slot.start}–{slot.end}</strong>
              <span>I lirë · + Shto</span>
            </button>
          );
        })}
        {busy.filter((item, index) => busy.findIndex((other) => other.id === item.id) === index && (item.blocksDay || !cal.slots.some((slot) => slotTaken(slot.start, slot.end, [item])))).map((item) => (
          <BookedCard key={item.id} booking={item} onEdit={() => { if (!item.source || item.source === "app") { setEditingId(item.id); setDraft(item); } }} onOpenJob={onOpenJob} onDelete={() => void remove(item)} onIcs={() => downloadIcs(item)} />
        ))}
        <button type="button" className="btn gold" data-testid="new-booking" onClick={() => setDraft(blank(selected, cal.slots[0]?.start || "08:30", 120))}>+ Rezervim i ri</button>
      </section>

      {draft ? (
        <BookingForm
          draft={draft}
          busy={busyOn(draft.date, visible, jobs)}
          onChange={setDraft}
          onSave={() => void persist(draft)}
          onClose={() => { setDraft(null); setEditingId(null); }}
          onDelete={editingId ? () => void remove(draft) : undefined}
        />
      ) : null}
    </div>
  );
}

function weekdayOffset(iso: string): number {
  const day = weekdayOf(iso);
  return day === 0 ? 6 : day - 1;
}

function monthGrid(iso: string): string[] {
  const first = `${iso.slice(0, 8)}01`;
  const start = addDays(first, -weekdayOffset(first));
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function DayChip({
  date,
  selected,
  settings,
  bookings,
  jobs,
  onPick,
}: {
  date: string;
  selected: string;
  settings: Settings;
  bookings: Booking[];
  jobs: JobRecord[];
  onPick: (date: string) => void;
}) {
  const state = dayState(date, settings, bookings, jobs);
  const label = state.off ? "Pushim" : state.free === 0 ? "Plot" : `${state.free} të lira`;
  return (
    <button type="button" className={`day-chip${date === selected ? " on" : ""}${state.off ? " off" : ""}${!state.off && state.free === 0 ? " full" : ""}`} data-testid={`day-${date}`} onClick={() => onPick(date)}>
      <span>{WEEKDAYS[weekdayOf(date)].replace("E ", "")}</span>
      <strong>{date.slice(8)}</strong>
      <small>{label}</small>
    </button>
  );
}

function BookedCard({
  booking,
  onEdit,
  onOpenJob,
  onDelete,
  onIcs,
}: {
  booking: Booking;
  onEdit: () => void;
  onOpenJob: (id: string) => void;
  onDelete: () => void;
  onIcs: () => void;
}) {
  const range = booking.blocksDay ? "Gjithë dita" : `${booking.start}–${endClock(booking.start, booking.durationMin)}`;
  return (
    <article className="slot booked" data-testid={`booked-${booking.id}`}>
      <div className="spread">
        <strong>{booking.customerName}</strong>
        <span className="badge">{SERVICE_LABEL[booking.service]}</span>
      </div>
      <p>{range}{booking.address ? ` · ${booking.address}` : ""}</p>
      {booking.source === "job" ? <p className="hint">Nga Shërbime & Montime</p> : null}
      {booking.source === "google" ? <p className="hint">Nga Google Calendar</p> : null}
      <WhatsAppActions booking={booking} />
      <div className="slot-actions">
        {booking.phone ? <a className="btn" href={`tel:${booking.phone}`}>Telefono</a> : null}
        {booking.source === "job" && booking.jobId ? <button type="button" className="btn" onClick={() => onOpenJob(booking.jobId!)}>Hap punën</button> : null}
        {!booking.source || booking.source === "app" ? <button type="button" className="btn" onClick={onEdit}>Ndrysho</button> : null}
        {!booking.source || booking.source === "app" ? <button type="button" className="btn danger" data-testid={`delete-${booking.id}`} onClick={onDelete}>Fshi</button> : null}
        <a className="btn" href={googleTemplateUrl(booking)} target="_blank" rel="noreferrer">Hap në Google Calendar</a>
        <button type="button" className="btn" onClick={onIcs}>Shkarko .ics</button>
      </div>
    </article>
  );
}

function WhatsAppActions({ booking }: { booking: Booking }) {
  const [sent, setSent] = useState<WaSent>(() => waSentOf(booking.id));
  return (
    <div className="wa-block">
      <div className="wa-actions">
        <a
          className="btn gold"
          data-testid={`wa-confirm-${booking.id}`}
          href={whatsappLink(booking.phone, confirmWhatsAppText(booking))}
          target="_blank"
          rel="noreferrer"
          onClick={() => setSent(markWaSent(booking.id, "confirm"))}
        >
          Konfirmo (WhatsApp)
        </a>
        <a
          className="btn"
          data-testid={`wa-reminder-${booking.id}`}
          href={whatsappLink(booking.phone, reminderWhatsAppText(booking))}
          target="_blank"
          rel="noreferrer"
          onClick={() => setSent(markWaSent(booking.id, "reminder"))}
        >
          Kujtesë (WhatsApp)
        </a>
      </div>
      {sent.confirm || sent.reminder ? (
        <div className="wa-badges">
          {sent.confirm ? <span className="wa-badge" data-testid={`wa-confirm-badge-${booking.id}`}>Konfirmuar ✓ · {waStamp(sent.confirm)}</span> : null}
          {sent.reminder ? <span className="wa-badge" data-testid={`wa-reminder-badge-${booking.id}`}>Kujtesë dërguar · {waStamp(sent.reminder)}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function BookingForm({
  draft,
  busy,
  onChange,
  onSave,
  onClose,
  onDelete,
}: {
  draft: Booking;
  busy: Booking[];
  onChange: (booking: Booking) => void;
  onSave: () => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const clash = findOverlap(draft, busy);
  const canSave = draft.customerName.trim().length > 0 && !clash;
  return (
    <div className="scrim" role="presentation" onClick={onClose}>
      <div className="dialog stack" role="dialog" aria-label="Rezervim" onClick={(event) => event.stopPropagation()}>
        <h2>Rezervim</h2>
        <Field label="Emri i klientit">
          <input data-testid="booking-name" value={draft.customerName} onChange={(event) => onChange({ ...draft, customerName: event.target.value })} />
        </Field>
        <Field label="Telefoni">
          <input data-testid="booking-phone" type="tel" value={draft.phone} onChange={(event) => onChange({ ...draft, phone: event.target.value })} />
        </Field>
        <Field label="Shërbimi">
          <select data-testid="booking-service" value={draft.service} onChange={(event) => onChange({ ...draft, service: event.target.value as BookingService })}>
            {SERVICES.map((service) => <option key={service} value={service}>{SERVICE_LABEL[service]}</option>)}
          </select>
        </Field>
        <Field label="Data">
          <DateField testId="booking-date" value={draft.date} onChange={(date) => onChange({ ...draft, date })} />
        </Field>
        <Field label="Ora e fillimit">
          <input data-testid="booking-start" inputMode="numeric" placeholder="HH:MM" value={draft.start} onChange={(event) => onChange({ ...draft, start: event.target.value })} />
        </Field>
        <Field label="Kohëzgjatja">
          <select data-testid="booking-duration" value={String(draft.durationMin)} onChange={(event) => onChange({ ...draft, durationMin: Number(event.target.value) })}>
            {DURATIONS.map((item) => <option key={item.min} value={item.min}>{item.label}</option>)}
            <option value="150">2.5 orë</option>
          </select>
        </Field>
        <Field label="Adresa / Zona">
          <input data-testid="booking-address" value={draft.address} onChange={(event) => onChange({ ...draft, address: event.target.value })} />
        </Field>
        <Field label="Shënime">
          <textarea value={draft.notes} onChange={(event) => onChange({ ...draft, notes: event.target.value })} />
        </Field>
        {clash ? <p className="warn" data-testid="overlap-warning">Kjo orë përplaset me një rezervim tjetër: {clash.customerName}, {clash.blocksDay ? "gjithë dita" : `${clash.start}–${endClock(clash.start, clash.durationMin)}`}.</p> : null}
        {draft.customerName.trim() ? <WhatsAppActions booking={draft} /> : null}
        <button type="button" className="btn gold" data-testid="save-booking" disabled={!canSave} onClick={onSave}>Ruaj</button>
        {onDelete ? <button type="button" className="btn danger" data-testid="delete-booking" onClick={onDelete}>Fshi</button> : null}
        <button type="button" className="btn" onClick={onClose}>Mbyll</button>
      </div>
    </div>
  );
}
