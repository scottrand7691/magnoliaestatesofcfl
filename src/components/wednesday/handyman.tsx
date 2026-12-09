import { useEffect, useMemo, useRef, useState } from "react";
import { dayStamp, type Lot, type MaintJob } from "@/data/lots";
import { markStoreChanged } from "@/data/store-sync";

type Job = { id: string; lot: string; lotId?: string; category: string; note: string; priority: "Low" | "Medium" | "High"; status: "Open" | "In progress" | "Done"; photo?: string; auto?: boolean };
const EXTRA_KEY = "magnolia-work-orders";

function loadExtra(): Job[] {
  try {
    const raw = JSON.parse(localStorage.getItem(EXTRA_KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter((item) => item && typeof item === "object") as Job[] : [];
  } catch {
    return [];
  }
}

function due(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return new Date(`${value}T00:00:00`).getTime() <= Date.now() + 14 * 86400000;
}

export function HandymanBoard({ lots, onOpen, onSave }: { lots: Lot[]; onOpen?: (id: string) => void; onSave?: (next: Lot) => void }) {
  const [extra, setExtra] = useState<Job[]>(() => (typeof window === "undefined" ? [] : loadExtra()));
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [lotId, setLotId] = useState("");
  const [photo, setPhoto] = useState("");
  const extraReady = useRef(false);
  useEffect(() => {
    try { localStorage.setItem(EXTRA_KEY, JSON.stringify(extra)); } catch { /* the lot copy is the hard copy */ }
    if (!extraReady.current) {
      extraReady.current = true;
      return;
    }
    markStoreChanged();
  }, [extra]);
  const auto = useMemo<Job[]>(() => lots.flatMap((lot) => {
    const rows: Job[] = [];
    if (due(lot.acCleaning)) rows.push({ id: `${lot.id}-clean`, lot: lot.lot, lotId: lot.id, category: "AC cleaning", note: `Due ${lot.acCleaning}`, priority: "Low", status: "Open", auto: true });
    if (due(lot.acFilter)) rows.push({ id: `${lot.id}-filter`, lot: lot.lot, lotId: lot.id, category: "Change filter", note: `Due ${lot.acFilter}`, priority: "Low", status: "Open", auto: true });
    if (due(lot.acService)) rows.push({ id: `${lot.id}-service`, lot: lot.lot, lotId: lot.id, category: "AC service", note: `Due ${lot.acService}`, priority: "Low", status: "Open", auto: true });
    return rows;
  }), [lots]);
  const fromLots = useMemo<Job[]>(() => lots.flatMap((lot) => (lot.maintLog ?? []).filter((job) => job.done !== "Yes").map((job) => ({
    id: job.id,
    lot: lot.lot,
    lotId: lot.id,
    category: "Work order",
    note: job.note || "Open job",
    priority: "Medium" as const,
    status: "Open" as const,
    photo: job.photo,
  }))), [lots]);
  const savedIds = new Set(fromLots.map((job) => job.id));
  const jobs = [...extra.filter((job) => job.status !== "Done" && !savedIds.has(job.id)), ...fromLots, ...auto];
  const groups = ["Work order", "AC cleaning", "Change filter", "AC service", "General"];
  function add() {
    if (!note.trim() && !photo) return;
    const picked = lots.find((item) => item.id === lotId);
    const id = crypto.randomUUID();
    const body = note.trim() || "Photo";
    const job: Job = { id, lot: picked?.lot ?? "", lotId, category: "Work order", note: body, priority: "Medium", status: "Open", photo };
    setExtra((current) => [job, ...current]);
    if (picked && onSave) {
      const entry: MaintJob = { id, date: dayStamp(), note: body, done: "", photo };
      onSave({ ...picked, maintLog: [entry, ...(picked.maintLog ?? [])] });
    }
    setNote("");
    setPhoto("");
    setOpen(false);
  }
  return (
    <div className="handyman-board">
      <header className="home-head">
        <div>
          <p className="eyebrow">MAINTENANCE</p>
          <h2>Work orders</h2>
        </div>
        <button type="button" className="business-primary" onClick={() => setOpen(true)}>Add</button>
      </header>
      {groups.map((group) => {
        const rows = jobs.filter((job) => job.category === group);
        if (!rows.length) return null;
        return (
          <section key={group}>
            <h3>{group}</h3>
            <ul className="plant-log">
              {rows.map((job) => (
                <li key={job.id}>
                  <b>{job.lotId ? <button type="button" className="mini" onClick={() => onOpen?.(job.lotId!)}>Lot {job.lot}</button> : `Lot ${job.lot || "—"}`}</b>
                  <span>{job.note}</span>
                  <small>{job.priority}{job.auto ? " · timer" : ""}</small>
                  {job.photo ? <img src={job.photo} alt="" style={{ maxWidth: 120, display: "block" }} /> : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {open ? (
        <div className="notice-pop" role="presentation" onClick={() => setOpen(false)}>
          <div className="notice-card" role="dialog" aria-label="Add work order" onClick={(e) => e.stopPropagation()}>
            <p className="pet-title">Add work order</p>
            <label className="wiring-field">
              <span>Lot</span>
              <select className="mow-select" value={lotId} onChange={(e) => setLotId(e.target.value)}>
                <option value="">Choose a lot</option>
                {lots.map((item) => <option key={item.id} value={item.id}>Lot {item.lot} · {item.address} {item.street}</option>)}
              </select>
            </label>
            <label className="wiring-field">
              <span>Note</span>
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <label className="wiring-field">
              <span>Photo</span>
              <input type="file" accept="image/*" onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setPhoto(String(reader.result || ""));
                reader.readAsDataURL(file);
              }} />
            </label>
            {photo ? <img src={photo} alt="" style={{ maxWidth: 160 }} /> : null}
            <div className="notice-actions">
              <button className="business-primary" type="button" onClick={add}>Add</button>
              <button className="filter" type="button" onClick={() => setOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
