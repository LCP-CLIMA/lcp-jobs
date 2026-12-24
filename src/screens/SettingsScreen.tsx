import { useEffect, useRef, useState } from "react";
import { BACKUP_BAD_FILE, backupAgeWarning, buildBackup, buildJsonBackup, lastBackupAt, markBackupExported, readBackup, shareOrDownload, applyLocalStorage } from "../lib/backup";
import { askPersist, getAllPhotos, getBookings, getOffers, mergeAll, replaceAll, saveSettings, storageEstimate } from "../lib/db";
import { formatDate } from "../lib/format";
import { APP_VERSION } from "../lib/version";
import { defaultSettings } from "../lib/defaults";
import { defaultWarrantyOptions, warrantyOptionsOf } from "../lib/offerCascade";
import { WEEKDAYS, calendarOf } from "../lib/calendar";
import type { BookItem, JobRecord, Settings, WarrantyOption } from "../lib/types";
import { Field, Section, Toggle } from "../ui";

function Num({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}

export function SettingsScreen({
  settings,
  jobs,
  onChange,
  onImported,
}: {
  settings: Settings;
  jobs: JobRecord[];
  onChange: (settings: Settings) => void;
  onImported: () => void;
}) {
  const [message, setMessage] = useState("");
  const [askReset, setAskReset] = useState(false);
  const [pending, setPending] = useState<Awaited<ReturnType<typeof readBackup>> | null>(null);
  const [askReplace, setAskReplace] = useState(false);
  const [backupTick, setBackupTick] = useState(0);
  const [storage, setStorage] = useState("");
  const queued = useRef<Settings | null>(null);
  const timer = useRef(0);
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    if (queued.current) void saveSettings(queued.current);
  }, []);

  function update(partial: Partial<Settings>) {
    const next = { ...settings, ...partial };
    onChange(next);
    queued.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      queued.current = null;
      void saveSettings(next);
    }, 400);
  }

  function saveNow(partial: Partial<Settings>) {
    const next = { ...settings, ...partial };
    window.clearTimeout(timer.current);
    queued.current = null;
    onChange(next);
    void saveSettings(next);
  }

  function editWarrantyOption(id: string, patch: Partial<WarrantyOption>) {
    const warrantyOptions = warrantyOptionsOf(settings).map((option) => option.id === id ? { ...option, ...patch } : option);
    const offerWarrantyText = id === "opt1" && patch.text != null ? patch.text : settings.offerWarrantyText;
    saveNow({ warrantyOptions, offerWarrantyText });
  }

  return (
    <div className="stack">
      <p className="version-label" data-testid="settings-version">Versioni {APP_VERSION}</p>
      <Section title="Lista e çmimeve" caption="Blerja dhe shitja për çdo artikull. Te puna, shtyp Shto dhe pastaj ndrysho shumën.">
        <div className="stack">
          {(settings.priceBook ?? []).map((item) => (
            <div key={item.id} className="line">
              <strong>{item.name}</strong>
              <div className="row">
                <Field label="Blerje">
                  <span className="hint">Blerja</span>
                  <input inputMode="decimal" value={item.buy} onChange={(event) => update({ priceBook: settings.priceBook.map((row) => row.id === item.id ? { ...row, buy: event.target.value } : row) })} />
                </Field>
                <Field label="Shitje">
                  <span className="hint">Shitja</span>
                  <input inputMode="decimal" value={item.sell} onChange={(event) => update({ priceBook: settings.priceBook.map((row) => row.id === item.id ? { ...row, sell: event.target.value } : row) })} />
                </Field>
              </div>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => update({ priceBook: [...(settings.priceBook ?? []), { id: crypto.randomUUID(), name: "Artikull i ri", group: "other", buy: "", sell: "" } satisfies BookItem] })}>Shto artikull</button>
        </div>
      </Section>
      <div className="callout">
        <strong>TVSH</strong>
        <p>L.C.P është me TVSH. Fitimi është çmimi me TVSH, minus TVSH-në që i mbetet shtetit, minus kostot. 125,000 − 103,000 = 22,000 para asaj TVSH-je; rreth 3,667 Lek shkojnë te shteti, ndaj fitimi është rreth 18,333.</p>
      </div>
      <div className="callout">
        <strong>Vetëm punët e reja</strong>
        Këto çmime kopjohen kur hap një punë. Punët e ruajtura nuk ndryshojnë.
      </div>
      <Section title="TVSH">
        <Toggle label="L.C.P CLIMA është subjekt i TVSH" checked={settings.vatReg} onChange={(vatReg) => update({ vatReg })} />
        <Field label="Tatimi mbi fitimin">
          <select value={settings.taxRate} onChange={(event) => update({ taxRate: event.target.value })}>
            <option value="0">0%</option>
            <option value="15">15%</option>
          </select>
        </Field>
        <Num label="Kursi EUR → Lek" value={settings.rate} onChange={(rate) => update({ rate })} />
        <Field label="Telefoni i kompanisë në ofertë">
          <input type="tel" value={settings.companyPhone} placeholder="+355 69 852 7648" onChange={(event) => update({ companyPhone: event.target.value })} />
        </Field>
        <h3>Paketat e garancisë</h3>
        <p className="hint">Shfaqen te oferta. Ndrysho çmimin për madhësinë që po ofron.</p>
        {(settings.warrantyPackages ?? []).map((item) => (
          <div key={item.id} className="line">
            <Field label="Emri">
              <input value={item.name} onChange={(event) => update({ warrantyPackages: settings.warrantyPackages.map((pack) => pack.id === item.id ? { ...pack, name: event.target.value } : pack) })} />
            </Field>
            <Field label="Çmimi, Lek">
              <input inputMode="decimal" value={item.price} onChange={(event) => update({ warrantyPackages: settings.warrantyPackages.map((pack) => pack.id === item.id ? { ...pack, price: event.target.value } : pack) })} />
            </Field>
            <Field label="Përshkrimi">
              <textarea value={item.detail} onChange={(event) => update({ warrantyPackages: settings.warrantyPackages.map((pack) => pack.id === item.id ? { ...pack, detail: event.target.value } : pack) })} />
            </Field>
            <button type="button" className="btn danger" onClick={() => update({ warrantyPackages: settings.warrantyPackages.filter((pack) => pack.id !== item.id) })}>Fshi</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => update({ warrantyPackages: [...(settings.warrantyPackages ?? []), { id: crypto.randomUUID(), name: "New package (paketë e re)", price: "0", detail: "" }] })}>
          Shto paketë
        </button>
      </Section>

      <Section title="Tarifat e servisit" caption="Vizita e parë është 3,000 Lek: 1 orë kontroll i përgjithshëm për të kuptuar problemin. Pastaj 2,000 Lek për çdo 30 min të filluara. Pas 15 km vajtje, 30 Lek për çdo kilometër vajtje-ardhje.">
        <div className="stack">
          <Num label="Vizita e parë, me TVSH (1 orë kontroll i përgjithshëm)" value={settings.callOut} onChange={(callOut) => update({ callOut })} />
          <Num label="Çdo 30 min të filluara, me TVSH" value={settings.halfHour} onChange={(halfHour) => update({ halfHour })} />
          <Num label="Zona falas, km vajtje" value={settings.freeKm} onChange={(freeKm) => update({ freeKm })} />
          <Num label="Lek për km shtesë vajtje-ardhje, me TVSH" value={settings.perExtraKm} onChange={(perExtraKm) => update({ perExtraKm })} />
          <h3>Opsionet e riparimit</h3>
          <p className="hint">Çmimet e paracaktuara për punët e reja të servisit. 0 do të thotë që duhet një vlerë. Nuk është vënë çmim tregu. Punët e ruajtura mbajnë çmimin e tyre.</p>
          {(settings.repairCatalog ?? []).map((item) => (
            <div key={item.id} className="line">
              <Field label={item.name}>
                <input
                  inputMode="decimal"
                  value={item.price}
                  onChange={(event) => update({
                    repairCatalog: settings.repairCatalog.map((option) => option.id === item.id ? { ...option, price: event.target.value } : option),
                  })}
                />
              </Field>
              {Number(item.price) <= 0 ? <p className="warn">Duhet një vlerë.</p> : null}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Oferta — çmime shtesë">
        <div className="stack">
          <Num label="Garanci shtesë, Lek për vit" value={settings.extraWarrantyYear} onChange={(extraWarrantyYear) => update({ extraWarrantyYear })} />
          <Num label="Abonim vjetor, Lek për vit me pagesë" value={settings.membershipYear} onChange={(membershipYear) => update({ membershipYear })} />
          <Num label="Vinç/Lift, Lek për orë" value={settings.liftHour} onChange={(liftHour) => update({ liftHour })} />
          <Num label="Mur guri ose beton, Lek për gropë" value={settings.hardWallHole} onChange={(hardWallHole) => update({ hardWallHole })} />
          <p className="warn">Vend i përkohshëm. 1,000 Lek për çdo kat mbi tokë, pa ashensor. Ndryshoje kur ta konfirmosh.</p>
          <Num label="Pa ashensor, Lek për kat mbi tokë" value={settings.floorSurcharge} onChange={(floorSurcharge) => update({ floorSurcharge })} />
        </div>
      </Section>

      <Section title="Hak pune dhe paketa">
        <div className="stack">
          <Num label="Hak pune 12k" value={settings.labor["12k"]} onChange={(value) => update({ labor: { ...settings.labor, "12k": value } })} />
          <Num label="Hak pune 18k" value={settings.labor["18k"]} onChange={(value) => update({ labor: { ...settings.labor, "18k": value } })} />
          <Num label="Hak pune 24k" value={settings.labor["24k"]} onChange={(value) => update({ labor: { ...settings.labor, "24k": value } })} />
          <Num label="Paketa 12k" value={settings.package["12k"]} onChange={(value) => update({ package: { ...settings.package, "12k": value } })} />
          <Num label="Paketa 18k" value={settings.package["18k"]} onChange={(value) => update({ package: { ...settings.package, "18k": value } })} />
          <Num label="Paketa 24k" value={settings.package["24k"]} onChange={(value) => update({ package: { ...settings.package, "24k": value } })} />
          <Num label="Test vakumi + N₂" value={settings.vacuum} onChange={(vacuum) => update({ vacuum })} />
          <Num label="Tub shtesë, Lek/m" value={settings.extraRate} onChange={(extraRate) => update({ extraRate })} />
          <p className="hint">Përdoret te Tub shtesë në ofertë. Çdo paketë ka 3 m të përfshira. {Number(settings.extraRate) <= 0 ? "Duhet një vlerë." : `Tani ${settings.extraRate} Lek/m.`}</p>
        </div>
      </Section>

      <Section title="Tuba, kabllo, zorrë">
        <div className="stack">
          <Num label='1/4" Lek/m' value={settings.pipe["1/4"]} onChange={(value) => update({ pipe: { ...settings.pipe, "1/4": value } })} />
          <Num label='3/8" Lek/m' value={settings.pipe["3/8"]} onChange={(value) => update({ pipe: { ...settings.pipe, "3/8": value } })} />
          <Num label='1/2" Lek/m' value={settings.pipe["1/2"]} onChange={(value) => update({ pipe: { ...settings.pipe, "1/2": value } })} />
          <Num label='5/8" Lek/m' value={settings.pipe["5/8"]} onChange={(value) => update({ pipe: { ...settings.pipe, "5/8": value } })} />
          <Num label='3/4" Lek/m' value={settings.pipe["3/4"]} onChange={(value) => update({ pipe: { ...settings.pipe, "3/4": value } })} />
          <p className="hint">3/4" mbetet bosh derisa ta vendosësh. Nëse një kokë e përdor, oferta e tregon.</p>
          <Num label="Mbajtëse muri, Lek" value={settings.mountWall} onChange={(mountWall) => update({ mountWall })} />
          <Num label="Basament toke, Lek" value={settings.mountGround} onChange={(mountGround) => update({ mountGround })} />
          <Num label="Kabllo 3x2.5, Lek/m" value={settings.cable3} onChange={(cable3) => update({ cable3 })} />
          <Num label="Kabllo 5x1.5, Lek/m" value={settings.cable5} onChange={(cable5) => update({ cable5 })} />
          <Num label="Zorrë drenazhi, Lek/m" value={settings.drain} onChange={(drain) => update({ drain })} />
        </div>
      </Section>

      <Section title="Kanalina" caption="Metra × ky çmim. Parazgjedhja 700 Lek/m, pra 3 m janë 2,100 Lek.">
        <div className="stack">
          <Num label="Kanalina, Lek për metër" value={settings.trunkPerM} onChange={(trunkPerM) => update({ trunkPerM })} />
          <Num label="Dalje muri" value={settings.wall} onChange={(wall) => update({ wall })} />
          <Num label="Dalje këndi" value={settings.corner} onChange={(corner) => update({ corner })} />
          <Num label="Bashkues" value={settings.coupling} onChange={(coupling) => update({ coupling })} />
          <Num label="Kapak fundor" value={settings.endCap} onChange={(endCap) => update({ endCap })} />
          <Num label="Bërryl" value={settings.elbow} onChange={(elbow) => update({ elbow })} />
        </div>
      </Section>

      <Section title="Konsumabël dhe gaz">
        <div className="stack">
          <Num label="Shkumë, Lek" value={settings.foam} onChange={(foam) => update({ foam })} />
          <Num label="Silikon, Lek" value={settings.silicone} onChange={(silicone) => update({ silicone })} />
          <Num label="Çmimi i bombolës, Lek" value={settings.bottlePrice} onChange={(bottlePrice) => update({ bottlePrice })} />
          <Num label="Bombola, kg" value={settings.bottleKg} onChange={(bottleKg) => update({ bottleKg })} />
          <Num label="Shtesë gazi, g/m" value={settings.refGpm} onChange={(refGpm) => update({ refGpm })} />
        </div>
      </Section>

      <Section title="Furgoni" caption="Konsumi i parazgjedhur 5.4 Lek/km është vlerësim. Zëvendësoje me faturat e tua. Konsumimi nuk ka TVSH të zbritshme.">
        <div className="stack">
          <Num label="Naftë, Lek/L" value={settings.fuel} onChange={(fuel) => update({ fuel })} />
          <Num label="Konsumi, L/100 km" value={settings.cons} onChange={(cons) => update({ cons })} />
          <Num label="Konsumimi, Lek/km" value={settings.wear} onChange={(wear) => update({ wear })} />
          <Num label="Amortizimi, Lek/km" value={settings.depr} onChange={(depr) => update({ depr })} />
          <Num label="Sigurimi + taksa vjetore, Lek" value={settings.insYear} onChange={(insYear) => update({ insYear })} />
          <Num label="Km në vit" value={settings.kmYear} onChange={(kmYear) => update({ kmYear })} />
        </div>
      </Section>

      <Section title="Teksti i ofertës për klientin" caption="Këto rreshta dalin te oferta, te imazhi dhe te fleta e punës.">
        <div className="stack" data-testid="offer-text-settings">
          <Field label="Montimi">
            <textarea data-testid="offer-install-text" value={settings.offerInstallText ?? ""} onChange={(event) => update({ offerInstallText: event.target.value })} />
          </Field>
          <Field label="Garancia 10-vjeçare">
            <textarea data-testid="offer-warranty-text" value={settings.offerWarrantyText ?? ""} onChange={(event) => {
              const offerWarrantyText = event.target.value;
              const warrantyOptions = warrantyOptionsOf(settings).map((option) => option.id === "opt1" ? { ...option, text: offerWarrantyText } : option);
              update({ offerWarrantyText, warrantyOptions });
            }} />
          </Field>
          <Field label="Kushti i garancisë së zgjatur">
            <textarea data-testid="offer-condition-text" value={settings.offerWarrantyCondition ?? ""} onChange={(event) => update({ offerWarrantyCondition: event.target.value })} />
          </Field>
          <Field label="Vlefshmëria e ofertës, ditë">
            <input data-testid="offer-valid-days" inputMode="numeric" value={String(settings.offerValidDays ?? 3)} onChange={(event) => {
              const days = Math.floor(Number(event.target.value.replace(/\D/g, "")));
              update({ offerValidDays: days >= 1 ? days : 1 });
            }} />
          </Field>
          <Field label="Përmbledhja e garancisë për ofertën">
            <textarea data-testid="offer-warranty-summary" value={settings.offerWarrantySummary ?? ""} onChange={(event) => update({ offerWarrantySummary: event.target.value })} />
          </Field>
          <div className="stack" data-testid="warranty-options-settings">
            <h3>Opsionet e garancisë</h3>
            {warrantyOptionsOf(settings).map((option, index) => (
              <div key={option.id} className="stack">
                <Field label={`Opsioni ${index + 1} · titulli`}>
                  <input data-testid={`warranty-option-label-${option.id}`} value={option.label} onChange={(event) => editWarrantyOption(option.id, { label: event.target.value })} />
                </Field>
                <Field label={`Opsioni ${index + 1} · teksti`}>
                  <textarea data-testid={`warranty-option-text-${option.id}`} value={option.text} onChange={(event) => editWarrantyOption(option.id, { text: event.target.value })} />
                </Field>
              </div>
            ))}
          </div>
          <Field label="Abonimi vjetor falas">
            <textarea data-testid="offer-membership-text" value={settings.offerMembershipText ?? ""} onChange={(event) => update({ offerMembershipText: event.target.value })} />
          </Field>
          <Field label="Tekst shtesë">
            <textarea data-testid="offer-extra-text" value={settings.offerExtraText ?? ""} onChange={(event) => update({ offerExtraText: event.target.value })} />
          </Field>
          <button type="button" className="btn" data-testid="reset-offer-text" onClick={() => setAskReset(true)}>Kthe tekstin fillestar</button>
          {askReset ? (
            <div className="callout">
              <p>Të kthehet teksti fillestar i ofertës?</p>
              <button type="button" className="btn" data-testid="confirm-reset-text" onClick={() => {
                const fresh = defaultSettings();
                const next = {
                  ...settings,
                  offerInstallText: fresh.offerInstallText,
                  offerWarrantyText: fresh.offerWarrantyText,
                  offerWarrantyCondition: fresh.offerWarrantyCondition,
                  offerMembershipText: fresh.offerMembershipText,
                  offerExtraText: "",
                  warrantyOptions: defaultWarrantyOptions(),
                  offerValidDays: fresh.offerValidDays,
                  offerWarrantySummary: fresh.offerWarrantySummary,
                };
                window.clearTimeout(timer.current);
                queued.current = null;
                onChange(next);
                void saveSettings(next);
                setAskReset(false);
              }}>Po</button>
            </div>
          ) : null}
        </div>
      </Section>

      <Section title="Kalendar" caption="E Shtuna është pushim. Ndrysho ditët dhe oraret kur të duash.">
        <div className="stack">
          {WEEKDAYS.map((day, index) => (
            <label key={day} className="check-row">
              <input
                type="checkbox"
                checked={calendarOf(settings).workDays[index]}
                onChange={(event) => {
                  const workDays = calendarOf(settings).workDays.slice();
                  workDays[index] = event.target.checked;
                  update({ calendar: { ...calendarOf(settings), workDays } });
                }}
              />
              <span>{day}{calendarOf(settings).workDays[index] ? "" : " · Pushim"}</span>
            </label>
          ))}
          {calendarOf(settings).slots.map((slot, index) => (
            <div key={index} className="row">
              <Field label="Fillimi">
                <input type="time" value={slot.start} onChange={(event) => {
                  const slots = calendarOf(settings).slots.map((item, itemIndex) => itemIndex === index ? { ...item, start: event.target.value } : item);
                  update({ calendar: { ...calendarOf(settings), slots } });
                }} />
              </Field>
              <Field label="Fundi">
                <input type="time" value={slot.end} onChange={(event) => {
                  const slots = calendarOf(settings).slots.map((item, itemIndex) => itemIndex === index ? { ...item, end: event.target.value } : item);
                  update({ calendar: { ...calendarOf(settings), slots } });
                }} />
              </Field>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Sinkronizimi me Google Calendar" caption="Për sinkronizim manual përdor Hap në Google Calendar ose Shkarko .ics te çdo rezervim. Adresa e skriptit mbetet bosh nëse nuk e vendos vetë.">
        <div className="stack">
          <Field label="Adresa e Google Apps Script">
            <input data-testid="google-url" value={calendarOf(settings).googleUrl} onChange={(event) => update({ calendar: { ...calendarOf(settings), googleUrl: event.target.value } })} />
          </Field>
          <Field label="Kod sigurie (Token)">
            <input data-testid="google-token" type="password" value={calendarOf(settings).googleToken} onChange={(event) => update({ calendar: { ...calendarOf(settings), googleToken: event.target.value } })} />
          </Field>
        </div>
      </Section>

      <Section title="Kopje rezervë e të dhënave" caption="Gjithçka ruhet në këtë telefon. Eksporto një kopje dhe mbaje te Dosjet, iCloud, email-i ose një telefon tjetër.">
        <div className="actions" data-testid="backup-section">
          <p data-testid="last-backup">{lastBackupAt() ? `Kopja e fundit rezervë: ${formatDate(lastBackupAt())}` : "Asnjë kopje rezervë ende"}</p>
          {backupAgeWarning() ? <p className="hint" data-testid="backup-warning">{backupAgeWarning()}</p> : null}
          <button
            type="button"
            className="btn primary"
            data-testid="export-json"
            onClick={() => {
              void (async () => {
                setMessage("Po përgatitet kopja…");
                const blob = await buildJsonBackup({ jobs, settings, photos: [], offers: await getOffers(), bookings: await getBookings() });
                const name = `lcp-jobs-${new Date().toISOString().slice(0, 10)}.json`;
                await shareOrDownload(blob, name);
                markBackupExported();
                setBackupTick((value) => value + 1);
                setMessage("Kopja u nda ose u ruajt.");
              })().catch(() => setMessage("Kopja nuk u ruajt."));
            }}
          >
            Eksporto të dhënat (pa foto/video)
          </button>
          <button
            type="button"
            className="btn"
            data-testid="export-full"
            onClick={() => {
              void (async () => {
                setMessage("Po përgatitet kopja e plotë…");
                const photos = await getAllPhotos();
                const blob = await buildBackup({ jobs, settings, photos, offers: await getOffers(), bookings: await getBookings() });
                if (blob.size > 40_000_000) setMessage("Kopja është e madhe. Mbaje telefonin hapur derisa të ruhet.");
                const name = `lcp-jobs-${new Date().toISOString().slice(0, 10)}.zip`;
                await shareOrDownload(blob, name);
                markBackupExported();
                setBackupTick((value) => value + 1);
                setMessage(blob.size > 40_000_000 ? "Kopja e plotë u ruajt. Skedari është i madh." : "Kopja e plotë u nda ose u ruajt.");
              })().catch(() => setMessage("Kopja nuk u ruajt."));
            }}
          >
            Eksporto kopje të plotë (me foto/video)
          </button>
          <label className="btn">
            Rikthe nga kopja rezervë
            <input
              type="file"
              accept=".json,.zip,application/json,application/zip"
              hidden
              data-testid="restore-backup"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void readBackup(file).then((bundle) => { setPending(bundle); setAskReplace(false); }).catch(() => setMessage(BACKUP_BAD_FILE));
              }}
            />
          </label>
          <button
            type="button"
            className="btn"
            onClick={() => {
              void (async () => {
                const answer = await askPersist();
                const estimate = await storageEstimate();
                const used = estimate.usage ? `${Math.round(estimate.usage / 1024)} KB` : "përdorimi i panjohur";
                setStorage(`${used}. Ruajtja e qëndrueshme: ${answer ? "e lejuar" : "e palejuar"}.`);
              })();
            }}
          >
            Kërko që iPhone ta mbajë këtë ruajtje
          </button>
          {storage ? <p className="hint">{storage}</p> : null}
          {message ? <p className="hint">{message}</p> : null}
        </div>
      </Section>

      {pending ? (
        <div className="card" data-testid="restore-preview">
          <h2>Kopja rezervë</h2>
          <p>Data e eksportit: {pending.exportedAt ? formatDate(pending.exportedAt) : "e panjohur"}</p>
          <p>Punë: {pending.jobs.length}</p>
          <p>Foto / video: {pending.photos.length}</p>
          <div className="actions">
            <button
              type="button"
              className="btn"
              data-testid="restore-merge"
              onClick={() => {
                void mergeAll(pending).then(() => {
                  applyLocalStorage(pending.localStorage, "merge");
                  setPending(null);
                  onImported();
                });
              }}
            >
              Bashko (ruaj punët ekzistuese)
            </button>
            <button type="button" className="btn danger" data-testid="restore-replace" onClick={() => setAskReplace(true)}>Zëvendëso të gjitha</button>
            {askReplace ? (
              <div className="callout">
                <p>Kjo fshin punët, ofertat, kalendarin dhe fotot në këtë telefon dhe i zëvendëson me kopjen. Të vazhdohet?</p>
                <button
                  type="button"
                  className="btn danger"
                  data-testid="confirm-replace"
                  onClick={() => {
                    void replaceAll(pending).then(() => {
                      applyLocalStorage(pending.localStorage, "replace");
                      setPending(null);
                      setAskReplace(false);
                      onImported();
                    });
                  }}
                >
                  Po, zëvendëso të gjitha
                </button>
              </div>
            ) : null}
            <button type="button" className="btn" onClick={() => { setPending(null); setAskReplace(false); }}>Anulo</button>
          </div>
        </div>
      ) : null}
      <span hidden>{backupTick}</span>
    </div>
  );
}
