import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import logo from "./assets/logo.jpg";
import { COMPANY } from "./lib/company";
import { deleteJob, deleteOffer, getOffers, loadApp, readNow, saveJob, saveOffer, saveSettings } from "./lib/db";
import { acceptCascadeOffer, undoCascadeAccept } from "./lib/acceptOffer";
import type { Booking, JobRecord, Offer, Settings } from "./lib/types";
import { createInstallJob, createOffer, createServiceJob } from "./lib/defaults";
import { emptyCascade } from "./lib/offerCascade";
import { emptyMoney } from "./lib/simple";
import type { RecommendSize } from "./lib/btu";
import { Dialog } from "./ui";
import { APP_VERSION } from "./lib/version";
import { BtuScreen } from "./screens/BtuScreen";
import { JobForm } from "./screens/JobForm";
import { JobHome } from "./screens/JobHome";
import { CustomerPage } from "./screens/CustomerPage";
import { jobCustomerView } from "./lib/customerOffer";
import { ProfitScreen } from "./screens/ProfitScreen";
import { AcceptedJobScreen } from "./screens/AcceptedJobScreen";
import { WorkDocument } from "./screens/WorkDocument";

const SettingsScreen = lazy(() => import("./screens/SettingsScreen").then((mod) => ({ default: mod.SettingsScreen })));
const CalendarScreen = lazy(() => import("./screens/CalendarScreen").then((mod) => ({ default: mod.CalendarScreen })));
const OfferHost = lazy(() => import("./screens/OffersScreen").then((mod) => ({ default: mod.OfferHost })));
const OfferHome = lazy(() => import("./screens/OffersScreen").then((mod) => ({ default: mod.OfferHome })));

type MainTab = "btu" | "offers" | "jobs" | "profit" | "calendar";
type Route =
  | { name: "main"; tab: MainTab }
  | { name: "settings" }
  | { name: "job"; id: string }
  | { name: "offer"; id: string }
  | { name: "print"; id: string; mode: "quote" | "internal" };

function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path === "/" || path === "/btu") return { name: "main", tab: "btu" };
  if (path === "/offers") return { name: "main", tab: "offers" };
  if (path === "/service" || path === "/install" || path === "/jobs") return { name: "main", tab: "jobs" };
  if (path === "/profit") return { name: "main", tab: "profit" };
  if (path === "/calendar") return { name: "main", tab: "calendar" };
  if (path === "/settings") return { name: "settings" };
  const print = path.match(/^\/print\/([^/]+)(?:\/(internal))?$/);
  if (print) return { name: "print", id: decodeURIComponent(print[1]), mode: print[2] ? "internal" : "quote" };
  const offer = path.match(/^\/offer\/([^/]+)$/);
  if (offer) return { name: "offer", id: decodeURIComponent(offer[1]) };
  const job = path.match(/^\/job\/([^/]+)/);
  if (job) return { name: "job", id: decodeURIComponent(job[1]) };
  return { name: "main", tab: "btu" };
}

