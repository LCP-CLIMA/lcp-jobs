import { useEffect, useMemo, useState } from "react";
import { formatDate } from "../lib/format";
import {
  offerSellTotal,
  LIQUID_PIPES,
  OUTDOOR_SIZES,
  SINGLE_SIZES,
  SUCTION_PIPES,
  applyHeadSize,
  applyDesiredSell,
  parseDesiredSell,
  applyJobMargin,
  changeFollowMeter,
  changePipe,
  changePipeMeters,
  syncOfferMoney,
  cascadeFromLegacy,
  customerOfferText,
  emptyCascade,
  makeBlock,
  mountPrice,
  offerDescription,
  outdoorBuyPrice,
  outdoorSellPrice,
  powerLabel,
  quoteCascade,
  warrantyOptionsOf,
  withHeadCount,
  withMount,
  withQty,
  withSingleSize,
} from "../lib/offerCascade";
function all(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ALL`;
}
function unitCostTitle(title: string): string {
  if (title.startsWith("Koka ")) return title.replace("Koka ", "Kosto e kokës ");
  if (title.startsWith("Njësia e jashtme")) return title.replace("Njësia e jashtme", "Kosto e njësisë së jashtme");
  return title.replace("Njësia ", "Kosto e njësisë ");
}
import type {
  Offer,
  OfferBlock,
  OfferCascade,
  OfferExtra,
  OfferHead,
  OfferMount,
  OfferOutdoorPower,
  Pipe,
  Settings,
} from "../lib/types";
import { offerCard, shareOfferImage } from "../lib/offerImage";
import { DateField, Field, Toggle } from "../ui";
import logo from "../assets/logo.jpg";

export function OfferHome({
  offers,
  quoteJobs,
  onOpen,
  onOpenJob,
  onNew,
}: {
  offers: Offer[];
  quoteJobs: { id: string; customerName: string; date: string; size?: string }[];
  onOpen: (id: string) => void;
  onOpenJob: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="stack" data-testid="offer-home">
      <button type="button" className="btn gold" data-testid="new-offer" onClick={onNew}>Ofertë e re</button>
      <p className="hint">Zgjidh Single Split ose Multi-Split, pastaj plotëso njësitë. Totali del në fund.</p>
      {offers.length === 0 && quoteJobs.length === 0 ? <p>Ende pa oferta.</p> : null}
      {offers.map((offer) => (
        <button key={offer.id} type="button" className="job" onClick={() => onOpen(offer.id)}>
          <strong>{offer.customerName || "Pa emër"}</strong>
          <span className="meta">{formatDate(offer.date)} · {offer.cascade ? `${offerDescription(offer)} · ${all(offerSellTotal(offer))}` : (offer.size || "pa madhësi")}</span>
        </button>
      ))}
      {quoteJobs.length > 0 ? <h2>Oferta në punë</h2> : null}
      {quoteJobs.map((job) => (
        <button key={job.id} type="button" className="job" onClick={() => onOpenJob(job.id)}>
          <strong>{job.customerName || "Pa emër"}</strong>
          <span className="meta">{formatDate(job.date) || "Pa datë"}{job.size ? ` · ${job.size}` : ""}</span>
        </button>
      ))}
    </div>
  );
}

export function OfferHost({
  initial,
  settings,
  onSaved,
  onDelete,
  onDirty,
  onAccept,
  onOpenJob,
}: {
  initial: Offer;
  settings: Settings;
  onSaved: (offer: Offer) => void;
  onDelete: () => void;
  onDirty?: (dirty: boolean) => void;
  onAccept?: (offer: Offer) => void;
  onOpenJob?: (id: string) => void;
}) {
  const [offer, setOffer] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const dirty = JSON.stringify(offer) !== JSON.stringify(baseline);
  useEffect(() => {
    onDirty?.(dirty);
    try {
      if (dirty) localStorage.setItem("lcp-offer-draft", JSON.stringify(offer));
      else if (localStorage.getItem("lcp-offer-draft")) {
        const draft = JSON.parse(localStorage.getItem("lcp-offer-draft") || "null") as Offer | null;
        if (draft?.id === offer.id) localStorage.removeItem("lcp-offer-draft");
      }
    } catch { /* private mode */ }
  }, [dirty, offer, onDirty]);
  useEffect(() => {
    const keep = () => {
      if (!dirty) return;
      try { localStorage.setItem("lcp-offer-draft", JSON.stringify(offer)); } catch { /* private mode */ }
    };
    window.addEventListener("pagehide", keep);
    window.addEventListener("beforeunload", keep);
    return () => {
      window.removeEventListener("pagehide", keep);
      window.removeEventListener("beforeunload", keep);
    };
  }, [dirty, offer]);
  const save = () => {
    const next = { ...offer, offerDate: offer.offerDate || offer.date, updatedAt: new Date().toISOString() };
    onSaved(next);
    setOffer(next);
    setBaseline(next);
    try { localStorage.removeItem("lcp-offer-draft"); } catch { /* private mode */ }
    onDirty?.(false);
  };
  const ready = offer.cascade ? offer : { ...offer, cascade: cascadeFromLegacy(offer, settings) };
  return <CascadeEditor offer={ready} settings={settings} onChange={setOffer} onSave={save} onDelete={onDelete} onAccept={() => onAccept?.(offer)} onOpenJob={onOpenJob} dirty={dirty} />;
}

function CascadeEditor({
  offer,
  settings,
  onChange,
  onSave,
  onDelete,
  onAccept,
  onOpenJob,
  dirty,
}: {
  offer: Offer;
  settings: Settings;
  onChange: (offer: Offer) => void;
  onSave: () => void;
  onDelete: () => void;
  onAccept?: () => void;
  onOpenJob?: (id: string) => void;
  dirty?: boolean;
}) {
  const [shareNote, setShareNote] = useState("");
  const [askAccept, setAskAccept] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [savedNote, setSavedNote] = useState("");
  const [desiredDraft, setDesiredDraft] = useState<string | null>(null);
  const cascade = offer.cascade ?? emptyCascade(settings);
  const quote = useMemo(() => quoteCascade(cascade, settings), [cascade, settings]);
  const setCascade = (next: OfferCascade) => onChange({ ...offer, cascade: syncOfferMoney(next, settings) });
  const setBlock = (id: string, next: OfferBlock, lock?: "sell") => setCascade({ ...cascade, priceLock: lock || cascade.priceLock, blocks: cascade.blocks.map((block) => block.id === id ? next : block) });
  const text = customerOfferText(offer, settings);
  const card = offerCard(offer, quote, formatDate(offer.date), settings);

  return (
    <div className="offer-screen" data-testid="offer-cascade">
    <div className="stack offer-cascade screen-form">
      <section className="card stack">
        <Field label="Emri">
          <input data-testid="offer-customer" value={offer.customerName} onChange={(event) => onChange({ ...offer, customerName: event.target.value })} />
        </Field>
        <Field label="Telefoni">
          <input type="tel" value={offer.phone} onChange={(event) => onChange({ ...offer, phone: event.target.value })} />
        </Field>
        <Field label="Email">
          <input type="email" data-testid="offer-email" value={offer.email || ""} onChange={(event) => onChange({ ...offer, email: event.target.value })} />
        </Field>
        <Field label="Adresa">
          <textarea value={offer.address} onChange={(event) => onChange({ ...offer, address: event.target.value })} />
        </Field>
        <Field label="Data">
          <DateField testId="offer-date" value={offer.date} onChange={(date) => onChange({ ...offer, date })} />
        </Field>
        <Field label="Opsioni i garancisë">
          <select data-testid="offer-warranty-option" value={offer.warrantyOptionId || "opt1"} onChange={(event) => onChange({ ...offer, warrantyOptionId: event.target.value })}>
            {warrantyOptionsOf(settings).map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </Field>
      </section>

      {cascade.blocks.length === 0 ? (
        <section className="card stack">
          <h2>Lloji i sistemit</h2>
          <div className="offer-pills">
            <button type="button" className="chip" data-testid="kind-single" onClick={() => setCascade({ ...cascade, blocks: [makeBlock("single", settings, offer.btuSize || "12k")] })}>Single Split</button>
            <button type="button" className="chip" data-testid="kind-multi" onClick={() => setCascade({ ...cascade, blocks: [makeBlock("multi", settings)] })}>Multi-Split</button>
          </div>
        </section>
      ) : null}

      {cascade.blocks.map((block, index) => (
        <BlockCard
          key={block.id}
          index={index}
          block={block}
          settings={settings}
          btuSize={offer.btuSize || ""}
          onChange={(next, lock) => setBlock(block.id, next, lock)}
          onRemove={cascade.blocks.length > 1 ? () => setCascade({ ...cascade, blocks: cascade.blocks.filter((item) => item.id !== block.id) }) : undefined}
        />
      ))}

      {cascade.blocks.length > 0 ? (
        <button
          type="button"
          className="btn"
          data-testid="add-equipment"
          onClick={() => setCascade({ ...cascade, blocks: [...cascade.blocks, makeBlock("single", settings, "12k")] })}
        >
          + Shto pajisje tjetër
        </button>
      ) : null}

      <section className="card stack">
        <h2>Detaje</h2>
        <h3>Materiale montimi</h3>
        <div className="row">
          <Field label="Sasia">
            <input data-testid="kit-qty" inputMode="numeric" value={cascade.kitQty || "1"} onChange={(event) => setCascade({ ...cascade, kitQty: event.target.value })} />
          </Field>
          <Field label="Çmimi / paketë (ALL)">
            <input data-testid="kit-price" inputMode="decimal" value={cascade.kitPrice || ""} onChange={(event) => setCascade({ ...cascade, kitPrice: event.target.value })} />
          </Field>
        </div>
        <p className="hint">Kostoja: {all(quote.kit)}</p>
        <Field label="Karburant (km)">
          <input data-testid="offer-km" inputMode="decimal" value={cascade.km} onChange={(event) => setCascade({ ...cascade, km: event.target.value })} />
        </Field>
        <Field label="Çmimi, ALL/km">
          <input data-testid="offer-km-rate" inputMode="decimal" value={cascade.kmRate} onChange={(event) => setCascade({ ...cascade, kmRate: event.target.value })} />
        </Field>
        <p className="hint">Kostoja e karburantit: {all(quote.fuel)}</p>
      </section>

      <section className="card stack" data-testid="price-summary">
        <h2>Përmbledhja e çmimeve</h2>
        <div className="stack" data-testid="price-summary-body">
          {quote.units.map((unit) => {
            const buyNet = Math.round(unit.buy * 100 / 121);
            const materials = Math.round(unit.materials);
            return (
              <div key={unit.key} className="unit-cost" data-testid="unit-cost">
                <div className="kv unit-cost-head"><span>{unitCostTitle(unit.title)}</span><b>{all(buyNet + materials)}</b></div>
                <div className="kv unit-cost-line"><span>Blerja pa TVSH</span><b>{all(buyNet)}</b></div>
                <div className="kv unit-cost-line"><span>Materiale</span><b>{all(materials)}</b></div>
              </div>
            );
          })}
          {quote.fuel > 0 ? <p data-testid="fuel-line">Karburant: {all(quote.fuel)}</p> : null}
          <div className="kv"><span>Blerje pajisjesh pa TVSH</span><b data-testid="buy-total">{all(quote.equipmentBuyNet)}</b></div>
          <div className="kv"><span>Materiale</span><b data-testid="materials-total">{all(quote.materialsTotal)}</b></div>
          <div className="kv"><span>Punë dore / Montim</span><b data-testid="labor-total">{all(quote.laborTotal)}</b></div>
          <div className="kv"><span>Kostoja totale</span><b data-testid="cost-total">{all(quote.expenses)}</b></div>
          <Field label="Çmimi i dëshiruar i shitjes (me TVSH)">
            <input
              data-testid="desired-sell"
              inputMode="numeric"
              value={desiredDraft ?? String(quote.sellTotal)}
              onChange={(event) => {
                const typed = event.target.value;
                setDesiredDraft(typed);
                const total = parseDesiredSell(typed);
                if (total == null) return;
                onChange({ ...offer, cascade: applyDesiredSell(cascade, settings, total) });
              }}
              onBlur={() => setDesiredDraft(null)}
            />
          </Field>
          <div className="offer-pills">
            <button type="button" className={`chip${(cascade.marginMode || "percent") === "amount" ? " on" : ""}`} data-testid="job-margin-amount" onClick={() => onChange({ ...offer, cascade: { ...cascade, marginMode: "amount", marginValue: String(Math.round(quote.profit)), priceLock: cascade.priceLock || "sell" } })}>Marzh, ALL</button>
            <button type="button" className={`chip${(cascade.marginMode || "percent") === "percent" ? " on" : ""}`} data-testid="job-margin-percent" onClick={() => onChange({ ...offer, cascade: { ...cascade, marginMode: "percent", marginValue: quote.expenses > 0 ? String(Math.round(quote.profitPercent * 10) / 10) : "", priceLock: cascade.priceLock || "sell" } })}>Marzh %</button>
          </div>
          <Field label={(cascade.marginMode || "percent") === "percent" ? "Marzh %" : "Marzh, ALL"}>
            <input data-testid="job-margin" inputMode="decimal" value={cascade.marginValue ?? (quote.expenses > 0 ? String(Math.round(quote.profitPercent * 10) / 10) : "")} onChange={(event) => onChange({ ...offer, cascade: applyJobMargin(cascade, settings, cascade.marginMode || "percent", event.target.value) })} />
          </Field>
          <div className="kv"><span>TVSH nga Blerja</span><b data-testid="vat-buy">{all(quote.vatBuy)}</b></div>
          <div className="kv"><span>TVSH nga Shitja</span><b data-testid="customer-vat-summary">{all(quote.vatSell)}</b></div>
          <label className="check-row">
            <input data-testid="show-vat" type="checkbox" checked={offer.showVat === true} onChange={(event) => onChange({ ...offer, showVat: event.target.checked })} />
            <span>Shfaq TVSH klientit</span>
          </label>
          <div className="kv"><span>TVSH për t'u paguar</span><b data-testid="vat-gap">{quote.vatDue < 0 ? `TVSH kredit ${all(-quote.vatDue)}` : all(quote.vatDue)}</b></div>
          <div className="kv"><span>Fitimi neto</span><b data-testid="net-profit">{all(quote.profit)} · {quote.profitPercent.toFixed(1)}%</b></div>
          <div className="kv total-line"><span>Totali i ofertës</span><b data-testid="offer-grand-total">{all(quote.sellTotal)}</b></div>
          <label className="check-row">
            <input data-testid="show-model" type="checkbox" checked={offer.showModel === true} onChange={(event) => onChange({ ...offer, showModel: event.target.checked })} />
            <span>Shfaq modelin / nr. serial klientit</span>
          </label>
        </div>
      </section>

      <div className="actions" data-testid="offer-actions">
        <button type="button" className="btn gold" data-testid="save-offer" onClick={() => { onSave(); setSavedNote("Oferta u ruajt"); }}>Save</button>
        {savedNote ? <p className="hint" data-testid="save-note">{savedNote}</p> : null}
        <button
          type="button"
          className="btn"
          data-testid="share-offer"
          onClick={() => {
            onSave();
            void shareOfferImage(card).then((result) => setShareNote(result === "shared" ? "Oferta u nda." : "Imazhi u shkarkua."), () => setShareNote("Ndarja u anulua."));
          }}
        >
          Share
        </button>
        {shareNote ? <p className="hint">{shareNote}</p> : null}
        {offer.acceptedJobId ? (
          <button type="button" className="btn" data-testid="open-accepted-job" onClick={() => onOpenJob?.(offer.acceptedJobId!)}>E pranuar · Hap punën</button>
        ) : (
          <button type="button" className="btn gold" data-testid="accept-offer" onClick={() => setAskAccept(true)}>Pranoje</button>
        )}
        {askAccept ? (
          <div className="callout">
            <p>Të pranohet kjo ofertë dhe të hapet montimi?</p>
            <button type="button" className="btn gold" data-testid="confirm-accept" onClick={() => { if (dirty) onSave(); onAccept?.(); setAskAccept(false); }}>Po</button>
          </div>
        ) : null}
        <button type="button" className="btn danger" onClick={() => setAskDelete(true)}>Fshi ofertën</button>
        {askDelete ? (
          <div className="callout">
            <p>Të fshihet kjo ofertë?</p>
            <button type="button" className="btn danger" onClick={onDelete}>Po</button>
          </div>
        ) : null}
      </div>
      <div className="offer-total-bar no-print">
        <span>Totali i ofertës</span>
        <b>{all(quote.sellTotal)}</b>
      </div>
    </div>
    <CustomerSheet card={card} />
    <p className="no-print" hidden>{text}</p>
    </div>
  );
}

function CustomerSheet({ card }: { card: ReturnType<typeof offerCard> }) {
  return (
    <article className="print-sheet customer-print" data-testid="customer-offer">
      <img className="offer-logo" src={logo} alt="L.C.P Clima" />
      <h2>OFERTË</h2>
      <p>{card.date}</p>
      <p data-testid="offer-expiry">Vlen deri më {card.expiry}</p>
      <p><b>Emri:</b> {card.name}</p>
      <p><b>Adresa:</b> {card.address}</p>
      <p><b>Telefoni:</b> {card.phone}</p>
      {card.email ? <p><b>Email:</b> {card.email}</p> : null}
      <ul className="offer-bullets">
        {card.customerLines.map((line, index) => <li key={`${index}-${line}`}><b>{line}</b></li>)}
        {card.includedLines.map((line, index) => <li key={`in-${index}-${line}`}>{line}</li>)}
      </ul>
      {card.showVat ? (
        <>
          <div className="kv"><span>Çmimi pa TVSH</span><b>{all(card.net)}</b></div>
          <div className="kv" data-testid="customer-vat"><span>TVSH 21%</span><b>{all(card.vat)}</b></div>
        </>
      ) : null}
      <div className="kv total-line" data-testid="customer-total"><span>Totali i ofertës</span><b>{all(card.total)}</b></div>
      <p>L.C.P CLIMA · +355 69 852 7648 · lcpclima@gmail.com</p>
    </article>
  );
}

function BlockCard({
  index,
  block,
  settings,
  btuSize,
  onChange,
  onRemove,
}: {
  index: number;
  block: OfferBlock;
  settings: Settings;
  btuSize: string;
  onChange: (block: OfferBlock, lock?: "sell") => void;
  onRemove?: () => void;
}) {
  return (
    <section className="card stack" data-testid={`offer-block-${index}`}>
      <div className="spread">
        <h2>Pajisja {index + 1}</h2>
        {onRemove ? <button type="button" className="btn" onClick={onRemove}>Hiq</button> : null}
      </div>
      <div className="offer-pills">
        <button type="button" className={`chip${block.kind === "single" ? " on" : ""}`} onClick={() => onChange({ ...makeBlock("single", settings, block.size), id: block.id, brand: block.brand || "" })}>Single Split</button>
        <button type="button" className={`chip${block.kind === "multi" ? " on" : ""}`} onClick={() => onChange({ ...makeBlock("multi", settings), id: block.id, brand: block.brand || "" })}>Multi-Split</button>
      </div>
      <div className="field">
        <span>Marka</span>
        <div className="offer-pills">
          {(["Midea", "Haier"] as const).map((brand) => (
            <button key={brand} type="button" data-testid={`brand-${brand}`} aria-label={brand} className={`chip${(block.brand || "") === brand ? " on" : ""}`} onClick={() => onChange({ ...block, brand: (block.brand || "") === brand ? "" : brand })}>{brand}</button>
          ))}
        </div>
        <input data-testid="brand-input" aria-label="Marka" value={block.brand || ""} onChange={(event) => onChange({ ...block, brand: event.target.value })} />
      </div>

      {block.kind === "single" ? (
        <>
          <h3>Fuqia e njësisë</h3>
          <div className="offer-pills">
            {SINGLE_SIZES.map((size) => {
              const fromBtu = btuSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  data-testid={`size-${size}`}
                  className={`chip${block.size === size ? " on" : ""}${fromBtu ? " from-btu" : ""}`}
                  onClick={() => onChange(withSingleSize(block, size, settings))}
                >
                  {powerLabel(size)}
                  {fromBtu ? <small className="btu-badge">Nga BTU</small> : null}
                </button>
              );
            })}
          </div>
          <h3>Sasia</h3>
          <div className="offer-pills">
            {([1, 2, 3] as const).map((qty) => (
              <button key={qty} type="button" data-testid={`qty-${qty}`} className={`chip${block.qty === qty ? " on" : ""}`} onClick={() => onChange(withQty(block, qty, settings))}>{qty}</button>
            ))}
          </div>
          {block.units.map((unit, unitIndex) => (
              <HeadMenu
              key={unit.id}
              title={`Njësia ${unitIndex + 1} · ${powerLabel(unit.size)}`}
              variant="single"
              head={unit}
              settings={settings}
              onChange={(head) => onChange({ ...block, units: block.units.map((item) => item.id === head.id ? head : item) }, head.unitPrice !== unit.unitPrice ? "sell" : undefined)}
            />
          ))}
        </>
      ) : (
        <>
          <h3>Njësia e jashtme</h3>
          <Field label="Fuqia">
            <select
              data-testid="outdoor-size"
              value={block.outdoorSize}
              onChange={(event) => {
                const outdoorSize = event.target.value as OfferOutdoorPower;
                const keepSell = block.outdoorPrice !== outdoorSellPrice(block.outdoorSize);
                const keepBuy = (block.outdoorBuy || "") !== outdoorBuyPrice(block.outdoorSize);
                onChange({
                  ...block,
                  outdoorSize,
                  outdoorPrice: keepSell ? block.outdoorPrice : outdoorSellPrice(outdoorSize),
                  outdoorBuy: keepBuy ? block.outdoorBuy : outdoorBuyPrice(outdoorSize),
                });
              }}
            >
              {OUTDOOR_SIZES.map((size) => <option key={size} value={size}>{powerLabel(size)}</option>)}
            </select>
          </Field>
          <Field label="Modeli">
            <input data-testid="outdoor-model" value={block.outdoorModel || ""} onChange={(event) => onChange({ ...block, outdoorModel: event.target.value })} />
          </Field>
          <Field label="Nr. serial">
            <input data-testid="outdoor-serial" value={block.outdoorSerial || ""} onChange={(event) => onChange({ ...block, outdoorSerial: event.target.value })} />
          </Field>
          <PriceFields
            buy={block.outdoorBuy || ""}
            sell={block.outdoorPrice}
            testId="outdoor"
            onChange={(next) => onChange({ ...block, outdoorBuy: next.buy, outdoorPrice: next.sell }, next.sell !== block.outdoorPrice ? "sell" : undefined)}
          />
          <LaborRow checked={block.outdoorLaborOn === true} price={block.outdoorLaborPrice || ""} testId="outdoor-labor" onCheck={(outdoorLaborOn) => onChange({ ...block, outdoorLaborOn })} onPrice={(outdoorLaborPrice) => onChange({ ...block, outdoorLaborPrice })} />
          <MountToggle mount={block.outdoorMount || ""} onChange={(mount) => onChange({ ...block, outdoorMount: mount, outdoorMountPrice: mountPrice(mount, settings) })} />
          <Toggle label="Gomina antivibrim" checked={block.outdoorPads} onChange={(outdoorPads) => onChange({ ...block, outdoorPads })} />
          <Toggle label="Automat / Siguresë" checked={block.outdoorBreaker} onChange={(outdoorBreaker) => onChange({ ...block, outdoorBreaker })} />
          <Field label="Tub shkarkimi, m">
            <input data-testid="outdoor-drain" inputMode="decimal" value={block.outdoorDrainM || ""} onChange={(event) => onChange({ ...block, outdoorDrainM: event.target.value })} />
          </Field>
          <h3>Njësitë e brendshme</h3>
          <div className="offer-pills">
            {([2, 3, 4, 5] as const).map((count) => (
              <button key={count} type="button" data-testid={`heads-${count}`} className={`chip${block.headCount === count ? " on" : ""}`} onClick={() => onChange(withHeadCount(block, count, settings))}>{count}</button>
            ))}
          </div>
          {block.heads.map((head, headIndex) => (
            <div key={head.id} className="stack">
              <h3>Koka {headIndex + 1}</h3>
              <div className="offer-pills">
                {SINGLE_SIZES.map((size) => (
                  <button key={size} type="button" className={`chip${head.size === size ? " on" : ""}`} onClick={() => onChange({ ...block, heads: block.heads.map((item) => item.id === head.id ? applyHeadSize(item, size, settings) : item) })}>
                    {powerLabel(size)}
                  </button>
                ))}
              </div>
              <HeadMenu
                title={`Koka ${headIndex + 1} · ${powerLabel(head.size)}`}
                variant="indoor"
                head={head}
                settings={settings}
                onChange={(next) => onChange({ ...block, heads: block.heads.map((item) => item.id === next.id ? next : item) }, next.unitPrice !== head.unitPrice ? "sell" : undefined)}
              />
            </div>
          ))}
        </>
      )}
    </section>
  );
}

function HeadMenu({ title, variant, head, settings, onChange }: { title: string; variant: "single" | "indoor"; head: OfferHead; settings: Settings; onChange: (head: OfferHead) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="head-menu">
      <button type="button" className="btn full" onClick={() => setOpen((value) => !value)}>{open ? "Mbyll" : "Hap"} · {title}</button>
      {open ? (
        <div className="stack">
          <Field label="Modeli">
            <input data-testid={variant === "single" ? "unit-model" : "head-model"} value={head.model || ""} onChange={(event) => onChange({ ...head, model: event.target.value })} />
          </Field>
          <Field label="Nr. serial">
            <input data-testid={variant === "single" ? "unit-serial" : "head-serial"} value={head.serial || ""} onChange={(event) => onChange({ ...head, serial: event.target.value })} />
          </Field>
          <PriceFields
            buy={head.unitBuy || ""}
            sell={head.unitPrice}
            testId={variant === "single" ? "unit" : "head"}
            onChange={(next) => onChange({ ...head, unitBuy: next.buy, unitPrice: next.sell })}
          />
          <LaborRow checked={head.laborOn === true} price={head.laborPrice || ""} testId={variant === "single" ? "unit-labor" : "head-labor"} onCheck={(laborOn) => onChange({ ...head, laborOn })} onPrice={(laborPrice) => onChange({ ...head, laborPrice })} />
          <h3>Tuba bakri</h3>
          <PipeRow label="Suction line" pipes={SUCTION_PIPES} pipe={head.suction} meters={head.suctionM} onPipe={(suction) => onChange(changePipe(head, "suction", suction, settings))} onMeters={(suctionM) => onChange(changePipeMeters(head, "suction", suctionM))} />
          <PipeRow label="Liquid line" pipes={LIQUID_PIPES} pipe={head.liquid} meters={head.liquidM} onPipe={(liquid) => onChange(changePipe(head, "liquid", liquid, settings))} onMeters={(liquidM) => onChange(changePipeMeters(head, "liquid", liquidM))} />
          <h3>Kabllo</h3>
          <MeterRow label="3×2.5 mm²" value={head.cable3M} onChange={(cable3M) => onChange(changeFollowMeter(head, "cable3M", cable3M))} />
          <MeterRow label="5×1.5 mm²" value={head.cable5M} onChange={(cable5M) => onChange(changeFollowMeter(head, "cable5M", cable5M))} />
          {variant === "single" ? (
            <>
              <h3>Mbajtëse</h3>
              <MountToggle mount={head.mount} onChange={(mount) => onChange(withMount(head, mount, settings))} />
            </>
          ) : (
            <>
              <h3>Pozicioni i montimit</h3>
              <div className="offer-pills" data-testid="mount-position">
                <button type="button" className={`chip${(head.position || "high") === "high" ? " on" : ""}`} onClick={() => onChange({ ...head, position: "high" })}>Mur (lart)</button>
                <button type="button" className={`chip${head.position === "low" ? " on" : ""}`} onClick={() => onChange({ ...head, position: "low" })}>Dysheme (poshtë)</button>
              </div>
            </>
          )}
          <h3>Tub shkarkimi</h3>
          <MeterRow label="Tub shkarkimi" value={head.drainM} onChange={(drainM) => onChange(changeFollowMeter(head, "drainM", drainM))} />
          <h3>Shtesa</h3>
          <ExtraToggle label="Gaz ftohës" unit="kg" extra={head.gas} onChange={(gas) => onChange({ ...head, gas })} />
          <ExtraToggle label="Izolim" unit="m" extra={head.insulation} onChange={(insulation) => onChange({ ...head, insulation })} />
          <ExtraToggle label="Automat / Siguresë" unit="copë" extra={head.breaker} onChange={(breaker) => onChange({ ...head, breaker })} />
          <ExtraToggle label="Pompë kondensati" unit="copë" extra={head.pump} onChange={(pump) => onChange({ ...head, pump })} />
          {variant === "single" ? <ExtraToggle label="Gomina antivibrim" unit="set" extra={head.pads} onChange={(pads) => onChange({ ...head, pads })} /> : null}
          <Toggle label="Test presioni me azot" checked={head.nitrogen} onChange={(nitrogen) => onChange({ ...head, nitrogen })} />
          <h3>Kanalinë</h3>
          <MeterRow label="Kanalinë" value={head.trunkM} onChange={(trunkM) => onChange({ ...head, trunkM })} />
          <MeterRow label="Bërryla 45°" value={head.elbow45} unit="copë" onChange={(elbow45) => onChange({ ...head, elbow45 })} />
          <MeterRow label="Bërryla 90°" value={head.elbow90} unit="copë" onChange={(elbow90) => onChange({ ...head, elbow90 })} />
          <MeterRow label="Flanxha" value={head.flange} unit="copë" onChange={(flange) => onChange({ ...head, flange })} />
          <MeterRow label="Bashkues" value={head.coupling} unit="copë" onChange={(coupling) => onChange({ ...head, coupling })} />
          <MeterRow label="Dalje anësore" value={head.sideQty || "0"} unit="copë" onChange={(sideQty) => onChange({ ...head, sideQty })} />
        </div>
      ) : null}
    </div>
  );
}

function PriceFields({ buy, sell, testId, onChange }: {
  buy: string;
  sell: string;
  testId: string;
  onChange: (next: { buy: string; sell: string }) => void;
}) {
  return (
    <div className="stack price-box" data-testid={`${testId}-prices`}>
      <Field label="Çmimi i blerjes (ALL)">
        <input data-testid={`${testId}-buy`} inputMode="decimal" value={buy} onChange={(event) => onChange({ buy: event.target.value, sell })} />
      </Field>
      <Field label="Çmimi i shitjes (ALL)">
        <input data-testid={`${testId}-sell`} inputMode="decimal" value={sell} onChange={(event) => onChange({ buy, sell: event.target.value })} />
      </Field>
    </div>
  );
}

function LaborRow({ checked, price, testId, onCheck, onPrice }: { checked: boolean; price: string; testId: string; onCheck: (value: boolean) => void; onPrice: (value: string) => void }) {
  return (
    <div className="stack">
      <label className="check-row">
        <input data-testid={testId} type="checkbox" checked={checked} onChange={(event) => onCheck(event.target.checked)} />
        <span>Punë dore / Montim</span>
      </label>
      {checked ? (
        <Field label="Çmimi, ALL">
          <input data-testid={`${testId}-price`} inputMode="decimal" value={price} onChange={(event) => onPrice(event.target.value)} />
        </Field>
      ) : null}
    </div>
  );
}

function PipeRow({ label, pipes, pipe, meters, onPipe, onMeters }: { label: string; pipes: Pipe[]; pipe: Pipe; meters: string; onPipe: (pipe: Pipe) => void; onMeters: (meters: string) => void }) {
  return (
    <div className="stack">
      <span>{label}</span>
      <div className="offer-pills">
        {pipes.map((item) => <button key={item} type="button" className={`chip${pipe === item ? " on" : ""}`} onClick={() => onPipe(item)}>{item}"</button>)}
      </div>
      <Field label={label}>
        <input inputMode="decimal" value={meters} onChange={(event) => onMeters(event.target.value)} />
      </Field>
    </div>
  );
}

function MeterRow({ label, value, unit = "m", onChange }: { label: string; value: string; unit?: string; onChange: (value: string) => void }) {
  return (
    <Field label={`${label}, ${unit}`}>
      <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}

function MountToggle({ mount, onChange }: { mount: OfferMount; onChange: (mount: OfferMount) => void }) {
  return (
    <div className="offer-pills">
      <button type="button" className={`chip${mount === "wall" ? " on" : ""}`} onClick={() => onChange(mount === "wall" ? "" : "wall")}>Mur</button>
      <button type="button" className={`chip${mount === "ground" ? " on" : ""}`} onClick={() => onChange(mount === "ground" ? "" : "ground")}>Bazament</button>
    </div>
  );
}

function ExtraToggle({ label, unit, extra, onChange }: { label: string; unit: string; extra: OfferExtra; onChange: (extra: OfferExtra) => void }) {
  return (
    <div className="stack">
      <Toggle label={label} checked={extra.on} onChange={(on) => onChange({ ...extra, on })} />
      {extra.on ? (
        <Field label={`${label}, ${unit}`}>
          <input inputMode="decimal" value={extra.qty} onChange={(event) => onChange({ ...extra, qty: event.target.value })} />
        </Field>
      ) : null}
    </div>
  );
}

