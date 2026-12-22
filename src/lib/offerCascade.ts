import { num } from "./format";
import type {
  Offer,
  OfferBlock,
  OfferCascade,
  OfferHead,
  OfferMount,
  OfferOutdoorPower,
  OfferPower,
  Pipe,
  Settings,
} from "./types";

export const SINGLE_SIZES: OfferPower[] = ["9k", "12k", "18k", "24k"];
export const OUTDOOR_SIZES: OfferOutdoorPower[] = ["18k", "21k", "24k", "27k", "30k", "36k", "42k", "48k"];
export const SUCTION_PIPES: Pipe[] = ["3/8", "1/2", "5/8", "3/4"];
export const LIQUID_PIPES: Pipe[] = ["1/4", "3/8"];
export const VAT = 0.21;

const OUTDOOR_SELL: Record<OfferOutdoorPower, string> = {
  "18k": "55000",
  "21k": "62000",
  "24k": "70000",
  "27k": "78000",
  "30k": "86000",
  "36k": "98000",
  "42k": "115000",
  "48k": "130000",
};

const OUTDOOR_BUY: Record<OfferOutdoorPower, string> = {
  "18k": "40000",
  "21k": "45000",
  "24k": "50000",
  "27k": "56000",
  "30k": "62000",
  "36k": "72000",
  "42k": "85000",
  "48k": "98000",
};

export function powerLabel(size: string): string {
  const label = size.replace(/k/g, "K");
  return label === "24K" ? "24K+" : label;
}

export function sizeLabel(size: string): string {
  return powerLabel(size);
}

export function pipesForPower(size: string): { liquid: Pipe; suction: Pipe } {
  if (size === "18k") return { liquid: "1/4", suction: "1/2" };
  if (size === "24k" || size === "24k+") return { liquid: "3/8", suction: "5/8" };
  return { liquid: "1/4", suction: "3/8" };
}

export function unitSellPrice(size: string, settings: Settings): string {
  if (size === "9k" || size === "12k") return settings.package["12k"] || "20500";
  if (size === "18k") return settings.package["18k"] || "22500";
  return settings.package["24k"] || "23500";
}

export function unitBuyPrice(size: string, settings: Settings): string {
  if (size === "18k") return settings.labor["18k"] || "12000";
  if (size === "24k") return settings.labor["24k"] || "13000";
  return settings.labor["12k"] || "10000";
}

export function outdoorSellPrice(size: OfferOutdoorPower): string {
  return OUTDOOR_SELL[size];
}

export function outdoorBuyPrice(size: OfferOutdoorPower): string {
  return OUTDOOR_BUY[size];
}

export function fuelRate(settings: Settings): string {
  const rate = num(settings.fuel) * num(settings.cons) / 100 + num(settings.wear);
  return String(Math.max(1, Math.round(rate)));
}

export function gasRate(settings: Settings): number {
  const kg = num(settings.bottleKg) || 10;
  return Math.max(1, Math.round(num(settings.bottlePrice || "12500") / kg));
}

export function installKit(settings: Settings): string {
  const kit = Math.round(num(settings.foam || "320") + num(settings.silicone || "240"));
  return String(kit > 0 ? kit : 560);
}

function nid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function extra(price: string, qty = "1"): OfferHead["gas"] {
  return { on: false, qty, price };
}