function href(route: Route): string {
  if (route.name === "main") return route.tab === "btu" ? "#/btu" : `#/${route.tab}`;
  if (route.name === "settings") return "#/settings";
  if (route.name === "offer") return `#/offer/${encodeURIComponent(route.id)}`;
  if (route.name === "print") return `#/print/${encodeURIComponent(route.id)}${route.mode === "internal" ? "/internal" : ""}`;
  return `#/job/${encodeURIComponent(route.id)}`;
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<JobRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [pendingNav, setPendingNav] = useState<Route | null>(null);
  const dirtyRef = useRef(false);
  const jobsRef = useRef<JobRecord[]>([]);
  const routeRef = useRef(route);
  routeRef.current = route;
  const onDirty = useCallback((dirty: boolean) => { dirtyRef.current = dirty; }, []);
  useEffect(() => { jobsRef.current = jobs; }, [jobs]);

  useEffect(() => {
    const onHash = () => {
      const next = parseHash(window.location.hash);
      if (dirtyRef.current && routeRef.current.name === "offer" && !(next.name === "offer" && next.id === routeRef.current.id)) {
        window.location.hash = href(routeRef.current);
        setPendingNav(next);
        return;
      }
      setRoute(next);
    };
    window.addEventListener("hashchange", onHash);
    void loadApp().then(
      async (data) => {
        setJobs(data.jobs);
        jobsRef.current = data.jobs;
        let settings = data.settings;
        try {
          localStorage.removeItem("lcp-google-url");
          if (localStorage.getItem("lcp-clear-script-url") !== "v12" && settings.calendar?.googleUrl) {
            settings = { ...settings, calendar: { ...settings.calendar, googleUrl: "" } };
            void saveSettings(settings);
          }
          localStorage.setItem("lcp-clear-script-url", "v12");
        } catch { /* private mode */ }
        setSettings(settings);
        const storedOffers = await getOffers();
        try {
          const draftOffer = JSON.parse(localStorage.getItem("lcp-offer-draft") || "null") as Offer | null;
          if (draftOffer?.id) {
            setOffers(storedOffers.some((offer) => offer.id === draftOffer.id) ? storedOffers.map((offer) => offer.id === draftOffer.id ? draftOffer : offer) : [draftOffer, ...storedOffers]);
          } else setOffers(storedOffers);
        } catch {
          setOffers(storedOffers);
        }
        setBookings(data.bookings);
        setReady(true);
      },
      () => setError("Could not open the job store on this phone."),
    );
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function commit(next: Route) {
    const hash = href(next);
    if (window.location.hash !== hash) window.location.hash = hash;
    else setRoute(next);
  }

  function go(next: Route) {
    const leavingJob = route.name === "job" && !(next.name === "job" && next.id === route.id);
    const leavingOffer = route.name === "offer" && !(next.name === "offer" && next.id === route.id);
    if ((leavingJob || leavingOffer) && dirtyRef.current) {
      setPendingNav(next);
      return;
    }
    if (leavingJob && draft && route.name === "job" && draft.id === route.id) setDraft(null);
    if (leavingOffer && route.name === "offer") {
      const currentOffer = offers.find((offer) => offer.id === route.id);
      if (currentOffer && !currentOffer.customerName && !currentOffer.phone && !currentOffer.address && !(currentOffer.cascade?.blocks.length)) {
        setOffers((list) => list.filter((offer) => offer.id !== currentOffer.id));
      }
    }
    commit(next);
  }

  const current = route.name === "job" || route.name === "print"
    ? jobs.find((job) => job.id === route.id) ?? (draft && route.name === "job" && draft.id === route.id ? draft : undefined)
    : undefined;

  async function useSize(size: RecommendSize, target: "offer" | "install") {
    if (!settings) return;
    if (target === "offer") {
      const offer = { ...createOffer(size), btuSize: size, cascade: emptyCascade(settings), notes: `Nga BTU: ${size}.` };
      await saveOffer(offer);
      setOffers((list) => [offer, ...list]);
      commit({ name: "offer", id: offer.id });
      return;
    }
    const created = createInstallJob(settings);
    const job = {
      ...created,
      status: "quote" as const,
      notes: `BTU calculator recommended ${size}.`,
      money: { ...emptyMoney(), size },
    };
    setDraft(job);
    commit({ name: "job", id: job.id });
  }

  function add(kind: "install" | "service", status: "quote" | "scheduled") {
    if (!settings) return;
    const job = kind === "service" ? createServiceJob(settings) : createInstallJob(settings);
    job.status = status;
    setDraft(job);
    go({ name: "job", id: job.id });
  }

  const onQuote = route.name === "offer" || ((route.name === "job" || route.name === "print") && current?.status === "quote");
  const offerTab = onQuote || (route.name === "main" && route.tab === "offers");
  const jobsTab = !onQuote && (route.name === "job" || route.name === "print" || (route.name === "main" && route.tab === "jobs"));

  return (
    <div className="app">
      <header className="topbar no-print">
        {route.name === "main" ? (
          <>
            <img className="brand-logo" src={logo} alt="L.C.P Clima" />
            <div>
              <div className="brand-name">{COMPANY.brand}</div>
              <div className="brand-sub">{COMPANY.city} · {COMPANY.nuis}</div>
            </div>
            <span className="spacer" />
            <button type="button" className="text-btn" onClick={() => go({ name: "settings" })}>Cilësimet</button>
          </>
        ) : (
          <>
            <button type="button" className="icon-btn" onClick={() => go({ name: "main", tab: route.name === "offer" || route.name === "print" || current?.status === "quote" ? "offers" : "jobs" })}>Mbrapa</button>
            <img className="brand-logo small" src={logo} alt="" />
            <h1>{route.name === "settings" ? "Cilësimet" : route.name === "print" || route.name === "offer" ? "Oferta" : current?.customerName || "Puna"}</h1>
            <span className="spacer" />
            <button type="button" className="text-btn" onClick={() => go({ name: "settings" })}>Cilësimet</button>
          </>
        )}
        </header>
      {route.name === "print" ? null : <nav className="tabbar five top no-print">
        <button type="button" data-testid="tab-btu" className={route.name === "main" && route.tab === "btu" ? "on" : ""} onClick={() => go({ name: "main", tab: "btu" })}>BTU</button>
        <button type="button" data-testid="tab-offers" className={offerTab ? "on" : ""} onClick={() => go({ name: "main", tab: "offers" })}>Ofertë</button>
        <button type="button" data-testid="tab-jobs" className={jobsTab ? "on" : ""} onClick={() => go({ name: "main", tab: "jobs" })}>Shërbime & Montime</button>
        <button type="button" data-testid="tab-profit" className={route.name === "main" && route.tab === "profit" ? "on" : ""} onClick={() => go({ name: "main", tab: "profit" })}>Fitim & Humbje</button>
        <button type="button" data-testid="tab-calendar" className={route.name === "main" && route.tab === "calendar" ? "on" : ""} onClick={() => go({ name: "main", tab: "calendar" })}>Kalendar</button>
      </nav>}
      {route.name === "print" ? null : <p className="build-tag no-print" data-testid="app-version">{APP_VERSION}</p>}
      <main className="main">
        <Suspense fallback={<p>Po hapet…</p>}>
        {!ready && !error ? <p>Po hapet LCP Clima…</p> : null}
        {error ? <p>Nuk u hap ruajtja në këtë telefon.</p> : null}
        {ready && settings && route.name === "main" && route.tab === "btu" ? <BtuScreen onUse={(size, target) => void useSize(size, target)} /> : null}
        {ready && settings && route.name === "main" && route.tab === "offers" ? (
          <OfferHome
            offers={offers}
            quoteJobs={jobs.filter((job) => job.status === "quote").map((job) => ({ id: job.id, customerName: job.customerName, date: job.date, size: job.money?.size }))}
            onOpen={(id) => commit({ name: "offer", id })}
            onOpenJob={(id) => commit({ name: "job", id })}
            onNew={() => {
              const offer = { ...createOffer(""), cascade: emptyCascade(settings) };
              setOffers((list) => [offer, ...list]);
              commit({ name: "offer", id: offer.id });
            }}
          />
        ) : null}
        {ready && settings && route.name === "main" && route.tab === "jobs" ? (
          <JobHome mode="work" jobs={jobs} offers={[]} onOpen={(id) => commit({ name: "job", id })} onOpenOffer={() => undefined} onNew={add} />
        ) : null}
        {ready && settings && route.name === "main" && route.tab === "profit" ? (
          <ProfitScreen jobs={jobs} onOpen={(id) => commit({ name: "job", id })} />
        ) : null}
        {ready && settings && route.name === "main" && route.tab === "calendar" ? (
          <CalendarScreen settings={settings} jobs={jobs} bookings={bookings} onBookings={setBookings} onOpenJob={(id) => commit({ name: "job", id })} />
        ) : null}
        {ready && settings && route.name === "offer" ? (
          offers.some((offer) => offer.id === route.id) ? (
            <OfferHost
              key={route.id}
              initial={offers.find((offer) => offer.id === route.id)!}
              settings={settings}
              onDirty={onDirty}
              onSaved={(offer) => {
                void saveOffer(offer);
                setOffers((list) => list.map((item) => (item.id === offer.id ? offer : item)));
                dirtyRef.current = false;
              }}
              onOpenJob={(id) => commit({ name: "job", id })}
              onAccept={(offer) => {
                const result = acceptCascadeOffer(offer, settings, jobsRef.current);
                void saveOffer(result.offer);
                if (result.created) void saveJob(result.job);
                setOffers((list) => list.map((item) => item.id === result.offer.id ? result.offer : item));
                setJobs((list) => {
                  const next = list.some((item) => item.id === result.job.id || (item.kind === "install" && item.sourceOfferId === offer.id))
                    ? list.map((item) => item.id === result.job.id || (item.kind === "install" && item.sourceOfferId === offer.id) ? result.job : item)
                    : [result.job, ...list];
                  jobsRef.current = next;
                  return next;
                });
                commit({ name: "job", id: result.job.id });
              }}
              onDelete={() => {
                const id = route.id;
                void deleteOffer(id).then(() => {
                  setOffers((list) => list.filter((offer) => offer.id !== id));
                  commit({ name: "main", tab: "offers" });
                });
              }}
            />
          ) : <p>Kjo ofertë nuk është në këtë telefon.</p>
        ) : null}
        {ready && settings && route.name === "settings" ? (
          <SettingsScreen
            settings={settings}
            jobs={jobs}
            onChange={setSettings}
            onImported={() => {
              void readNow().then((data) => {
                setJobs(data.jobs);
                jobsRef.current = data.jobs;
                setSettings(data.settings);
                setOffers(data.offers);
                setBookings(data.bookings);
                go({ name: "main", tab: "jobs" });
              });
            }}
          />
        ) : null}
        {ready && settings && route.name === "job" && current && current.kind === "install" && current.sourceOfferId ? (
          <AcceptedJobScreen
            key={current.id}
            job={current}
            offer={offers.find((offer) => offer.id === current.sourceOfferId)}
            settings={settings}
            jobs={jobs}
            onSave={(job) => {
              void saveJob(job);
              setJobs((list) => {
                const next = list.map((item) => item.id === job.id ? job : item);
                jobsRef.current = next;
                return next;
              });
            }}
            onUndo={() => {
              if (current.kind !== "install" || !undoCascadeAccept(offers.find((offer) => offer.id === current.sourceOfferId) || { id: current.sourceOfferId || "" } as Offer, current)) return;
              const offer = offers.find((item) => item.id === current.sourceOfferId);
              if (offer) {
                const next = { ...offer, acceptedJobId: undefined };
                void saveOffer(next);
                setOffers((list) => list.map((item) => item.id === next.id ? next : item));
              }
              void deleteJob(current.id).then(() => {
                setJobs((list) => list.filter((job) => job.id !== current.id));
                commit({ name: "offer", id: current.sourceOfferId || "" });
              });
            }}
            onDelete={() => {
              const offer = offers.find((item) => item.id === current.sourceOfferId);
              if (offer) {
                const next = { ...offer, acceptedJobId: undefined };
                void saveOffer(next);
                setOffers((list) => list.map((item) => item.id === next.id ? next : item));
              }
              void deleteJob(current.id).then(() => {
                setJobs((list) => list.filter((job) => job.id !== current.id));
                commit({ name: "main", tab: "jobs" });
              });
            }}
            onPrint={() => commit({ name: "print", id: current.id, mode: "quote" })}
          />
        ) : null}
        {ready && settings && route.name === "job" && current && !(current.kind === "install" && current.sourceOfferId) ? (
          <JobForm
            key={current.id}
            initial={current}
            book={settings.priceBook ?? []}
            settings={settings}
            draft={draft?.id === current.id}
            onDirty={onDirty}
            onSaved={(job) => {
              setJobs((list) => list.some((item) => item.id === job.id) ? list.map((item) => (item.id === job.id ? job : item)) : [job, ...list]);
              setDraft(null);
            }}
            onPrinted={(job) => {
              setJobs((list) => list.some((item) => item.id === job.id) ? list.map((item) => (item.id === job.id ? job : item)) : [job, ...list]);
              setDraft(null);
              dirtyRef.current = false;
              commit({ name: "print", id: job.id, mode: "quote" });
            }}
            onDelete={() => setPendingDelete(current.id)}
          />
        ) : null}
        {ready && route.name === "job" && !current ? <p>Kjo punë nuk është në këtë telefon.</p> : null}
        {ready && settings && route.name === "print" && current && current.kind === "install" && current.sourceOfferId ? (
          <>
            <div className="actions no-print" data-testid="print-toolbar">
              <button type="button" className="btn" onClick={() => commit({ name: "job", id: current.id })}>Mbrapa</button>
              <button type="button" className="btn gold" data-testid="print-now" onClick={() => window.print()}>Print</button>
            </div>
            <WorkDocument job={current} settings={settings} />
          </>
        ) : null}
        {ready && settings && route.name === "print" && current && !(current.kind === "install" && current.sourceOfferId) ? (
          <CustomerPage
            {...jobCustomerView(current, settings)}
            customerName={current.customerName}
            phone={current.phone}
            address={current.address}
            companyPhone={settings.companyPhone}
          />
        ) : null}
        </Suspense>
      </main>
      {pendingNav ? (
        <Dialog title="Ndryshime të paruajtura" onClose={() => setPendingNav(null)}>
          <p>{route.name === "offer" ? "Oferta ka ndryshime. Të ruhet apo të hidhet?" : "Të dalësh pa i ruajtur?"}</p>
          <div className="actions">
            {route.name === "offer" ? (
              <button type="button" className="btn gold" data-testid="leave-save" onClick={() => {
                const next = pendingNav;
                let currentOffer = offers.find((offer) => offer.id === route.id);
                try {
                  const draftOffer = JSON.parse(localStorage.getItem("lcp-offer-draft") || "null") as Offer | null;
                  if (draftOffer?.id === route.id) currentOffer = draftOffer;
                  localStorage.removeItem("lcp-offer-draft");
                } catch { /* private mode */ }
                if (currentOffer) {
                  void saveOffer(currentOffer);
                  setOffers((list) => list.map((item) => item.id === currentOffer!.id ? currentOffer! : item));
                }
                dirtyRef.current = false;
                setPendingNav(null);
                commit(next);
              }}>Ruaj</button>
            ) : null}
            <button type="button" className="btn danger" data-testid="leave-discard" onClick={() => {
              const next = pendingNav;
              dirtyRef.current = false;
              if (draft && route.name === "job" && draft.id === route.id) setDraft(null);
              if (route.name === "offer") {
                const id = route.id;
                try { localStorage.removeItem("lcp-offer-draft"); } catch { /* private mode */ }
                void getOffers().then((stored) => {
                  setOffers(stored.some((offer) => offer.id === id) ? stored : stored);
                });
              }
              setPendingNav(null);
              commit(next);
            }}>
              {route.name === "offer" ? "Hidh" : "Dil"}
            </button>
            <button type="button" className="btn" onClick={() => setPendingNav(null)}>Rri</button>
          </div>
        </Dialog>
      ) : null}
      {pendingDelete ? (
        <Dialog title="Të fshihet kjo punë?" onClose={() => setPendingDelete(null)}>
          <p>Puna dhe fotot hiqen nga ky telefon. Nuk kthehen.</p>
          <div className="actions">
            <button
              type="button"
              className="btn danger"
              data-testid="confirm-delete"
              onClick={() => {
                const id = pendingDelete;
                if (draft?.id === id && !jobs.some((job) => job.id === id)) {
                  setDraft(null);
                  setPendingDelete(null);
                  dirtyRef.current = false;
                  commit({ name: "main", tab: "jobs" });
                  return;
                }
                void deleteJob(id).then(() => {
                  setJobs((list) => list.filter((job) => job.id !== id));
                  setDraft(null);
                  setPendingDelete(null);
                  dirtyRef.current = false;
                  commit({ name: "main", tab: "jobs" });
                });
              }}
            >
              Fshi
            </button>
            <button type="button" className="btn" onClick={() => setPendingDelete(null)}>Anulo</button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
