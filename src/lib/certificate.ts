import { COMPANY } from "./company";
import { formatDate, todayISO } from "./format";
import { customerOfferLines, isExtendedWarranty, offerCopy, warrantyOptionsOf, WARRANTY_2, WARRANTY_5, GAS_WARRANTY } from "./offerCascade";
import { isFinished } from "./status";
import type { InstallJob, JobRecord, Offer, Settings } from "./types";

export const SUPPLY_OPTIONS = [
  "Pajisje & tubacion nga LCP Clima",
  "Pajisje e klientit",
  "Tubacion ekzistues i klientit",
] as const;

export function certificateVisible(job: InstallJob): boolean {
  return job.workFinished === true || isFinished(job.status);
}

export function nextWarrantyCode(jobs: JobRecord[], year: number): string {
  const prefix = `LCP-${year}-`;
  let max = 0;
  for (const job of jobs) {
    if (job.kind !== "install" || !job.warrantyCode?.startsWith(prefix)) continue;
    const value = Number(job.warrantyCode.slice(prefix.length));
    if (Number.isFinite(value) && value > max) max = value;
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

/** Assign a stable warranty code and handover date when the job is paid. Never regenerates an existing code. */
export function ensureCertificate(job: InstallJob, jobs: JobRecord[]): InstallJob {
  if (job.status !== "paid") return job;
  const year = Number((job.handoverDate || job.installDate || job.date || todayISO()).slice(0, 4)) || new Date().getFullYear();
  return {
    ...job,
    warrantyCode: job.warrantyCode || nextWarrantyCode(jobs, year),
    handoverDate: (job.handoverDate || "").trim() || todayISO(),
  };
}

function blank(value: string | undefined, unit = ""): string {
  const text = (value || "").trim();
  return text ? `${text}${unit ? ` ${unit}` : ""}` : "______";
}

function snapshotOffer(job: InstallJob): Offer {
  return {
    id: job.sourceOfferId || job.id,
    customerName: job.customerName,
    phone: job.phone,
    address: job.address,
    date: job.date,
    size: "",
    lines: [],
    showVat: false,
    packageIds: [],
    notes: "",
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    showModel: true,
    cascade: job.cascadeSnapshot,
  };
}

function chosenTier(job: InstallJob, settings: Settings): string {
  if (job.warrantyOptionId) return job.warrantyOptionId;
  const text = (job.jobWarranty || "").trim();
  const options = warrantyOptionsOf(settings);
  return options.find((option) => option.text === text)?.id || (isExtendedWarranty(text) && /10/.test(text) ? "opt1" : isExtendedWarranty(text) ? "opt2" : "opt3");
}

export function certificateLines(job: InstallJob, settings: Settings): string[] {
  const offer = snapshotOffer(job);
  const copy = offerCopy(settings, job.warrantyOptionId || chosenTier(job, settings));
  const tier = chosenTier(job, settings);
  const mark = (id: string) => (tier === id ? "[✓]" : "[ ]");
  const lines: string[] = [
    COMPANY.legal,
    `NUIS: ${COMPANY.nuis} · Vëllezërit Frashëri, Nd. 34, H. 1, Ap. 7, Shkodër`,
    `Tel: +355 69 852 7648 · Email: ${COMPANY.email}`,
    "CERTIFIKATË PUNE DHE GARANCIE",
    "1. TË DHËNAT E GARANTUESIT, KLIENTIT DHE PAJISJES",
    `Kodi i Garancisë: ${job.warrantyCode || "—"}`,
  ];
  if ((job.invoiceNo || "").trim()) lines.push(`Kodi i faturës së fiskalizuar (NIVF): ${job.invoiceNo!.trim()}`);
  lines.push(
    "Garantuesi i montimit: LCP Clima, për punën e montimit dhe lidhjet e punuara nga LCP Clima.",
    "Garantuesi i pajisjes: prodhuesi / importuesi zyrtar, sipas kushteve të tij.",
    `Klienti: ${job.customerName || "—"}`,
    `Telefoni: ${job.phone || "—"}`,
  );
  if ((job.email || "").trim()) lines.push(`Email: ${job.email!.trim()}`);
  lines.push(
    `Adresa: ${job.address || "—"}`,
    "Zona e vlefshmërisë: Republika e Shqipërisë. Jashtë bashkisë Shkodër, kostoja e transportit njoftohet paraprakisht.",
  );
  for (const line of customerOfferLines(offer)) {
    const serial = job.headSerials?.[line] || (line.includes("jashtme") ? job.serial : "");
    lines.push(serial ? `${line} · Nr. serial: ${serial}` : line);
  }
  if ((job.model || "").trim()) lines.push(`Modeli: ${job.model.trim()}`);
  if (job.cascadeSnapshot?.blocks.some((block) => block.kind === "single") && (job.serial || "").trim()) {
    lines.push(`Nr. serial i njësisë së jashtme: ${job.serial.trim()}`);
  }
  lines.push(
    `Data e montimit / dorëzimit: ${formatDate(job.handoverDate || job.installDate || job.date) || "—"}`,
    `Përdorimi: ${job.useType || "Familjar"}`,
    `Furnizimi: ${job.supplySource || "Pajisje & tubacion nga LCP Clima"}`,
  );
  if ((job.customerNotes || "").trim()) lines.push(`Shënime: ${job.customerNotes!.trim()}`);
  lines.push(
    "2. PROVA TEKNIKE E MONTIMIT",
    `Presioni i azotit: ${blank(job.nitrogenBar, "bar")}`,
    `Kohëzgjatja e provës me azot: ${blank(job.nitrogenMin, "min")}`,
    `Vakumi: ${blank(job.vacuumMin, "min")}`,
    `Kontrolli i ftohjes / ngrohjes: ${job.testOk === false ? "Jo në rregull" : "Në rregull"}`,
    `Temperatura e daljes: ${blank(job.outletTempC, "°C")}`,
    "3. MBULIMI I GARANCISË",
  );
  if (copy.install) lines.push(copy.install);
  lines.push(
    `Garancia tregtare e pajisjes: ${(job.unitWarranty || "").trim() || "sipas kushteve të prodhuesit"}. LCP Clima koordinon kërkesat për pajisjet e furnizuara nga LCP Clima.`,
    `${mark("opt3")} ${WARRANTY_2}`,
    `${mark("opt2")} ${WARRANTY_5}`,
    `${mark("opt1")} ${GAS_WARRANTY}`,
    "Mirëmbajtja vjetore e detyrueshme për garancinë 5-vjeçare dhe 10-vjeçare kryhet nga LCP Clima, jo nga palë të treta. Të drejtat ligjore 2-vjeçare të konsumatorit nuk preken.",
  );
  if (copy.membership) lines.push(copy.membership);
  lines.push(
    `Kopje digjitale e kësaj certifikate ruhet nga LCP Clima me kodin ${job.warrantyCode || "—"}.`,
    "Garancia e montimit kalon te pronari i ri nëse prona shitet, vetëm me këtë certifikatë, regjistrin e plotë të mirëmbajtjes dhe njoftimin e kontaktit.",
    "4. PROCEDURA E KËRKESËS SË GARANCISË & VIZITAT JASHTË GARANCISË",
    "1. Ndaloni përdorimin e pajisjes nëse ka zhurmë jonormale, rrjedhje uji, erë djegieje ose kod gabimi.",
    `2. Kontaktoni +355 69 852 7648 ose ${COMPANY.email} me kodin e garancisë, numrin serial (ose emrin dhe adresën), një përshkrim të shkurtër dhe, nëse mundeni, foto ose video.`,
    "3. Për defektet e mbuluara të montimit, LCP Clima përgjigjet brenda 5 ditëve pune. Vonesa dhe koha e riparimit i shtohen garancisë së montimit.",
    "4. Për defektet e fabrikës, afati varet nga furnitori / prodhuesi.",
    "5. Vizita diagnostikuese jashtë garancisë (siguresë e rënë, bateri të mbaruara të telekomandës, filtra të ndotur, cilësim i gabuar, problem i rrjetit) njoftohet me çmim paraprakisht.",
    "5. PËRJASHTIMET — GARANCIA NUK MBULON:",
    "Luhatje tensioni ose rrufe.",
    "Forcë madhore: tërmet, përmbytje, zjarr, stuhi, breshër dhe ngjarje të jashtëzakonshme.",
    "Keqpërdorim, cilësime të gabuara ose kimikate të papërshtatshme.",
    "Materiale konsumi dhe konsum normal: bateri telekomande, filtra standardë, zverdhje plastike.",
    "Mungesë mirëmbajtjeje të rregullt (filtra, avullues, kondensator, shkarkim) ose rrjedhje ajri e bllokuar.",
    "Insekte, lagështi e tepërt, ajër i kripur / ndryshk, ngrirje jashtë specifikimeve, ose hapësirë e mbyllur e papërshtatshme (p.sh. papafingo e paajrosur) e kërkuar nga klienti.",
    "Pajisje të sjella nga klienti ose tubacion i vjetër i ripërdorur, dhe defektet që rrjedhin prej tyre.",
    "Transport nga blerësi ose dëmtim fizik pas dorëzimit.",
    "Riparim, çmontim, zhvendosje, ndryshim ose pjesë jo origjinale pa autorizim.",
    "Çmontim / rimontim i elementeve dekorative (gips, mobilie, kapakë) ose skela / ngritje e krijuar pas montimit.",
    "Përdorim intensiv biznesi i pajisjeve familjare pa miratim paraprak.",
    "Dëme të tërthorta ose ndaj palëve të treta.",
    "Mungesa e mirëmbajtjes vjetore nga LCP Clima e heq vetëm garancinë e zgjatur të LCP Clima (5-vjeçare / 10-vjeçare), jo të drejtat ligjore të konsumatorit.",
    "6. REGJISTRI I MIRËMBAJTJES VJETORE (Data / Firma / Vula LCP Clima)",
    "Viti 1 (falas): V1 ________ | V2 ________",
  );
  for (let year = 2; year <= 10; year += 1) lines.push(`Viti ${year}: ________`);
  lines.push(
    "7. TË DHËNAT PERSONALE & FOTOT (Ligji nr. 124/2024)",
    `Të dhënat personale dhe fotot teknike të montimit përpunohen vetëm për garancinë dhe kujtesat e mirëmbajtjes vjetore. Kërkesat për akses, korrigjim ose fshirje dërgohen te ${COMPANY.email}.`,
    `${job.marketingPhotoConsent === true ? "[✓]" : "[ ]"} Pëlqim opsional për publikimin e fotove të montimit pa fytyra, emra ose adresa në faqe / rrjete sociale. Mund të tërhiqet në çdo kohë.`,
    "8. DEKLARATA E TË DREJTAVE LIGJORE, ZGJIDHJA E MOSMARRËVESHJEVE & DORËZIMI",
    "Sipas Ligjit nr. 9902/2008, Neni 32, dhe Ligjit nr. 116/2026, Neni 116, konsumatori ka të drejtë ndaj shitësit për ndreqjen falas të defekteve / mospërputhjes. Garancia tregtare është shtesë dhe nuk i kufizon të drejtat ligjore.",
    `Mosmarrëveshjet kërkohet të zgjidhen me mirëkuptim brenda 15 ditëve përmes ${COMPANY.email}, pa kufizuar të drejtën për t'iu drejtuar organeve të mbrojtjes së konsumatorit ose gjykatës kompetente sipas ligjit shqiptar.`,
    "Certifikata dorëzohet në një mjet të qëndrueshëm (letër ose PDF me email) jo më vonë se dorëzimi.",
    "Ky dokument nuk zëvendëson faturën tatimore të fiskalizuar.",
    "Klienti konfirmon se mori pajisjen e montuar, këtë certifikatë dhe udhëzimet e përdorimit.",
    "Firma / vula LCP Clima: ____________________  Data: __________",
    "Firma e klientit: ____________________  Data: __________",
  );
  return lines;
}