export function makeHead(size: OfferPower, settings: Settings, meters = "3"): OfferHead {
  const pipes = pipesForPower(size);
  return {
    id: nid("head"),
    size,
    model: "",
    serial: "",
    laborOn: false,
    laborPrice: "5000",
    unitBuy: unitBuyPrice(size, settings),
    unitPrice: unitSellPrice(size, settings),
    position: "high",
    liquid: pipes.liquid,
    liquidM: meters,
    liquidPrice: settings.pipe[pipes.liquid] || "255",
    suction: pipes.suction,
    suctionM: meters,
    suctionPrice: settings.pipe[pipes.suction] || "355",
    cable3M: meters,
    cable3Price: settings.cable3 || "130",
    cable5M: meters,
    cable5Price: settings.cable5 || "130",
    mount: "wall",
    mountPrice: settings.mountWall || "1500",
    drainM: meters,
    drainPrice: settings.drain || "60",
    gas: extra(String(gasRate(settings)), "0.5"),
    insulation: extra("150", meters),
    breaker: extra("2500"),
    pump: extra("8500"),
    pads: extra("1200"),
    materials: installKit(settings),
    nitrogen: false,
    nitrogenPrice: settings.vacuum || "6000",
    coverQty: "1",
    coverPrice: settings.wall || "500",
    sideQty: "0",
    side: "",
    sidePrice: "1500",
    trunkM: "0",
    trunkPrice: settings.trunkPerM || "700",
    elbow45: "0",
    elbow45Price: settings.elbow || "300",
    elbow90: "0",
    elbow90Price: settings.elbow || "300",
    flange: "0",
    flangePrice: settings.wall || "500",
    coupling: "0",
    couplingPrice: settings.coupling || "150",
  };
}

export function makeBlock(kind: "single" | "multi", settings: Settings, size: OfferPower = "12k"): OfferBlock {
  return {
    id: nid("block"),
    kind,
    size,
    qty: 1,
    units: kind === "single" ? [makeHead(size, settings)] : [],
    outdoorSize: "27k",
    outdoorModel: "",
    outdoorSerial: "",
    outdoorLaborOn: false,
    outdoorLaborPrice: "8000",
    outdoorBuy: outdoorBuyPrice("27k"),
    outdoorPrice: outdoorSellPrice("27k"),
    outdoorMount: "wall",
    outdoorMountPrice: settings.mountWall || "1500",
    outdoorPads: false,
    outdoorPadsPrice: "1200",
    outdoorBreaker: false,
    outdoorBreakerPrice: "2500",
    outdoorDrainM: "3",
    headCount: 2,
    heads: kind === "multi" ? [makeHead("9k", settings), makeHead("12k", settings)] : [],
  };
}

export function emptyCascade(settings: Settings): OfferCascade {
  return { blocks: [], km: "0", kmRate: fuelRate(settings), otherExpense: "0", kitQty: "1", kitPrice: installKit(settings) };
}

export function withSingleSize(block: OfferBlock, size: OfferPower, settings: Settings): OfferBlock {
  const units = block.units.map((unit) => applyHeadSize(unit, size, settings));
  while (units.length < block.qty) units.push(makeHead(size, settings));
  return { ...block, size, units: units.slice(0, block.qty) };
}

export function withQty(block: OfferBlock, qty: 1 | 2 | 3, settings: Settings): OfferBlock {
  const units = block.units.slice(0, qty);
  while (units.length < qty) units.push(makeHead(block.size, settings));
  return { ...block, qty, units };
}

export function withHeadCount(block: OfferBlock, headCount: 2 | 3 | 4 | 5, settings: Settings): OfferBlock {
  const heads = block.heads.slice(0, headCount);
  while (heads.length < headCount) heads.push(makeHead("9k", settings));
  return { ...block, headCount, heads };
}

export function applyHeadSize(head: OfferHead, size: OfferPower, settings: Settings): OfferHead {
  const pipes = pipesForPower(size);
  const previous = pipesForPower(head.size);
  const liquid = head.liquid !== previous.liquid ? head.liquid : pipes.liquid;
  const suction = head.suction !== previous.suction ? head.suction : pipes.suction;
  const sell = head.unitPrice === unitSellPrice(head.size, settings) ? unitSellPrice(size, settings) : head.unitPrice;
  const buy = (head.unitBuy || "") === unitBuyPrice(head.size, settings) ? unitBuyPrice(size, settings) : (head.unitBuy || unitBuyPrice(size, settings));
  return { ...head, size, unitPrice: sell, unitBuy: buy, liquid, suction };
}

export function withMount(head: OfferHead, mount: OfferMount, settings: Settings): OfferHead {
  const previous = mountPrice(head.mount, settings);
  const keep = head.mountPrice.trim() !== "" && head.mountPrice !== previous;
  return { ...head, mount, mountPrice: keep ? head.mountPrice : mountPrice(mount, settings) };
}

export type MarginMode = "amount" | "percent";

