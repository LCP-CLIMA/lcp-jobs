import { formatDate, num, todayISO } from "./format";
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
  WarrantyOption,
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

function cableMeters(meters: string): string {
  const length = num(meters);
  return length > 0 ? String(length + 1) : "0";
}

export function makeHead(size: OfferPower, settings: Settings, meters = "0"): OfferHead {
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
    cable3M: cableMeters(meters),
    cable3Price: settings.cable3 || "130",
    cable5M: cableMeters(meters),
    cable5Price: settings.cable5 || "130",
    mount: "",
    mountPrice: "0",
    drainM: meters,
    drainPrice: settings.drain || "60",
    gas: extra(String(gasRate(settings)), "0.5"),
    insulation: extra("150", "3"),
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
    brand: "",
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
    outdoorMount: "",
    outdoorMountPrice: "0",
    outdoorPads: false,
    outdoorPadsPrice: "1200",
    outdoorBreaker: false,
    outdoorBreakerPrice: "2500",
    outdoorDrainM: "0",
    headCount: 2,
    heads: kind === "multi" ? [makeHead("9k", settings), makeHead("12k", settings)] : [],
  };
}

export function emptyCascade(settings: Settings): OfferCascade {
  return { blocks: [], km: "0", kmRate: fuelRate(settings), otherExpense: "0", kitQty: "1", kitPrice: "0" };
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

function pipePrice(settings: Settings, pipe: Pipe, fallback: string): string {
  return settings.pipe[pipe] || fallback;
}

export function applyHeadSize(head: OfferHead, size: OfferPower, settings: Settings): OfferHead {
  const pipes = pipesForPower(size);
  const sell = head.unitPrice === unitSellPrice(head.size, settings) ? unitSellPrice(size, settings) : head.unitPrice;
  const buy = (head.unitBuy || "") === unitBuyPrice(head.size, settings) ? unitBuyPrice(size, settings) : (head.unitBuy || unitBuyPrice(size, settings));
  return {
    ...head,
    size,
    unitPrice: sell,
    unitBuy: buy,
    liquid: pipes.liquid,
    suction: pipes.suction,
    liquidPrice: pipePrice(settings, pipes.liquid, "255"),
    suctionPrice: pipePrice(settings, pipes.suction, "355"),
    pipeEdit: "",
  };
}

function liquidForSuction(suction: Pipe): Pipe {
  return suction === "5/8" || suction === "3/4" ? "3/8" : "1/4";
}

function suctionForLiquid(liquid: Pipe, size: string): Pipe {
  if (liquid === "3/8") return "5/8";
  return size === "18k" ? "1/2" : "3/8";
}

export function changePipe(head: OfferHead, side: "liquid" | "suction", pipe: Pipe, settings: Settings): OfferHead {
  const second = Boolean(head.pipeEdit && head.pipeEdit !== side);
  const next: OfferHead = { ...head, pipeEdit: second ? head.pipeEdit : side };
  if (side === "suction") {
    next.suction = pipe;
    next.suctionPrice = pipePrice(settings, pipe, "355");
    if (!second) {
      next.liquid = liquidForSuction(pipe);
      next.liquidPrice = pipePrice(settings, next.liquid, "255");
    }
  } else {
    next.liquid = pipe;
    next.liquidPrice = pipePrice(settings, pipe, "255");
    if (!second) {
      next.suction = suctionForLiquid(pipe, head.size);
      next.suctionPrice = pipePrice(settings, next.suction, "355");
    }
  }
  return next;
}

function linesetMeters(head: OfferHead): number {
  return Math.max(num(head.liquidM), num(head.suctionM));
}

export function changePipeMeters(head: OfferHead, side: "liquid" | "suction", meters: string): OfferHead {
  const previous = linesetMeters(head);
  const otherManual = side === "liquid" ? head.suctionManual === true : head.liquidManual === true;
  const next: OfferHead = { ...head };
  if (side === "liquid") {
    next.liquidM = meters;
    next.liquidManual = otherManual;
    if (!otherManual) next.suctionM = meters;
  } else {
    next.suctionM = meters;
    next.suctionManual = otherManual;
    if (!otherManual) next.liquidM = meters;
  }
  if (otherManual) {
    if (side === "liquid") next.liquidManual = true;
    else next.suctionManual = true;
  }
  const lineset = linesetMeters(next);
  const cableFollows = (cable: string) => previous === 0 ? num(cable) === 0 : num(cable) === previous + 1;
  if (head.cable3Manual !== true && cableFollows(head.cable3M)) next.cable3M = cableMeters(String(lineset));
  if (head.cable5Manual !== true && cableFollows(head.cable5M)) next.cable5M = cableMeters(String(lineset));
  if (head.drainManual !== true && num(head.drainM) === previous) next.drainM = lineset > 0 ? String(lineset) : "0";
  return next;
}

export function changeFollowMeter(head: OfferHead, field: "cable3M" | "cable5M" | "drainM", meters: string): OfferHead {
  if (field === "cable3M") return { ...head, cable3M: meters, cable3Manual: true };
  if (field === "cable5M") return { ...head, cable5M: meters, cable5Manual: true };
  return { ...head, drainM: meters, drainManual: true };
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

export function mountPrice(mount: OfferMount | undefined, settings: Settings): string {
  if (mount === "") return "0";
  if (mount === "ground") return settings.mountGround || "4000";
  return settings.mountWall || "1500";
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
  equipmentBuyNet: number;
  vatBuy: number;
  vatSell: number;
  vatDue: number;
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

export function btuLabel(size: string): string {
  const amount = Number(String(size).replace(/k\+?/i, "")) * 1000;
  return `${amount.toLocaleString("en-US")} BTU`;
}

function brandWord(block: OfferBlock): string {
  return (block.brand || "").trim();
}

function branded(base: string, brand: string): string {
  return brand ? `${base} ${brand}` : base;
}

/** Customer-facing system lines. Model and serial sit under the matching unit when asked. */
export function customerSystemLines(block: OfferBlock, showModel: boolean): string[] {
  const brand = brandWord(block);
  const lines: string[] = [];
  const addUnit = (line: string, model: string, serial: string) => {
    lines.push(line);
    if (!showModel) return;
    if (model.trim()) lines.push(`Modeli: ${model.trim()}`);
    if (serial.trim()) lines.push(`Nr. serial: ${serial.trim()}`);
  };
  if (block.kind === "single") {
    if (block.units.length <= 1) {
      const unit = block.units[0];
      const btu = unit ? btuLabel(unit.size) : btuLabel(block.size);
      addUnit(`${branded("Kondicioner Single Split", brand)} · ${btu}`, unit?.model || "", unit?.serial || "");
      return lines;
    }
    lines.push(branded("Kondicioner Single Split", brand));
    block.units.forEach((unit, index) => {
      addUnit(`${branded(`Njësia ${index + 1}`, brand)} · ${btuLabel(unit.size)}`, unit.model || "", unit.serial || "");
    });
    return lines;
  }
  lines.push(branded("Kondicioner Multi-Split", brand));
  addUnit(`${branded("Njësia e jashtme", brand)} · ${btuLabel(block.outdoorSize)}`, block.outdoorModel || "", block.outdoorSerial || "");
  block.heads.forEach((head, index) => {
    addUnit(`${branded(`Koka ${index + 1}`, brand)} · ${btuLabel(head.size)}`, head.model || "", head.serial || "");
  });
  return lines;
}

export function customerOfferLines(offer: Offer): string[] {
  const cascade = offer.cascade;
  if (!cascade) return [];
  return cascade.blocks.flatMap((block) => customerSystemLines(block, offer.showModel === true));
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
  const materialsTotal = units.reduce((sum, unit) => sum + unit.materials, 0) + fuel + kit + num(cascade.otherExpense || "0");
  const sellTotal = equipmentSell;
  // Unit buy and sell prices include 21% TVSH. Materials, fuel, other expenses and labour do not.
  const vatBuy = equipmentBuy * 21 / 121;
  const vatSell = sellTotal * 21 / 121;
  const equipmentBuyNet = equipmentBuy - vatBuy;
  const sellNet = sellTotal - vatSell;
  const expenses = equipmentBuyNet + materialsTotal + work;
  const vatDue = vatSell - vatBuy;
  const customerVat = Math.round(sellTotal * 21 / 121);
  const profit = sellTotal === 0 ? 0 : sellNet - expenses;
  return {
    units,
    systems,
    fuel,
    kit,
    equipmentBuy,
    equipmentBuyNet,
    materialsTotal,
    sellTotal,
    laborTotal: work,
    expenses,
    vatBuy,
    vatSell,
    vatDue,
    vatGap: vatDue,
    profit,
    profitPercent: expenses > 0 ? (profit / expenses) * 100 : 0,
    customerVat,
    customerNet: sellTotal - customerVat,
  };
}

function unitSlots(cascade: OfferCascade): Array<{ block: OfferBlock; kind: "units" | "heads" | "outdoor"; index: number; buy: number }> {
  const slots: Array<{ block: OfferBlock; kind: "units" | "heads" | "outdoor"; index: number; buy: number }> = [];
  for (const block of cascade.blocks) {
    if (block.kind === "single") {
      block.units.forEach((unit, index) => slots.push({ block, kind: "units", index, buy: num(unit.unitBuy || "0") }));
    } else {
      slots.push({ block, kind: "outdoor", index: 0, buy: num(block.outdoorBuy || "0") });
      block.heads.forEach((head, index) => slots.push({ block, kind: "heads", index, buy: num(head.unitBuy || "0") }));
    }
  }
  return slots;
}

function writeSell(slot: { block: OfferBlock; kind: "units" | "heads" | "outdoor"; index: number }, price: string) {
  if (slot.kind === "outdoor") slot.block.outdoorPrice = price;
  else if (slot.kind === "units") slot.block.units[slot.index].unitPrice = price;
  else slot.block.heads[slot.index].unitPrice = price;
}

export function sellFromJobMargin(cascade: OfferCascade, settings: Settings, mode: MarginMode, margin: string): number {
  const quote = quoteCascade(cascade, settings);
  const extra = num(margin);
  const sellNet = mode === "percent" ? quote.expenses * (1 + extra / 100) : quote.expenses + extra;
  return Math.round(sellNet * 1.21);
}

export function splitSellTotal(cascade: OfferCascade, total: number): OfferCascade {
  const next = structuredClone(cascade);
  const slots = unitSlots(next);
  const buySum = slots.reduce((sum, slot) => sum + slot.buy, 0);
  const shares = slots.map((slot) => buySum === 0 ? total / Math.max(slots.length, 1) : total * slot.buy / buySum);
  const rounded = shares.map((value) => Math.round(value));
  if (rounded.length > 0) rounded[rounded.length - 1] += total - rounded.reduce((sum, value) => sum + value, 0);
  slots.forEach((slot, index) => writeSell(slot, String(rounded[index] ?? 0)));
  return next;
}

export function applyJobMargin(cascade: OfferCascade, settings: Settings, mode: MarginMode, margin: string): OfferCascade {
  const total = sellFromJobMargin(cascade, settings, mode, margin);
  return { ...splitSellTotal(cascade, total), marginMode: mode, marginValue: margin, priceLock: "margin" };
}

/** Whole ALL from the desired-sell box. Commas, dots and spaces are grouping only. */
export function parseDesiredSell(typed: string): number | null {
  const digits = typed.replace(/\D/g, "");
  if (!digits) return null;
  return Number(digits);
}

/** Spread a VAT-inclusive customer total across unit selling prices. Empty input is ignored by the caller. */
export function applyDesiredSell(cascade: OfferCascade, settings: Settings, total: number): OfferCascade {
  return syncOfferMoney({ ...splitSellTotal(cascade, total), priceLock: "sell" }, settings);
}

export function syncOfferMoney(cascade: OfferCascade, settings: Settings): OfferCascade {
  if (cascade.priceLock === "margin" && (cascade.marginValue || "").trim() !== "") {
    return applyJobMargin(cascade, settings, cascade.marginMode || "percent", cascade.marginValue || "");
  }
  const quote = quoteCascade(cascade, settings);
  const mode = cascade.marginMode || "percent";
  const marginValue = mode === "amount"
    ? String(Math.round(quote.profit))
    : (quote.expenses > 0 ? String(Math.round((quote.profit / quote.expenses) * 1000) / 10) : "");
  return { ...cascade, marginMode: mode, marginValue, priceLock: "sell" };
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
export const GAS_WARRANTY = "Garanci 10-vjeçare për rrjedhjet e gazit në lidhjet e punuara nga LCP Clima";
export const OLD_WARRANTY_CONDITION = "Garancia 10-vjeçare vlen vetëm nëse mirëmbajtja vjetore kryhet rregullisht nga LCP Clima.";
export const WARRANTY_CONDITION = "Garancia e zgjatur e LCP Clima (5-vjeçare dhe 10-vjeçare) vlen vetëm nëse mirëmbajtja vjetore kryhet rregullisht nga LCP Clima (jo nga palë të treta); nëse mirëmbajtja vjetore mungon, kjo garanci e zgjatur bie. (Të drejtat ligjore 2-vjeçare të konsumatorit nuk preken.)";
export const DEFAULT_OFFER_WARRANTY_SUMMARY = `Garancia dhe avantazhet e LCP Clima:
• Montimi i përfshirë falas + provë teknike me azot dhe vakuum (e regjistruar në certifikatë)
• 1 vit abonim mirëmbajtjeje falas (2 vizita: para verës dhe para dimrit)
• Garanci montimi sipas zgjedhjes: 2 vjet standarde, 5 vjet për lidhjet dhe montimin, ose 10 vjet për rrjedhjet e gazit në lidhjet e punuara nga LCP Clima
• Kopje digjitale e certifikatës e ruajtur nga ne + ndjekje falas e garancisë së pajisjes me furnitorin
• Kusht i garancisë së zgjatur: Garancia e zgjatur e LCP Clima (5-vjeçare dhe 10-vjeçare) vlen vetëm nëse mirëmbajtja vjetore kryhet rregullisht nga LCP Clima (jo nga palë të treta); nëse mungon, kjo garanci e zgjatur bie. (Të drejtat ligjore 2-vjeçare të konsumatorit nuk preken.)
• Vlefshmëria e ofertës: Kjo ofertë vlen {{DAYS}} ditë (deri më {{EXPIRY_DATE}}). Pas këtij afati, çmimet, disponueshmëria dhe përfitimet e përfshira nuk garantohen dhe kërkohet ofertë e re.`;
export const WARRANTY_5 = "Garanci 5-vjeçare për lidhjet dhe montimin e kryer nga LCP Clima";
export const WARRANTY_2 = "Garanci 2-vjeçare standarde për montimin e kryer nga LCP Clima";
export const FREE_MEMBERSHIP = "1 vit abonim vjetor falas i përfshirë me blerjen: 2 vizita në vit (një para verës dhe një para dimrit); njëra nga vizitat mund të përfshijë pastrim të plotë të sistemit nëse është e nevojshme.";

export type OfferCopy = {
  install: string;
  warranty: string;
  condition: string;
  membership: string;
  extra: string[];
};

export function defaultWarrantyOptions(offerWarrantyText?: string): WarrantyOption[] {
  return [
    { id: "opt1", label: "Opsioni 1 — Garanci 10-vjeçare (rrjedhje gazi)", text: (offerWarrantyText ?? GAS_WARRANTY).trim() || GAS_WARRANTY },
    { id: "opt2", label: "Opsioni 2 — Garanci 5-vjeçare", text: WARRANTY_5 },
    { id: "opt3", label: "Opsioni 3 — Garanci 2-vjeçare standarde", text: WARRANTY_2 },
  ];
}

export function warrantyOptionsOf(settings: Settings): WarrantyOption[] {
  const fallback = defaultWarrantyOptions(settings.warrantyOptions?.length ? undefined : settings.offerWarrantyText);
  const saved = settings.warrantyOptions;
  if (!saved?.length) return fallback;
  return fallback.map((item) => {
    const found = saved.find((option) => option.id === item.id);
    if (!found) return item;
    return {
      id: item.id,
      label: (found.label || "").trim() || item.label,
      text: found.text ?? item.text,
    };
  });
}

export function selectedWarranty(settings: Settings, optionId?: string): WarrantyOption {
  const options = warrantyOptionsOf(settings);
  return options.find((option) => option.id === (optionId || "opt1")) || options[0];
}

/** True when the warranty is a 10-year promise, so the yearly maintenance condition must follow it. */
export function isTenYearWarranty(text: string, optionId?: string): boolean {
  const value = text || "";
  if (/10\s*[-–]?\s*vje[çc]|10\s*vjet|10[\s-]*year/i.test(value)) return true;
  return optionId === "opt1" && /10/.test(value);
}

/** True for the 5-year and 10-year LCP Clima tiers. The statutory 2-year tier stays uncovered by this rule. */
export function isExtendedWarranty(text: string, optionId?: string): boolean {
  if (optionId === "opt1" || optionId === "opt2") return true;
  const value = text || "";
  if (isTenYearWarranty(value, optionId)) return true;
  return /5\s*[-–]?\s*vje[çc]|5\s*vjet|5[\s-]*year/i.test(value);
}

export function offerCopy(settings: Settings, optionId?: string): OfferCopy {
  const warranty = optionId
    ? selectedWarranty(settings, optionId).text.trim()
    : (settings.offerWarrantyText ?? GAS_WARRANTY).trim();
  const condition = (settings.offerWarrantyCondition ?? "").trim() || WARRANTY_CONDITION;
  const showCondition = optionId ? Boolean(warranty) && isExtendedWarranty(warranty, optionId) : Boolean(warranty);
  return {
    install: (settings.offerInstallText ?? FREE_INSTALL).trim(),
    warranty,
    condition: showCondition ? condition : "",
    membership: (settings.offerMembershipText ?? FREE_MEMBERSHIP).trim(),
    extra: (settings.offerExtraText ?? "").split("\n").map((line) => line.trim()).filter(Boolean),
  };
}

export function includedOfferLines(settings: Settings, optionId?: string): string[] {
  const copy = offerCopy(settings, optionId);
  const lines: string[] = [];
  if (copy.install) lines.push(copy.install);
  if (copy.warranty) {
    lines.push(copy.warranty);
    if (copy.condition) lines.push(copy.condition);
  }
  if (copy.membership) lines.push(copy.membership);
  lines.push(...copy.extra);
  return lines;
}

export function offerValidDaysOf(settings: Settings): number {
  const days = Math.floor(Number(settings.offerValidDays));
  return Number.isFinite(days) && days >= 1 ? days : 3;
}

export function offerDateOf(offer: Offer): string {
  const raw = (offer.offerDate || offer.date || todayISO()).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayISO();
}

export function addDaysISO(iso: string, days: number): string {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  const date = new Date(year, (month || 1) - 1, day || 1);
  date.setDate(date.getDate() + days);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

export function offerExpiryISO(offer: Offer, settings: Settings): string {
  return addDaysISO(offerDateOf(offer), offerValidDaysOf(settings));
}

export function fillOfferSummary(offer: Offer, settings: Settings): string {
  const template = (settings.offerWarrantySummary ?? DEFAULT_OFFER_WARRANTY_SUMMARY).trim() || DEFAULT_OFFER_WARRANTY_SUMMARY;
  return template
    .replaceAll("{{DAYS}}", String(offerValidDaysOf(settings)))
    .replaceAll("{{EXPIRY_DATE}}", formatDate(offerExpiryISO(offer, settings)));
}

/** Customer-facing benefit block. Uses the short protective summary so warranty bullets are not repeated. */
export function customerBenefitLines(offer: Offer, settings: Settings): string[] {
  const summary = fillOfferSummary(offer, settings).split("\n").map((line) => line.trim()).filter(Boolean);
  const extra = offerCopy(settings, offer.warrantyOptionId || "opt1").extra;
  return [...summary, ...extra];
}

export function customerOfferText(offer: Offer, settings: Settings): string {
  const cascade = offer.cascade;
  if (!cascade) return "";
  const quote = quoteCascade(cascade, settings);
  const all = (value: number) => `${Math.round(value).toLocaleString("en-US")} ALL`;
  const email = (offer.email || "").trim();
  const lines = [
    "L.C.P CLIMA",
    `Emri: ${offer.customerName || "—"}`,
    `Adresa: ${offer.address || "—"}`,
    `Telefoni: ${offer.phone || "—"}`,
  ];
  if (email) lines.push(`Email: ${email}`);
  lines.push(...customerOfferLines(offer).map((line) => `• ${line}`));
  for (const line of customerBenefitLines(offer, settings)) lines.push(line.startsWith("•") || line.endsWith(":") ? line : `• ${line}`);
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
