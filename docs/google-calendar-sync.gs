/**
 * LCP Clima — Google Calendar sync for lcpclima@gmail.com
 *
 * 1. Open https://script.google.com while signed in as lcpclima@gmail.com
 * 2. Paste this file, then Project Settings → Script properties:
 *      TOKEN = a secret you also type in the app (Cilësimet → Kod sigurie)
 * 3. Deploy → New deployment → Web app
 *      Execute as: Me
 *      Who has access: Anyone
 * 4. Copy the Web app URL into Cilësimet → Adresa e Google Apps Script
 *
 * doGet lists events from 7 days ago through the next 60 days, in Europe/Tirane.
 * doPost creates, updates, or deletes one event and tags it with lcpBookingId.
 */

var CALENDAR_ID = "lcpclima@gmail.com";
var TZ = "Europe/Tirane";

function calendar_() {
  return CalendarApp.getCalendarById(CALENDAR_ID) || CalendarApp.getDefaultCalendar();
}

function tokenOk_(token) {
  var expected = PropertiesService.getScriptProperties().getProperty("TOKEN");
  return Boolean(expected) && token === expected;
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function stamp_(date) {
  return Utilities.formatDate(date, TZ, "yyyy-MM-dd");
}

function clock_(date) {
  return Utilities.formatDate(date, TZ, "HH:mm");
}

function eventJson_(event) {
  var start = event.getStartTime();
  var end = event.getEndTime();
  var minutes = Math.max(30, Math.round((end.getTime() - start.getTime()) / 60000));
  return {
    id: event.getId(),
    title: event.getTitle(),
    date: stamp_(start),
    start: event.isAllDayEvent() ? "08:30" : clock_(start),
    durationMin: event.isAllDayEvent() ? 510 : minutes,
    location: event.getLocation() || "",
    description: event.getDescription() || "",
    lcpBookingId: event.getTag("lcpBookingId") || "",
  };
}

function doGet(e) {
  try {
    if (!tokenOk_(e.parameter.token)) return json_({ ok: false, error: "Kod i gabuar." });
    var start = new Date();
    start.setDate(start.getDate() - 7);
    var end = new Date();
    end.setDate(end.getDate() + 60);
    var events = calendar_().getEvents(start, end).map(eventJson_);
    return json_({ ok: true, events: events });
  } catch (error) {
    return json_({ ok: false, error: String(error) });
  }
}

function parseLocal_(date, hhmm) {
  var parts = date.split("-");
  var time = hhmm.split(":");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), Number(time[0]), Number(time[1]), 0);
}

function findTagged_(bookingId, googleEventId) {
  var cal = calendar_();
  if (googleEventId) {
    try {
      var byId = cal.getEventById(googleEventId);
      if (byId) return byId;
    } catch (error) { /* deleted on the calendar */ }
  }
  var start = new Date();
  start.setDate(start.getDate() - 7);
  var end = new Date();
  end.setDate(end.getDate() + 60);
  var events = cal.getEvents(start, end);
  for (var i = 0; i < events.length; i++) {
    if (events[i].getTag("lcpBookingId") === bookingId) return events[i];
  }
  return null;
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    if (!tokenOk_(body.token)) return json_({ ok: false, error: "Kod i gabuar." });
    var booking = body.booking || {};
    if (body.action === "delete") {
      var existing = findTagged_(booking.id, booking.googleEventId);
      if (existing) existing.deleteEvent();
      return json_({ ok: true, googleEventId: booking.googleEventId || "" });
    }
    var start = parseLocal_(booking.date, booking.start);
    var end = new Date(start.getTime() + Number(booking.durationMin || 60) * 60000);
    var title = (booking.service || "Rezervim") + " · " + (booking.customerName || "");
    var current = findTagged_(booking.id, booking.googleEventId);
    if (current) {
      current.setTitle(title);
      current.setTime(start, end);
      current.setLocation(booking.address || "");
      current.setDescription([booking.phone || "", booking.notes || ""].join("\n"));
      current.setTag("lcpBookingId", booking.id);
      return json_({ ok: true, googleEventId: current.getId() });
    }
    var created = calendar_().createEvent(title, start, end, {
      location: booking.address || "",
      description: [booking.phone || "", booking.notes || ""].join("\n"),
    });
    created.setTag("lcpBookingId", booking.id);
    return json_({ ok: true, googleEventId: created.getId() });
  } catch (error) {
    return json_({ ok: false, error: String(error) });
  }
}
