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

const OUTDOOR_PRICE: Record<OfferOutdoorPower, string> = {
  "18k": "55000",
  "21k": "62000",
  "24k": "70000",
  "27k": "78000",
  "30k": "86000",
  "36k": "98000",
  "42k": "115000",
  "48k": "130000",
};

export function sizeLabel(size: string): string {
  return size.replace("k", "K").replace("K+", "K+");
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

export function fuelRate(settings: Settings): string {
  const rate = num(settings.fuel) * num(settings.cons) / 100 + num(settings.wear);
  return String(Math.max(1, Math.round(rate)));
}

function gasPrice(settings: Settings): string {
  const kg = num(settings.bottleKg) || 10;
  return String(Math.max(1, Math.round(num(settings.bottlePrice || "12500") / kg)));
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
    unitPrice: unitSellPrice(size, settings),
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
    gas: extra(gasPrice(settings), "0.5"),
    insulation: extra("150", meters),
    breaker: extra("2500"),
    pump: extra("8500"),
    pads: extra("1200"),
    materials: "0",
    nitrogen: false,
    nitrogenPrice: settings.vacuum || "6000",
    coverQty: "1",
    coverPrice: settings.wall || "500",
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
  const head = makeHead(size, settings);
  return {
    id: nid("block"),
    kind,
    size,
    qty: 1,
    units: kind === "single" ? [head] : [],
    outdoorSize: "27k",
    outdoorPrice: OUTDOOR_PRICE["27k"],
    outdoorMount: "wall",
    outdoorMountPrice: settings.mountWall || "1500",
    outdoorPads: false,
    outdoorPadsPrice: "1200",
    outdoorBreaker: false,
    outdoorBreakerPrice: "2500",
    headCount: 2,
    heads: kind === "multi" ? [makeHead("9k", settings), makeHead("12k", settings)] : [],
  };
}

export function emptyCascade(settings: Settings): OfferCascade {
  return { blocks: [], km: "0", kmRate: fuelRate(settings), otherExpense: "0" };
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
  const keepLiquid = head.liquid !== previous.liquid;
  const keepSuction = head.suction !== previous.suction;
  const liquid = keepLiquid ? head.liquid : pipes.liquid;
  const suction = keepSuction ? head.suction : pipes.suction;
  return {
    ...head,
    size,
    unitPrice: head.unitPrice === unitSellPrice(head.size, settings) ? unitSellPrice(size, settings) : head.unitPrice,
    liquid,
    suction,
    liquidPrice: head.liquidPrice === (settings.pipe[head.liquid] || "") ? (settings.pipe[liquid] || head.liquidPrice) : head.liquidPrice,
    suctionPrice: head.suctionPrice === (settings.pipe[head.suction] || "") ? (settings.pipe[suction] || head.suctionPrice) : head.suctionPrice,
  };
}

export function withMount(head: OfferHead, mount: OfferMount, settings: Settings): OfferHead {
  const previous = mountPrice(head.mount, settings);
  const keep = head.mountPrice.trim() !== "" && head.mountPrice !== previous;
  return { ...head, mount, mountPrice: keep ? head.mountPrice : mountPrice(mount, settings) };
}

export function mountPrice(mount: OfferMount, settings: Settings): string {
  return (mount === "ground" ? settings.mountGround : settings.mountWall) || (mount === "ground" ? "4000" : "1500");
}

export function outdoorPrice(size: OfferOutdoorPower): string {
  return OUTDOOR_PRICE[size];
}

export type OfferPriceLine = {
  key: string;
  label: string;
  qty: number;
  unit: string;
  price: string;
  total: number;
};

function line(key: string, label: string, qty: number, unit: string, price: string): OfferPriceLine | null {
  if (!(qty > 0)) return null;
  const unitPrice = num(price);
  return { key, label, qty, unit, price: price.trim() === "" ? "0" : price, total: qty * unitPrice };
}

function headLines(prefix: string, title: string, head: OfferHead): OfferPriceLine[] {
  const rows: Array<OfferPriceLine | null> = [
    line(`${prefix}.unitPrice`, `${title} · ${sizeLabel(head.size)}`, 1, "copë", head.unitPrice),
    line(`${prefix}.liquidPrice`, `${title} · Lëngu ${head.liquid}"`, num(head.liquidM), "m", head.liquidPrice),
    line(`${prefix}.suctionPrice`, `${title} · Thithja ${head.suction}"`, num(head.suctionM), "m", head.suctionPrice),
    line(`${prefix}.cable3Price`, `${title} · Kabllo 3×2.5 mm²`, num(head.cable3M), "m", head.cable3Price),
    line(`${prefix}.cable5Price`, `${title} · Kabllo 5×1.5 mm²`, num(head.cable5M), "m", head.cable5Price),
    line(`${prefix}.mountPrice`, `${title} · Mbajtëse ${head.mount === "wall" ? "Mur" : "Bazament"}`, 1, "copë", head.mountPrice),
    line(`${prefix}.drainPrice`, `${title} · Tub shkarkimi`, num(head.drainM), "m", head.drainPrice),
    head.gas.on ? line(`${prefix}.gas.price`, `${title} · Gaz ftohës`, num(head.gas.qty), "kg", head.gas.price) : null,
    head.insulation.on ? line(`${prefix}.insulation.price`, `${title} · Izolim`, num(head.insulation.qty), "m", head.insulation.price) : null,
    head.breaker.on ? line(`${prefix}.breaker.price`, `${title} · Automat / Siguresë`, num(head.breaker.qty), "copë", head.breaker.price) : null,
    head.pump.on ? line(`${prefix}.pump.price`, `${title} · Pompë kondensati`, num(head.pump.qty), "copë", head.pump.price) : null,
    head.pads.on ? line(`${prefix}.pads.price`, `${title} · Gomina antivibrim`, num(head.pads.qty), "set", head.pads.price) : null,
    num(head.materials) > 0 ? line(`${prefix}.materials`, `${title} · Materiale të tjera`, 1, "ALL", head.materials) : null,
    head.nitrogen ? line(`${prefix}.nitrogenPrice`, `${title} · Test presioni me azot`, 1, "copë", head.nitrogenPrice) : null,
    line(`${prefix}.coverPrice`, `${title} · Rozetë / kapak kalimi muri`, num(head.coverQty), "copë", head.coverPrice),
    head.side ? line(`${prefix}.sidePrice`, `${title} · Dalje anësore ${head.side === "left" ? "Majtas" : "Djathtas"}`, 1, "copë", head.sidePrice) : null,
    line(`${prefix}.trunkPrice`, `${title} · Kanalinë`, num(head.trunkM), "m", head.trunkPrice),
    line(`${prefix}.elbow45Price`, `${title} · Bërryla 45°`, num(head.elbow45), "copë", head.elbow45Price),
    line(`${prefix}.elbow90Price`, `${title} · Bërryla 90°`, num(head.elbow90), "copë", head.elbow90Price),
    line(`${prefix}.flangePrice`, `${title} · Flanxha`, num(head.flange), "copë", head.flangePrice),
    line(`${prefix}.couplingPrice`, `${title} · Bashkues`, num(head.coupling), "copë", head.couplingPrice),
  ];
  return rows.filter((row): row is OfferPriceLine => row !== null);
}

export function cascadeLines(cascade: OfferCascade): OfferPriceLine[] {
  const rows: OfferPriceLine[] = [];
  cascade.blocks.forEach((block, blockIndex) => {
    const blockName = `Pajisja ${blockIndex + 1}`;
    if (block.kind === "single") {
      block.units.forEach((unit, index) => {
        rows.push(...headLines(`${block.id}.units.${index}`, `${blockName} · Njësia ${index + 1}`, unit));
      });
      return;
    }
    const outdoor = line(`${block.id}.outdoorPrice`, `${blockName} · Njësia e jashtme ${sizeLabel(block.outdoorSize)}`, 1, "copë", block.outdoorPrice);
    if (outdoor) rows.push(outdoor);
    const mount = line(`${block.id}.outdoorMountPrice`, `${blockName} · Mbajtëse ${block.outdoorMount === "wall" ? "Mur" : "Bazament"}`, 1, "copë", block.outdoorMountPrice);
    if (mount) rows.push(mount);
    if (block.outdoorPads) {
      const pads = line(`${block.id}.outdoorPadsPrice`, `${blockName} · Gomina antivibrim`, 1, "set", block.outdoorPadsPrice);
      if (pads) rows.push(pads);
    }
    if (block.outdoorBreaker) {
      const breaker = line(`${block.id}.outdoorBreakerPrice`, `${blockName} · Automat / Siguresë`, 1, "copë", block.outdoorBreakerPrice);
      if (breaker) rows.push(breaker);
    }
    block.heads.forEach((head, index) => {
      rows.push(...headLines(`${block.id}.heads.${index}`, `${blockName} · Koka ${index + 1}`, head));
    });
  });
  const fuel = line("kmRate", "Karburant", num(cascade.km), "km", cascade.kmRate);
  if (fuel) rows.push(fuel);
  if (num(cascade.otherExpense) > 0) {
    const other = line("otherExpense", "Shpenzim tjetër", 1, "ALL", cascade.otherExpense);
    if (other) rows.push(other);
  }
  return rows;
}

export function cascadeTotal(cascade: OfferCascade): number {
  return cascadeLines(cascade).reduce((sum, row) => sum + row.total, 0);
}

function setPath(target: Record<string, unknown>, path: string, value: string) {
  const parts = path.split(".");
  let cursor: Record<string, unknown> = target;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index];
    const next = cursor[part];
    if (next == null || typeof next !== "object") return;
    cursor = next as Record<string, unknown>;
  }
  cursor[parts[parts.length - 1]] = value;
}

export function setCascadePrice(offer: Offer, key: string, price: string): Offer {
  if (!offer.cascade) return offer;
  const cascade = structuredClone(offer.cascade);
  if (key === "kmRate" || key === "otherExpense") {
    cascade[key] = price;
    return { ...offer, cascade };
  }
  const block = cascade.blocks.find((item) => key.startsWith(`${item.id}.`));
  if (!block) return offer;
  setPath(block as unknown as Record<string, unknown>, key.slice(block.id.length + 1), price);
  return { ...offer, cascade };
}

export function offerDescription(offer: Offer): string {
  const cascade = offer.cascade;
  if (!cascade || cascade.blocks.length === 0) return "Ofertë";
  return cascade.blocks.map((block, index) => {
    if (block.kind === "single") return `Pajisja ${index + 1}: Single Split ${sizeLabel(block.size)} × ${block.qty}`;
    return `Pajisja ${index + 1}: Multi-Split ${sizeLabel(block.outdoorSize)} · ${block.headCount} koka`;
  }).join("; ");
}