/** Selling price from a margin over the buying price. Empty buy counts as 0. */
export function sellFromMargin(buy: string, mode: MarginMode, margin: string): string {
  const base = num(buy);
  const extra = num(margin);
  if (mode === "percent") return String(Math.round(base * (1 + extra / 100)));
  return String(Math.round(base + extra));
}

/** Margin that matches a typed selling price. Percent is blank when the buy price is 0. */
export function marginFromSell(buy: string, sell: string, mode: MarginMode): string {
  const base = num(buy);
  const price = num(sell);
  if (mode === "percent") {
    if (base === 0) return "";
    return String(Math.round(((price - base) / base) * 1000) / 10);
  }
  return String(Math.round(price - base));
}

export function applyMargin(buy: string, sell: string, mode: MarginMode | undefined, margin: string | undefined, change: "buy" | "sell" | "margin", next: string): { buy: string; sell: string; marginMode: MarginMode; marginValue: string } {
  const marginMode = mode || "amount";
  if (change === "margin") {
    const marginValue = next;
    const sellNext = marginValue.trim() === "" ? sell : sellFromMargin(buy, marginMode, marginValue);
    return { buy, sell: sellNext, marginMode, marginValue };
  }
  if (change === "buy") {
    const sellNext = (margin || "").trim() === "" ? sell : sellFromMargin(next, marginMode, margin || "");
    return { buy: next, sell: sellNext, marginMode, marginValue: margin || "" };
  }
  return { buy, sell: next, marginMode, marginValue: marginFromSell(buy, next, marginMode) };
}

export function mountPrice(mount: OfferMount, settings: Settings): string {
  return (mount === "ground" ? settings.mountGround : settings.mountWall) || (mount === "ground" ? "4000" : "1500");
}

export function outdoorPrice(size: OfferOutdoorPower): string {
  return outdoorSellPrice(size);
}

export type UnitQuote = {
  key: string;
  title: string;
  model: string;
  serial: string;
  buy: number;
  sell: number;
  materials: number;
  labor: number;
};

export type CascadeQuote = {
  units: UnitQuote[];
  systems: string[];
  fuel: number;
  kit: number;
  equipmentBuy: number;
  materialsTotal: number;
  sellTotal: number;
  laborTotal: number;
  expenses: number;
  vatGap: number;
  profit: number;
  profitPercent: number;
  customerVat: number;
  customerNet: number;
};

function rate(value: string | undefined, fallback: string): number {
  const amount = num(value || "");
  return amount > 0 ? amount : num(fallback);
}

export function headMaterialCost(head: OfferHead, settings: Settings, options: { bracket: boolean; pads: boolean }): number {
  let total = 0;
  total += num(head.liquidM) * rate(settings.pipe[head.liquid], "255");
  total += num(head.suctionM) * rate(settings.pipe[head.suction], "355");
  total += num(head.cable3M) * rate(settings.cable3, "130");
  total += num(head.cable5M) * rate(settings.cable5, "130");
  if (options.bracket) total += num(mountPrice(head.mount, settings));
  total += num(head.drainM) * rate(settings.drain, "60");
  if (head.gas.on) total += num(head.gas.qty) * gasRate(settings);
  if (head.insulation.on) total += num(head.insulation.qty) * 150;
  if (head.breaker.on) total += num(head.breaker.qty) * 2500;
  if (head.pump.on) total += num(head.pump.qty) * 8500;
  if (options.pads && head.pads.on) total += num(head.pads.qty) * 1200;
  if (head.nitrogen) total += rate(settings.vacuum, "6000");
  total += num(head.trunkM) * rate(settings.trunkPerM, "700");
  total += num(head.elbow45) * rate(settings.elbow, "300");
  total += num(head.elbow90) * rate(settings.elbow, "300");
  total += num(head.flange) * rate(settings.wall, "500");
  total += num(head.coupling) * rate(settings.coupling, "150");
  total += num(head.sideQty || "0") * rate(settings.corner, "250");
  return total;
}

