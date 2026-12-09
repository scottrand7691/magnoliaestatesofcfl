import { useEffect, useMemo, useRef, useState } from "react";
import { PlatMap } from "@/components/plat-maps";
import { buildTodo, dayStamp, displayName, parseDay, type Guest, type Lot } from "@/data/lots";
import { markStoreChanged } from "@/data/store-sync";

type Choice = { id: string; page: string; title: string; view: string };

const CHOICES: Choice[] = [
  { id: "w-month", page: "Widgets", title: "Month snapshot", view: "heat" },
  { id: "w-due", page: "Widgets", title: "Due this week", view: "todo" },
  { id: "w-maint", page: "Widgets", title: "Maintenance this week", view: "handyman" },
  { id: "w-bills", page: "Widgets", title: "Bills this week", view: "business" },
  { id: "w-priority", page: "Widgets", title: "Priorities", view: "todo" },
  { id: "w-guests", page: "Widgets", title: "Guests", view: "map" },
  { id: "w-violations", page: "Widgets", title: "Violations", view: "map" },
  { id: "w-weather", page: "Widgets", title: "Weather", view: "plant" },
  { id: "w-map", page: "Widgets", title: "Map", view: "map" },
  { id: "w-tenants", page: "Widgets", title: "Tenants", view: "register" },
  { id: "map", page: "Maps", title: "Maps", view: "map" },
  { id: "meeting", page: "Meeting", title: "Meeting notes", view: "meeting" },
  { id: "todo", page: "To-Do", title: "Open to-dos", view: "todo" },
  { id: "mow", page: "Mow", title: "Mow list", view: "mow" },
  { id: "owe-mow", page: "Mow", title: "Owe-Mow", view: "mow" },
  { id: "business", page: "Business", title: "Business tasks", view: "business" },
  { id: "heat", page: "Financial", title: "Monthly rent", view: "heat" },
  { id: "work", page: "Maintenance", title: "Work orders", view: "handyman" },
  { id: "inv-ac", page: "Maintenance", title: "AC parts", view: "handyman" },
  { id: "inv-plumbing", page: "Maintenance", title: "Plumbing", view: "handyman" },
  { id: "inv-wood", page: "Maintenance", title: "Wood", view: "handyman" },
  { id: "inv-roofing", page: "Maintenance", title: "Roofing", view: "handyman" },
  { id: "inv-paint", page: "Maintenance", title: "Paint", view: "handyman" },
  { id: "inv-handyman", page: "Maintenance", title: "Handyman supplies", view: "handyman" },
  { id: "inv-mowing", page: "Maintenance", title: "Mowing supplies", view: "handyman" },
  { id: "plant-pumps", page: "Treatment Plant", title: "Pumps", view: "plant" },
  { id: "plant-samples", page: "Treatment Plant", title: "Samples", view: "plant" },
  { id: "plant-chlorine", page: "Treatment Plant", title: "Chlorine pump", view: "plant" },
  { id: "plant-weather", page: "Treatment Plant", title: "Weather gauge", view: "plant" },
  { id: "plant-camera", page: "Treatment Plant", title: "Camera", view: "plant" },
  { id: "plant-report", page: "Treatment Plant", title: "Treatment report", view: "plant" },
  { id: "plant-generator", page: "Treatment Plant", title: "Generator", view: "plant" },
  { id: "plant-clog", page: "Treatment Plant", title: "Last pump clog", view: "plant" },
  { id: "vendors", page: "Vendors", title: "Vendor documents", view: "vendors" },
  { id: "register", page: "Register", title: "Lot register", view: "register" },
  { id: "audit", page: "Audit", title: "Audit log", view: "audit" },
];

const SLOT_KEY = "magnolia-home-slots";

function allowedChoices(allowed: string[]) {
  const views = new Set(allowed);
  return CHOICES.filter((choice) => views.has(choice.view));
}

