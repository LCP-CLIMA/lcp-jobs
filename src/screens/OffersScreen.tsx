import { useMemo, useState } from "react";
import { formatDate } from "../lib/format";
import {
  FREE_INSTALL,
  FREE_MEMBERSHIP,
  GAS_WARRANTY,
  LIQUID_PIPES,
  OUTDOOR_SIZES,
  SINGLE_SIZES,
  SUCTION_PIPES,
  applyHeadSize,
  customerOfferText,
  emptyCascade,
  makeBlock,
  mountPrice,
  offerDescription,
  outdoorBuyPrice,
  outdoorSellPrice,
  powerLabel,
  quoteCascade,
  setQuoteMoney,
  withHeadCount,
  withMount,
  withQty,
  withSingleSize,
} from "../lib/offerCascade";
import { applyOfferSize, customerLines, inverterLabel, quoteOffer, setCustomerVisible, shownAmount, showToCustomer } from "../lib/offer";

function all(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ALL`;
}
import type {
  Offer,
  OfferBlock,
  OfferCascade,
  OfferExtra,
  OfferHead,
  OfferLine,
  OfferMount,
  OfferOutdoorPower,
  Pipe,
  Settings,
  WallType,
} from "../lib/types";
import { CustomerPage } from "./CustomerPage";
import { offerCard, shareOfferImage } from "../lib/offerImage";
import { DateField, Field, IncomeAmount, Toggle } from "../ui";
import logo from "../assets/logo.jpg";
import { COMPANY } from "../lib/company";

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
          <span className="meta">{formatDate(offer.date)} · {offer.cascade ? offerDescription(offer) : (offer.size || "pa madhësi")}</span>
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
}: {
  initial: Offer;
  settings: Settings;
  onSaved: (offer: Offer) => void;
  onDelete: () => void;
}) {
  const [offer, setOffer] = useState(initial);
  const save = () => {
    const next = { ...offer, updatedAt: new Date().toISOString() };
    onSaved(next);
    setOffer(next);
  };
  if (!offer.cascade) {
    return <LegacyOfferEditor offer={offer} settings={settings} onChange={setOffer} onSave={save} onDelete={onDelete} />;
  }
  return <CascadeEditor offer={offer} settings={settings} onChange={setOffer} onSave={save} onDelete={onDelete} />;
}

function CascadeEditor({
  offer,
  settings,
  onChange,
  onSave,
  onDelete,
}: {
  offer: Offer;
  settings: Settings;
  onChange: (offer: Offer) => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const cascade = offer.cascade ?? emptyCascade(settings);
  const quote = useMemo(() => quoteCascade(cascade, settings), [cascade, settings]);
  const setCascade = (next: OfferCascade) => onChange({ ...offer, cascade: next });
  const setBlock = (id: string, next: OfferBlock) => setCascade({ ...cascade, blocks: cascade.blocks.map((block) => block.id === id ? next : block) });
  const text = customerOfferText(offer, settings);
  const card = offerCard(offer, quote, formatDate(offer.date));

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
        <Field label="Adresa">
          <textarea value={offer.address} onChange={(event) => onChange({ ...offer, address: event.target.value })} />
        </Field>
        <Field label="Data">
          <DateField testId="offer-date" value={offer.date} onChange={(date) => onChange({ ...offer, date })} />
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
          onChange={(next) => setBlock(block.id, next)}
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

      <section className="card stack price-fold" data-testid="price-summary">
        <button type="button" className="price-fold-bar" data-testid="price-summary-toggle" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((open) => !open)}>
          <span>Përmbledhja e çmimeve</span>
          <b data-testid="offer-grand-total">Totali i ofertës {all(quote.sellTotal)}</b>
        </button>
        {summaryOpen ? (
          <div className="stack" data-testid="price-summary-body">
            {quote.units.map((unit) => (
              <div key={unit.key} className="price-box" data-testid={`price-box-${unit.key}`}>
                <strong>{unit.title}</strong>
                <Field label="Çmimi i blerjes (ALL)">
                  <input inputMode="decimal" value={moneyField(offer, unit.key, "buy")} onChange={(event) => onChange(setQuoteMoney(offer, unit.key, "buy", event.target.value))} />
                </Field>
                <Field label="Çmimi i shitjes (ALL)">
                  <input inputMode="decimal" value={moneyField(offer, unit.key, "sell")} onChange={(event) => onChange(setQuoteMoney(offer, unit.key, "sell", event.target.value))} />
                </Field>
                <p className="hint">Materiale: {all(unit.materials)}</p>
              </div>
            ))}
            {quote.fuel > 0 ? <p data-testid="fuel-line">Karburant: {all(quote.fuel)}</p> : null}
            <div className="kv"><span>Blerje pajisjesh</span><b data-testid="buy-total">{all(quote.equipmentBuy)}</b></div>
            <div className="kv"><span>Materiale</span><b data-testid="materials-total">{all(quote.materialsTotal)}</b></div>
            <div className="kv"><span>Totali i shitjes</span><b data-testid="sell-total">{all(quote.sellTotal)}</b></div>
            <div className="spread">
              <span>TVSH (21%)</span>
              <b data-testid="vat-gap">{all(quote.vatGap)}</b>
            </div>
            <label className="check-row">
              <input data-testid="show-vat" type="checkbox" checked={offer.showVat === true} onChange={(event) => onChange({ ...offer, showVat: event.target.checked })} />
              <span>Shfaq TVSH klientit</span>
            </label>
            <div className="kv"><span>Fitimi neto</span><b data-testid="net-profit">{all(quote.profit)}</b></div>
            <div className="kv total-line"><span>Totali i ofertës</span><b>{all(quote.sellTotal)}</b></div>
            <label className="check-row">
              <input data-testid="show-model" type="checkbox" checked={offer.showModel === true} onChange={(event) => onChange({ ...offer, showModel: event.target.checked })} />
              <span>Shfaq modelin / nr. serial klientit</span>
            </label>
          </div>
        ) : null}
      </section>

      <div className="actions" data-testid="offer-actions">
        <button type="button" className="btn gold" data-testid="save-offer" onClick={onSave}>Ruaj</button>
        <button type="button" className="btn" data-testid="print-offer" onClick={() => { onSave(); window.print(); }}>Printo</button>
        <button
          type="button"
          className="btn"
          data-testid="share-offer"
          onClick={() => {
            onSave();
            void shareOfferImage(card).then((result) => setShareNote(result === "shared" ? "Oferta u nda." : "Imazhi u shkarkua."), () => setShareNote("Ndarja u anulua."));
          }}
        >
          Shpërndaj
        </button>
        {shareNote ? <p className="hint">{shareNote}</p> : null}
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

function moneyField(offer: Offer, key: string, field: "buy" | "sell"): string {
  const cascade = offer.cascade;
  if (!cascade) return "";
  for (const block of cascade.blocks) {
    if (key === `${block.id}.outdoor`) return field === "buy" ? (block.outdoorBuy || "") : block.outdoorPrice;
    const lists = field === "buy"
      ? [...block.units.map((unit, index) => [`${block.id}.units.${index}`, unit.unitBuy || ""] as const), ...block.heads.map((head, index) => [`${block.id}.heads.${index}`, head.unitBuy || ""] as const)]
      : [...block.units.map((unit, index) => [`${block.id}.units.${index}`, unit.unitPrice] as const), ...block.heads.map((head, index) => [`${block.id}.heads.${index}`, head.unitPrice] as const)];
    const found = lists.find(([itemKey]) => itemKey === key);
    if (found) return found[1];
  }
  return "";
}

function CustomerSheet({ card }: { card: ReturnType<typeof offerCard> }) {
  return (
    <article className="print-sheet customer-print" data-testid="customer-offer">
      <img className="offer-logo" src={logo} alt="L.C.P Clima" />
      <h2>OFERTË</h2>
      <p>{card.date}</p>
      <p><b>Emri:</b> {card.name}</p>
      <p><b>Adresa:</b> {card.address}</p>
      <p><b>Telefoni:</b> {card.phone}</p>
      {card.systems.map((line) => <p key={line}><b>{line}</b></p>)}
      {card.showModel ? card.units.filter((unit) => unit.model.trim() || unit.serial.trim()).map((unit) => (
        <div key={unit.title + unit.model + unit.serial}>
          <p>{unit.title}</p>
          {unit.model.trim() ? <p>Modeli: {unit.model.trim()}</p> : null}
          {unit.serial.trim() ? <p>Nr. serial: {unit.serial.trim()}</p> : null}
        </div>
      )) : null}
      <p>{FREE_INSTALL}</p>
      <p>{GAS_WARRANTY}</p>
      <p>{FREE_MEMBERSHIP}</p>
      <div className="kv total-line" data-testid="customer-total"><span>Totali i ofertës</span><b>{all(card.total)}</b></div>
      {card.showVat ? (
        <>
          <div className="kv"><span>Pa TVSH</span><b>{all(card.net)}</b></div>
          <div className="kv" data-testid="customer-vat"><span>Përfshirë TVSH 21%</span><b>{all(card.vat)}</b></div>
        </>
      ) : null}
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
  onChange: (block: OfferBlock) => void;
  onRemove?: () => void;
}) {
  return (
    <section className="card stack" data-testid={`offer-block-${index}`}>
      <div className="spread">
        <h2>Pajisja {index + 1}</h2>
        {onRemove ? <button type="button" className="btn" onClick={onRemove}>Hiq</button> : null}
      </div>
      <div className="offer-pills">
        <button type="button" className={`chip${block.kind === "single" ? " on" : ""}`} onClick={() => onChange({ ...makeBlock("single", settings, block.size), id: block.id })}>Single Split</button>
        <button type="button" className={`chip${block.kind === "multi" ? " on" : ""}`} onClick={() => onChange({ ...makeBlock("multi", settings), id: block.id })}>Multi-Split</button>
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
              onChange={(head) => onChange({ ...block, units: block.units.map((item) => item.id === head.id ? head : item) })}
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
          <LaborRow checked={block.outdoorLaborOn === true} price={block.outdoorLaborPrice || ""} testId="outdoor-labor" onCheck={(outdoorLaborOn) => onChange({ ...block, outdoorLaborOn })} onPrice={(outdoorLaborPrice) => onChange({ ...block, outdoorLaborPrice })} />
          <MountToggle mount={block.outdoorMount} onChange={(mount) => onChange({ ...block, outdoorMount: mount, outdoorMountPrice: block.outdoorMountPrice === mountPrice(block.outdoorMount, settings) ? mountPrice(mount, settings) : block.outdoorMountPrice })} />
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
                onChange={(next) => onChange({ ...block, heads: block.heads.map((item) => item.id === next.id ? next : item) })}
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
          <LaborRow checked={head.laborOn === true} price={head.laborPrice || ""} testId={variant === "single" ? "unit-labor" : "head-labor"} onCheck={(laborOn) => onChange({ ...head, laborOn })} onPrice={(laborPrice) => onChange({ ...head, laborPrice })} />
          <h3>Tuba bakri</h3>
          <PipeRow label="Thithja" pipes={SUCTION_PIPES} pipe={head.suction} meters={head.suctionM} onPipe={(suction) => onChange({ ...head, suction })} onMeters={(suctionM) => onChange({ ...head, suctionM })} />
          <PipeRow label="Lëngu" pipes={LIQUID_PIPES} pipe={head.liquid} meters={head.liquidM} onPipe={(liquid) => onChange({ ...head, liquid })} onMeters={(liquidM) => onChange({ ...head, liquidM })} />
          <h3>Kabllo</h3>
          <MeterRow label="3×2.5 mm²" value={head.cable3M} onChange={(cable3M) => onChange({ ...head, cable3M })} />
          <MeterRow label="5×1.5 mm²" value={head.cable5M} onChange={(cable5M) => onChange({ ...head, cable5M })} />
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
          <MeterRow label="Tub shkarkimi" value={head.drainM} onChange={(drainM) => onChange({ ...head, drainM })} />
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
      <MeterRow label={label} value={meters} onChange={onMeters} />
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
      <button type="button" className={`chip${mount === "wall" ? " on" : ""}`} onClick={() => onChange("wall")}>Mur</button>
      <button type="button" className={`chip${mount === "ground" ? " on" : ""}`} onClick={() => onChange("ground")}>Bazament</button>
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

function LegacyOfferEditor({
  offer,
  settings,
  onChange,
  onSave,
  onDelete,
}: {
  offer: Offer;
  settings: Settings;
  onChange: (offer: Offer) => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  const [askDelete, setAskDelete] = useState(false);
  const [openSheet, setOpenSheet] = useState(false);
  const packages = settings.warrantyPackages ?? [];
  const quote = quoteOffer(offer, settings, packages);
  const visible = customerLines(offer, settings, packages);
  const showVatBreakdown = offer.showVat && showToCustomer(offer, "vat");
  const phone = settings.companyPhone;
  const years = offer.extraWarrantyYears ?? 0;
  const setLine = (id: string, patch: Partial<OfferLine>) =>
    onChange({ ...offer, lines: offer.lines.map((line) => (line.id === id ? { ...line, ...patch } : line)) });
  if (openSheet) {
    return (
      <div className="stack">
        <button type="button" className="btn no-print" onClick={() => setOpenSheet(false)}>Mbrapa te formulari</button>
        <CustomerPage
          customerName={offer.customerName}
          phone={offer.phone}
          address={offer.address}
          date={formatDate(offer.date)}
          description={inverterLabel(offer.size) || offer.lines[0]?.name || "Ofertë"}
          lines={visible.map((line) => ({ label: line.label, amount: shownAmount(line.gross, offer.showVat), detail: line.detail }))}
          total={quote.gross}
          net={quote.net}
          vat={quote.vat}
          showVat={showVatBreakdown}
          hasUnitPrice={quote.gross > 0}
          companyPhone={phone}
          tiers={[]}
        />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="no-print stack">
        <button type="button" className="btn" data-testid="print-offer" onClick={() => setOpenSheet(true)}>Printo / Shpërndaj ofertën</button>
        <button type="button" className="btn gold full" onClick={onSave}>Ruaj</button>
        <section className="card stack">
          <Field label="Klienti">
            <input value={offer.customerName} onChange={(event) => onChange({ ...offer, customerName: event.target.value })} />
          </Field>
          <Field label="Telefoni">
            <input type="tel" value={offer.phone} onChange={(event) => onChange({ ...offer, phone: event.target.value })} />
          </Field>
          <Field label="Adresa">
            <textarea value={offer.address} onChange={(event) => onChange({ ...offer, address: event.target.value })} />
          </Field>
          <Field label="Data">
            <DateField value={offer.date} onChange={(date) => onChange({ ...offer, date })} />
          </Field>
          <Field label="Madhësia">
            <select data-testid="unit-size" value={offer.size} onChange={(event) => onChange(applyOfferSize(offer, event.target.value as Offer["size"]))}>
              <option value="">—</option>
              <option value="9k">9k</option>
              <option value="12k">12k</option>
              <option value="18k">18k</option>
              <option value="24k">24k</option>
            </select>
          </Field>
        </section>
        <section className="card stack">
          <h2>Çmimet</h2>
          {offer.lines.map((line) => (
            <div key={line.id} className="line">
              <Field label="Artikulli">
                <input value={line.name} onChange={(event) => setLine(line.id, { name: event.target.value })} />
              </Field>
              <div className="row">
                <Field label="Sasia">
                  <input inputMode="decimal" value={line.qty} onChange={(event) => setLine(line.id, { qty: event.target.value })} />
                </Field>
                <Field label="Çmimi, ALL">
                  <input inputMode="decimal" value={line.price} onChange={(event) => setLine(line.id, { price: event.target.value })} />
                </Field>
              </div>
              <ShowCustomer offer={offer} lineKey={line.id} onChange={onChange} />
            </div>
          ))}
        </section>
        <section className="card stack">
          <h2>Garanci shtesë</h2>
          <Field label="Vite">
            <input inputMode="numeric" value={String(years)} onChange={(event) => onChange({ ...offer, extraWarrantyYears: Math.max(0, Math.floor(Number(event.target.value) || 0)) })} />
          </Field>
          <Field label="Lloji i murit">
            <select value={offer.wallType ?? "tulle"} onChange={(event) => onChange({ ...offer, wallType: event.target.value as WallType })}>
              <option value="tulle">Tullë</option>
              <option value="gur">Mur guri</option>
              <option value="beton">Beton</option>
            </select>
          </Field>
        </section>
      </div>
      <section className="card stack">
        <article className="print-sheet">
          <img className="offer-logo" src={logo} alt="L.C.P Clima" />
          <h1>{COMPANY.brand}</h1>
          <h2>OFERTË</h2>
          <p><b>Klienti:</b> {offer.customerName || "—"}</p>
          <div className="kv total-line"><span>Çmimi me TVSH</span><IncomeAmount value={quote.gross} /></div>
        </article>
        <button type="button" className="btn danger" onClick={() => setAskDelete(true)}>Fshi ofertën</button>
        {askDelete ? <button type="button" className="btn danger" onClick={onDelete}>Po, fshi</button> : null}
      </section>
    </div>
  );
}

function ShowCustomer({ offer, lineKey, onChange }: { offer: Offer; lineKey: string; onChange: (offer: Offer) => void }) {
  const shown = showToCustomer(offer, lineKey);
  return (
    <label className="check-row">
      <input type="checkbox" checked={shown} onChange={(event) => onChange(setCustomerVisible(offer, lineKey, event.target.checked))} />
      <span>Shfaq te klienti</span>
    </label>
  );
}