export function outdoorMaterialCost(block: OfferBlock, settings: Settings): number {
  let total = num(mountPrice(block.outdoorMount, settings));
  if (block.outdoorPads) total += num(block.outdoorPadsPrice || "1200");
  if (block.outdoorBreaker) total += num(block.outdoorBreakerPrice || "2500");
  total += num(block.outdoorDrainM || "0") * rate(settings.drain, "60");
  return total;
}

export function systemTitle(block: OfferBlock): string {
  if (block.kind === "single") {
    const powers = block.units.map((unit) => powerLabel(unit.size)).join(" + ");
    return `Kondicioner Single Split · ${powers}`;
  }
  const heads = block.heads.map((head) => powerLabel(head.size)).join(" + ");
  return `Kondicioner Multi-Split · ${powerLabel(block.outdoorSize)} · ${heads}`;
}

export function quoteCascade(cascade: OfferCascade, settings: Settings): CascadeQuote {
  const units: UnitQuote[] = [];
  const systems: string[] = [];
  cascade.blocks.forEach((block, blockIndex) => {
    systems.push(systemTitle(block));
    if (block.kind === "single") {
      block.units.forEach((unit, index) => {
        units.push({
          key: `${block.id}.units.${index}`,
          title: `Njësia ${index + 1} · ${powerLabel(unit.size)}`,
          model: unit.model || "",
          serial: unit.serial || "",
          buy: num(unit.unitBuy || unitBuyPrice(unit.size, settings)),
          sell: num(unit.unitPrice),
          materials: headMaterialCost(unit, settings, { bracket: true, pads: true }),
          labor: unit.laborOn ? num(unit.laborPrice || "0") : 0,
        });
      });
      return;
    }
    units.push({
      key: `${block.id}.outdoor`,
      title: `Njësia e jashtme · ${powerLabel(block.outdoorSize)}`,
      model: block.outdoorModel || "",
      serial: block.outdoorSerial || "",
      buy: num(block.outdoorBuy || outdoorBuyPrice(block.outdoorSize)),
      sell: num(block.outdoorPrice),
      materials: outdoorMaterialCost(block, settings),
      labor: block.outdoorLaborOn ? num(block.outdoorLaborPrice || "0") : 0,
    });
    block.heads.forEach((head, index) => {
      units.push({
        key: `${block.id}.heads.${index}`,
        title: `Koka ${index + 1} · ${powerLabel(head.size)}`,
        model: head.model || "",
        serial: head.serial || "",
        buy: num(head.unitBuy || unitBuyPrice(head.size, settings)),
        sell: num(head.unitPrice),
        materials: headMaterialCost(head, settings, { bracket: false, pads: false }),
        labor: head.laborOn ? num(head.laborPrice || "0") : 0,
      });
    });
    void blockIndex;
  });
  const fuel = num(cascade.km) * num(cascade.kmRate);
  const kit = num(cascade.kitQty || "1") * num(cascade.kitPrice || "0");
  const equipmentBuy = units.reduce((sum, unit) => sum + unit.buy, 0);
  const equipmentSell = units.reduce((sum, unit) => sum + unit.sell, 0);
  const work = units.reduce((sum, unit) => sum + unit.labor, 0);
  const materialsTotal = units.reduce((sum, unit) => sum + unit.materials, 0) + fuel + kit;
  const sellTotal = equipmentSell;
  // Labour is an internal cost, like materials, and stays inside the selling price.
  // Input VAT is deducted only on units and materials, never on labour.
  const expenses = equipmentBuy + materialsTotal + work;
  const customerVat = Math.round(sellTotal * 21 / 121);
  const vatGap = sellTotal === 0 ? 0 : Math.round((sellTotal - equipmentBuy - materialsTotal) * 21 / 121);
  const profit = sellTotal === 0 ? 0 : sellTotal - expenses - vatGap;
  const netSell = sellTotal - customerVat;
  return {
    units,
    systems,
    fuel,
    kit,
    equipmentBuy,
    materialsTotal,
    sellTotal,
    laborTotal: work,
    expenses,
    vatGap,
    profit,
    profitPercent: netSell > 0 ? (profit / netSell) * 100 : 0,
    customerVat,
    customerNet: netSell,
  };
}