function loadSlots(key: string, allowed: string[]): (string | null)[] {
  const choices = allowedChoices(allowed);
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(saved) && saved.length) {
      return saved.map((id) => (typeof id === "string" && choices.some((choice) => choice.id === id) ? id : null));
    }
  } catch {
    /* start empty */
  }
  return [null, null, null, null];
}

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
}

export function HomeBoard({ lots, onOpen, allowed = ["map", "meeting", "todo", "mow", "business", "heat", "handyman", "plant", "vendors", "register", "audit", "cameras"] }: { lots: Lot[]; onOpen: (id: string) => void; allowed?: string[] }) {
  const slotKey = `${SLOT_KEY}-${allowed.slice().sort().join("-")}`;
  const choices = useMemo(() => allowedChoices(allowed), [allowed]);
  const [slots, setSlots] = useState<(string | null)[]>(() => loadSlots(slotKey, allowed));

  const slotsReady = useRef(false);
  useEffect(() => {
    localStorage.setItem(slotKey, JSON.stringify(slots));
    if (!slotsReady.current) {
      slotsReady.current = true;
      return;
    }
    markStoreChanged();
  }, [slots, slotKey]);

  function setSlot(index: number, id: string | null) {
    setSlots((current) => current.map((slot, i) => (i === index ? id : slot)));
  }

  return (
    <div className="home-board">
      <header className="home-head">
        <div>
          <p className="eyebrow">HOME</p>
          <h2>Magnolia Estates</h2>
        </div>
      </header>
      <div className="home-grid home-slots">
        {slots.map((id, index) => {
          const choice = choices.find((item) => item.id === id);
          return (
            <article key={index} className={choice ? "home-slot is-filled" : "home-slot"}>
              {choice ? (
                <>
                  <div className="home-slot-head">
                    <div>
                      <small>{choice.page}</small>
                      <strong>{choice.title}</strong>
                    </div>
                    <button type="button" className="business-secondary" onClick={() => setSlot(index, null)}>
                      Remove
                    </button>
                  </div>
                  <TileBody id={choice.id} lots={lots} onOpen={onOpen} />
                  <button type="button" className="business-primary" onClick={() => onOpen(choice.view)}>
                    Open {VIEW_LABEL[choice.view] ?? choice.page}
                  </button>
                </>
              ) : (
                <label className="home-slot-add">
                  Add a tile
                  <select value="" onChange={(e) => setSlot(index, e.target.value || null)}>
                    <option value="">Choose a widget</option>
                    {choices.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </article>
          );
        })}
      </div>
      <button type="button" className="home-add-tile" onClick={() => setSlots((current) => [...current, null])}>
        Add tile
      </button>
    </div>
  );
}

const VIEW_LABEL: Record<string, string> = {
  map: "Maps",
  meeting: "Meeting",
  todo: "To-Do",
  mow: "Mow",
  business: "Business",
  heat: "Financial",
  handyman: "Maintenance",
  plant: "Treatment Plant",
  vendors: "Vendors",
  register: "Register",
  audit: "Audit",
};

function TileBody({ id, lots, onOpen }: { id: string; lots: Lot[]; onOpen: (id: string) => void }) {
  if (id.startsWith("w-")) return <WidgetBody id={id} lots={lots} onOpen={onOpen} />;
  const plant = readJson<Record<string, unknown>>("magnolia-treatment-plant", {});
  const stock = readJson<Record<string, { name: string; qty: string; inStock?: boolean }[]>>("magnolia-inventory", {});
  if (id === "map") return <p className="home-slot-copy">Main map, Jaleen/Denise, Denise/Leon, and Michelle/Kirkwood.</p>;
  if (id === "meeting") {
    const notes = readJson<{ text?: string; kind?: string }[]>("magnolia-meeting-board", []);
    const latest = notes.find((note) => note.text?.trim());
    return <p className="home-slot-copy">{latest?.text || "No meeting notes yet."}</p>;
  }
  if (id === "todo") return <p className="home-slot-copy">{buildTodo(lots).length} open to-dos</p>;
  if (id === "mow") {
    const unmowed = lots.filter((lot) => lot.noMow === "Unmowed").length;
    const yes = lots.filter((lot) => lot.noMow === "Yes").length;
    return <p className="home-slot-copy">{yes} set to mow · {unmowed} unmowed</p>;
  }
  if (id === "owe-mow") {
    const owed = lots.filter((lot) => lot.noMow === "Owe-Mow" || lot.noMow === "Owe" || /^no-owe$/i.test(lot.noMow));
    return <p className="home-slot-copy">{owed.length} Owe-Mow{owed.length ? ` · ${owed.slice(0, 4).map((lot) => lot.lot).join(", ")}` : ""}</p>;
  }
  if (id === "business") {
    const tasks = readJson<{ status?: string; title?: string }[]>("magnolia-business-tasks", []);
    const open = tasks.filter((task) => task.status !== "Completed");
    return <p className="home-slot-copy">{open.length} open tasks{open[0]?.title ? ` · ${open[0].title}` : ""}</p>;
  }
  if (id === "heat") {
    const sum = lots.filter((lot) => lot.status === "Occupied").reduce((total, lot) => total + (Number((lot.rent ?? "").replace(/[$,\s]/g, "")) || 0), 0);
    return <p className="home-slot-copy">${sum.toLocaleString()} monthly rent</p>;
  }
  if (id === "work") {
    const open = lots.reduce((total, lot) => total + (lot.maintLog ?? []).filter((job) => job.done !== "Yes").length, 0);
    return <p className="home-slot-copy">{open} open work orders</p>;
  }
  if (id.startsWith("inv-")) {
    const title = CHOICES.find((choice) => choice.id === id)?.title ?? "";
    const section = title === "Handyman supplies" ? "Handyman" : title === "Mowing supplies" ? "Mowing" : title;
    const items = stock[section] ?? [];
    const inStock = items.filter((item) => item.inStock || item.qty?.trim()).length;
    return <p className="home-slot-copy">{inStock} of {items.length || "—"} in stock</p>;
  }
  if (id === "plant-pumps") return <p className="home-slot-copy">Pump 1 {plant.pump1 === false ? "off" : "on"} · Pump 2 {plant.pump2 === false ? "off" : "on"}</p>;
  if (id === "plant-samples") {
    const samples = Array.isArray(plant.samples) ? plant.samples : [];
    return <p className="home-slot-copy">{samples.length} samples logged</p>;
  }
  if (id === "plant-chlorine") return <p className="home-slot-copy">Chlorine pump {plant.chlorinePump === false ? "off" : "on"}</p>;
  if (id === "plant-weather") return <WeatherLine />;
  if (id === "plant-camera") return <p className="home-slot-copy">{plant.cameraLink ? "Camera link saved" : "No camera link yet"}</p>;
  if (id === "plant-report") {
    const reports = Array.isArray(plant.reports) ? (plant.reports as { date?: string }[]) : [];
    return <p className="home-slot-copy">{reports[0]?.date ? `Last report ${reports[0].date}` : "No reports yet"}</p>;
  }
  if (id === "plant-generator") return <p className="home-slot-copy">Generator {plant.generatorOn ? "on" : "off"}{plant.generatorLast ? ` · tested ${String(plant.generatorLast)}` : ""}</p>;
  if (id === "plant-clog") {
    const clogs = Array.isArray(plant.clogs) ? (plant.clogs as { date?: string; note?: string }[]) : [];
    return <p className="home-slot-copy">{clogs[0] ? `${clogs[0].note ?? "Clog"} · ${clogs[0].date}` : "No clogs yet"}</p>;
  }
  if (id === "vendors") {
    const vendors = readJson<{ liability?: { uploaded?: string; fileName?: string }; license?: { uploaded?: string; fileName?: string }; workersComp?: { uploaded?: string; fileName?: string } }[]>("magnolia-vendors", []);
    const missing = vendors.reduce((total, vendor) => total + [vendor.liability, vendor.license, vendor.workersComp].filter((doc) => !doc?.uploaded && !doc?.fileName).length, 0);
    return <p className="home-slot-copy">{missing} missing documents</p>;
  }
  if (id === "register") {
    const occupied = lots.filter((lot) => lot.status === "Occupied").length;
    const empty = lots.filter((lot) => lot.status === "Empty").length;
    return <p className="home-slot-copy">{occupied} occupied · {empty} empty</p>;
  }
  if (id === "audit") {
    const rows = readJson<{ action?: string; detail?: string }[]>("magnolia-audit", []);
    return <p className="home-slot-copy">{rows[0] ? `${rows[0].action}: ${rows[0].detail}` : "No audit entries yet"}</p>;
  }
  return null;
}

function money(value?: string) {
  const n = Number(String(value ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function plusDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dayStamp(date);
}

function withinWeek(value?: string) {
  const day = parseDay(value);
  if (!day) return false;
  return day <= plusDays(7);
}

function rentOf(lot: Lot) {
  return money(lot.rent) || money(lot.lotRent) + money(lot.homeRent);
}

function violationCount(lot: Lot) {
  const notes = (lot.notices ?? []).filter((note) => /violation|noise|lawn|guest|notice/i.test(`${note.kind} ${note.note ?? ""}`)).length;
  return (lot.violations?.trim() ? lot.violations.split(/[;\n]/).filter((part) => part.trim()).length : 0) + notes;
}

function DropList({ label, rows }: { label: string; rows: { key: string; text: string; tone?: string }[] }) {
  const shown = rows.slice(0, 5);
  const line = (row: { key: string; text: string; tone?: string }) => {
    const lot = row.text.match(/^Lot\s+(\S+)\s*·\s*(.*)$/);
    const body = lot ? lot[2] : row.text;
    const parts = body.split(" · ");
    const last = parts[parts.length - 1] ?? "";
    const moneyBit = /^\$[\d,]+$/.test(last) ? parts.pop() : "";
    const countBit = /^\d+$/.test(last) && parts.length > 1 ? parts.pop() : "";
    return (
      <div key={row.key} className={row.tone ? `w-row ${row.tone}` : "w-row"}>
        {lot ? <b className="w-lot">{lot[1]}</b> : null}
        <div>
          <strong>{parts[0]}</strong>
          {parts.slice(1).length ? <span>{parts.slice(1).join(" · ")}</span> : null}
        </div>
        {moneyBit ? <em className="w-money">{moneyBit}</em> : null}
        {countBit ? <em className="w-count">{countBit}</em> : null}
      </div>
    );
  };
  return (
    <div className="w-list">
      {shown.map(line)}
      {rows.length > 5 ? (
        <details>
          <summary>{label}</summary>
          {rows.slice(5).map(line)}
        </details>
      ) : rows.length ? null : <p className="w-empty">None right now.</p>}
    </div>
  );
}

function WidgetBody({ id, lots, onOpen }: { id: string; lots: Lot[]; onOpen: (id: string) => void }) {
  const [moneyMap, setMoneyMap] = useState(false);
  const [violationSort, setViolationSort] = useState<"count" | "type">("count");
  const today = dayStamp();
  const week = plusDays(7);
  const occupied = lots.filter((lot) => lot.status === "Occupied");
  const late = lots.filter((lot) => lot.lateRent?.trim() || lot.status === "Eviction");
  const monthly = occupied.reduce((sum, lot) => sum + rentOf(lot), 0);
  const due = buildTodo(lots).filter((item) => item.date && item.date <= week);
  const maint = lots.flatMap((lot) => {
    const rows: string[] = [];
    if (withinWeek(lot.acCleaning)) rows.push(`Lot ${lot.lot} · AC cleaning ${lot.acCleaning}`);
    if (withinWeek(lot.acFilter)) rows.push(`Lot ${lot.lot} · filter ${lot.acFilter}`);
    if (withinWeek(lot.acService)) rows.push(`Lot ${lot.lot} · AC service ${lot.acService}`);
    if (withinWeek(lot.washDate)) rows.push(`Lot ${lot.lot} · wash ${lot.washDate}`);
    for (const job of lot.maintLog ?? []) {
      if (job.done === "Yes") continue;
      if (!job.date || withinWeek(job.date)) rows.push(`Lot ${lot.lot} · ${job.note || "Work order"}`);
    }
    return rows;
  });
  const bills = readJson<{ name?: string; due?: string; amount?: string }[]>("magnolia-park-bills", []).filter((bill) => bill.due && parseDay(bill.due) && parseDay(bill.due) <= week);
  const priorities = useMemo(() => {
    const rows = lots.flatMap((lot) => {
      const items: { key: string; text: string; score: number; page: string }[] = [];
      if (lot.status === "Eviction") items.push({ key: `${lot.id}-evict`, text: `Lot ${lot.lot} eviction`, score: 100, page: "map" });
      if (lot.lateRent?.trim()) items.push({ key: `${lot.id}-late`, text: `Lot ${lot.lot} late rent`, score: 80, page: "map" });
      if (/^leak$/i.test(lot.maintenance ?? "")) items.push({ key: `${lot.id}-leak`, text: `Lot ${lot.lot} leak`, score: 70, page: "handyman" });
      const openJobs = (lot.maintLog ?? []).filter((job) => job.done !== "Yes").length;
      if (openJobs) items.push({ key: `${lot.id}-work`, text: `Lot ${lot.lot} · ${openJobs} work orders`, score: 40, page: "handyman" });
      return items;
    });
    return rows.sort((a, b) => b.score - a.score);
  }, [lots]);
  const guests = lots.flatMap((lot) => (lot.guests ?? []).map((guest, index) => ({ guest, lot, index })));
  const unregistered = guests.filter((row) => !row.guest.card?.name && !row.guest.card?.data);
  const registered = guests.filter((row) => row.guest.card?.name || row.guest.card?.data);
  const arrivals = guests.filter((row) => row.guest.arrival && row.guest.arrival >= today);
  const violations = lots
    .map((lot) => ({ lot, count: violationCount(lot), type: (lot.notices?.[0]?.kind || lot.violations || "Violation").split(/[,\n]/)[0].trim() }))
    .filter((row) => row.count > 0)
    .sort((a, b) => violationSort === "type" ? a.type.localeCompare(b.type) || b.count - a.count : b.count - a.count);
  const ranked = occupied
    .map((lot) => ({ lot, rent: rentOf(lot), bad: violationCount(lot) + (lot.lateRent?.trim() ? 2 : 0) + (lot.status === "Eviction" ? 4 : 0), yearly: rentOf(lot) * 12 }))
    .filter((row) => row.lot.name.trim())
    .sort((a, b) => b.rent - b.bad * 150 - (a.rent - a.bad * 150));
  const heat = Object.fromEntries(lots.map((lot) => {
    const rent = rentOf(lot);
    const fill = lot.status === "Empty" ? "#d5d5d5" : rent >= 800 ? "#1b6b45" : rent >= 500 ? "#7dcea0" : "#dce8da";
    return [lot.id, { fill, ink: "#1c1916", value: rent ? `$${rent}` : "" }];
  }));
  return (
    <>
      {id === "w-month" ? (
        <div className="w-stats">
          <div className="w-stat"><b className="is-occupied">{occupied.length}</b><span>Occupied</span></div>
          <div className="w-stat"><b className="is-empty">{lots.filter((lot) => lot.status === "Empty").length}</b><span>Empty</span></div>
          <div className="w-stat"><b className={late.length ? "is-late" : "is-paid"}>${monthly.toLocaleString()}</b><span>This month</span></div>
          <div className="w-stat"><b className={late.length ? "is-late" : "is-paid"}>${(monthly * 12).toLocaleString()}</b><span>This year</span></div>
          <div className="w-stat"><b className="is-late">{late.length}</b><span>Late or eviction</span></div>
        </div>
      ) : null}
      {id === "w-due" ? <DropList label="Show all" rows={due.map((item) => ({ key: item.id, text: `Lot ${item.lot} · ${item.text || item.notes}` }))} /> : null}
      {id === "w-maint" ? <DropList label="Show all" rows={maint.map((text, index) => ({ key: String(index), text }))} /> : null}
      {id === "w-bills" ? <DropList label="Show all" rows={bills.map((bill, index) => ({ key: String(index), text: `${bill.name || "Bill"} · ${bill.due}${bill.amount ? ` · $${money(bill.amount)}` : ""}` }))} /> : null}
      {id === "w-priority" ? (
        priorities.length ? (
          <div className="w-list">
            {priorities.slice(0, 5).map((row, index) => (
              <button key={row.key} type="button" className="w-row w-link" onClick={() => onOpen(row.page)}>
                <b className="w-rank">{index + 1}</b>
                <strong>{row.text}</strong>
              </button>
            ))}
            {priorities.length > 5 ? (
              <details>
                <summary>Show all</summary>
                {priorities.slice(5).map((row, index) => (
                  <button key={row.key} type="button" className="w-row w-link" onClick={() => onOpen(row.page)}>
                    <b className="w-rank">{index + 6}</b>
                    <strong>{row.text}</strong>
                  </button>
                ))}
              </details>
            ) : null}
          </div>
        ) : <p className="w-empty">None right now.</p>
      ) : null}
      {id === "w-guests" ? (
        <div className="w-list">
          {unregistered.map((row) => (
            <div key={`${row.lot.id}-${row.index}`} className="w-row is-alert">
              <b className="w-lot">{row.lot.lot}</b>
              <div><strong>{guestLabel(row.guest)}</strong><span className="w-pill">Unregistered</span></div>
            </div>
          ))}
          {registered.map((row) => (
            <div key={`${row.lot.id}-r-${row.index}`} className="w-row">
              <b className="w-lot">{row.lot.lot}</b>
              <div><strong>{guestLabel(row.guest)}</strong><span>Registered</span></div>
            </div>
          ))}
          <p className="w-kicker">Arriving</p>
          {arrivals.length ? arrivals.map((row) => <div key={`${row.lot.id}-a-${row.index}`} className="w-row"><strong>Lot {row.lot.lot}</strong><span>{row.guest.arrival}{row.guest.departure ? ` to ${row.guest.departure}` : ""}</span></div>) : <p className="w-empty">No arrivals on the books.</p>}
          {guests.length ? null : <p className="w-empty">No guests on file.</p>}
        </div>
      ) : null}
      {id === "w-violations" ? (
        <>
          <select value={violationSort} onChange={(event) => setViolationSort(event.target.value as "count" | "type")}>
            <option value="count">Most first</option>
            <option value="type">By type</option>
          </select>
          <DropList label="Show all" rows={violations.map((row) => ({ key: row.lot.id, text: `Lot ${row.lot.lot} · ${row.type} · ${row.count}` }))} />
        </>
      ) : null}
      {id === "w-weather" ? <WeatherCard /> : null}
      {id === "w-map" ? (
        <>
          <button type="button" className="business-secondary" onClick={() => setMoneyMap((on) => !on)}>{moneyMap ? "Financial" : "Regular"}</button>
          <button type="button" className="home-minimap" onClick={() => onOpen(moneyMap ? "heat" : "map")}>
            <PlatMap sheet={1} query="" filter="all" selected={null} lots={lots} heat={moneyMap ? heat : undefined} onSelect={() => onOpen(moneyMap ? "heat" : "map")} />
          </button>
        </>
      ) : null}
      {id === "w-tenants" ? (
        <div className="w-list">
          <p className="w-kicker">Top</p>
          {ranked[0] ? <div className="w-row"><strong>{displayName(ranked[0].lot) || `Lot ${ranked[0].lot.lot}`}</strong><span>${ranked[0].rent}/mo · ${ranked[0].yearly}/yr · {ranked[0].bad} marks</span></div> : <p className="w-empty">None</p>}
          {ranked.length > 1 ? <DropList label="Show all" rows={ranked.slice(1, 8).map((row) => ({ key: row.lot.id, text: `${displayName(row.lot) || "Lot " + row.lot.lot} · $${row.rent}/mo · $${row.yearly}/yr · ${row.bad} marks` }))} /> : null}
          <p className="w-kicker">Lowest</p>
          <p className="w-row"><strong>{ranked.length ? displayName(ranked[ranked.length - 1].lot) : "None"}</strong>{ranked.length ? <span>${ranked[ranked.length - 1].rent}/mo · {ranked[ranked.length - 1].bad} marks</span> : null}</p>
        </div>
      ) : null}
    </>
  );
}

function guestLabel(guest: Guest) {
  return [guest.name || "Guest", guest.arrival && guest.arrival >= dayStamp() ? `in ${guest.arrival}` : "", guest.departure ? `out ${guest.departure}` : ""].filter(Boolean).join(" · ");
}

function WeatherCard() {
  const [skyNow, setSky] = useState<{ name: string; wind: string; rain: string; storm: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stop = false;
    void fetch("https://api.open-meteo.com/v1/forecast?latitude=28.6292&longitude=-81.4418&current=temperature_2m,weather_code,wind_speed_10m&daily=precipitation_sum,wind_speed_10m_max,weather_code&precipitation_unit=inch&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=3")
      .then((res) => res.json())
      .then((data) => {
        if (stop) return;
        const rain = Number(data?.daily?.precipitation_sum?.[0]);
        const wind = Number(data?.current?.wind_speed_10m);
        const gust = Number(data?.daily?.wind_speed_10m_max?.[0]);
        const code = Number(data?.current?.weather_code);
        const storm = (Number.isFinite(rain) && rain >= 0.5) || (Number.isFinite(gust) && gust >= 25);
        setSky({
          name: sky(code),
          wind: Number.isFinite(wind) ? `${Math.round(wind)} mph` : "—",
          rain: Number.isFinite(rain) ? `${rain.toFixed(2)} in` : "—",
          storm: storm ? "Watch" : "None",
        });
      })
      .catch(() => { if (!stop) setFailed(true); });
    return () => { stop = true; };
  }, []);
  if (failed) return <p className="w-empty">Weather unavailable</p>;
  if (!skyNow) return <p className="w-empty">Loading weather…</p>;
  return (
    <div className="w-stats">
      <div className="w-stat"><b>{skyNow.name}</b><span>Now</span></div>
      <div className="w-stat"><b>{skyNow.wind}</b><span>Wind</span></div>
      <div className="w-stat"><b>{skyNow.rain}</b><span>Rain</span></div>
      <div className="w-stat"><b>{skyNow.storm}</b><span>Storms</span></div>
    </div>
  );
}

function sky(code: number) {
  if (code === 0) return "Clear";
  if (code <= 3) return "Cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code >= 95) return "Thunderstorm";
  return "Mixed";
}

function WeatherLine() {
  const [text, setText] = useState("Loading weather…");
  useEffect(() => {
    let stop = false;
    void fetch("https://api.open-meteo.com/v1/forecast?latitude=28.6292&longitude=-81.4418&current=wind_speed_10m&daily=precipitation_sum&precipitation_unit=inch&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=1")
      .then((res) => res.json())
      .then((data) => {
        if (stop) return;
        const rain = Number(data?.daily?.precipitation_sum?.[0]);
        const wind = Number(data?.current?.wind_speed_10m);
        setText(`${Number.isFinite(rain) ? rain.toFixed(2) : "—"} in rain · ${Number.isFinite(wind) ? Math.round(wind) : "—"} mph wind`);
      })
      .catch(() => { if (!stop) setText("Weather unavailable"); });
    return () => { stop = true; };
  }, []);
  return <p className="home-slot-copy">{text}</p>;
}