export function offerSellTotal(offer: Offer): number {
  const cascade = offer.cascade;
  if (!cascade) return 0;
  let total = 0;
  for (const block of cascade.blocks) {
    if (block.kind === "single") {
      for (const unit of block.units) total += num(unit.unitPrice);
    } else {
      total += num(block.outdoorPrice);
      for (const head of block.heads) total += num(head.unitPrice);
    }
  }
  return total;
}

/** Open an older offer in the cascading editor without dropping its saved fields. */
export function cascadeFromLegacy(offer: Offer, settings: Settings): OfferCascade {
  const size = offer.size === "9k" || offer.size === "12k" || offer.size === "18k" || offer.size === "24k" ? offer.size : "12k";
  const block = makeBlock("single", settings, size);
  const typed = offer.lines.map((line) => num(line.price) * (num(line.qty) || 1)).find((value) => value > 0);
  if (typed) block.units[0].unitPrice = String(Math.round(typed));
  return { ...emptyCascade(settings), blocks: [block] };
}

export function setQuoteMoney(offer: Offer, key: string, field: "buy" | "sell", price: string): Offer {
  if (!offer.cascade) return offer;
  const cascade = structuredClone(offer.cascade);
  for (const block of cascade.blocks) {
    if (key === `${block.id}.outdoor`) {
      if (field === "buy") block.outdoorBuy = price;
      else block.outdoorPrice = price;
      return { ...offer, cascade };
    }
    const lists: Array<["units" | "heads", OfferHead[]]> = [["units", block.units], ["heads", block.heads]];
    for (const [name, list] of lists) {
      const index = list.findIndex((_, itemIndex) => key === `${block.id}.${name}.${itemIndex}`);
      if (index >= 0) {
        const head = list[index];
        list[index] = field === "buy" ? { ...head, unitBuy: price } : { ...head, unitPrice: price };
        return { ...offer, cascade };
      }
    }
  }
  return offer;
}

export const FREE_INSTALL = "Montimi i përfshirë falas";
export const PAID_INSTALL = "Montimi i përfshirë";

export function installLine(laborTotal: number): string {
  return laborTotal > 0 ? PAID_INSTALL : FREE_INSTALL;
}
export const GAS_WARRANTY = "Garanci 10-vjeçare për çdo rrjedhje gazi në të ardhmen";
export const FREE_MEMBERSHIP = "1 vit abonim vjetor falas i përfshirë me blerjen: 2 vizita në vit (një para verës dhe një para dimrit); njëra nga vizitat mund të përfshijë pastrim të plotë të sistemit nëse është e nevojshme.";

export function customerOfferText(offer: Offer, settings: Settings): string {
  const cascade = offer.cascade;
  if (!cascade) return "";
  const quote = quoteCascade(cascade, settings);
  const all = (value: number) => `${Math.round(value).toLocaleString("en-US")} ALL`;
  const lines = [
    "L.C.P CLIMA",
    `Emri: ${offer.customerName || "—"}`,
    `Adresa: ${offer.address || "—"}`,
    `Telefoni: ${offer.phone || "—"}`,
    ...quote.systems,
  ];
  if (offer.showModel) {
    for (const unit of quote.units) {
      if (!unit.model.trim() && !unit.serial.trim()) continue;
      lines.push(unit.title);
      if (unit.model.trim()) lines.push(`Modeli: ${unit.model.trim()}`);
      if (unit.serial.trim()) lines.push(`Nr. serial: ${unit.serial.trim()}`);
    }
  }
  lines.push(FREE_INSTALL, GAS_WARRANTY, FREE_MEMBERSHIP);
  if (offer.showVat) {
    lines.push(`Çmimi pa TVSH: ${all(quote.customerNet)}`, `TVSH 21%: ${all(quote.customerVat)}`);
  }
  lines.push(`Totali i ofertës: ${all(quote.sellTotal)}`);
  return lines.join("\n");
}

export function offerDescription(offer: Offer): string {
  const cascade = offer.cascade;
  if (!cascade || cascade.blocks.length === 0) return "Ofertë";
  return cascade.blocks.map(systemTitle).join("; ");
}
