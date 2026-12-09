import { useEffect, useRef, useState } from "react";
import { PlatMap } from "@/components/plat-maps";
import { readMaster, saveBoard } from "@/data/master.functions";
import { markStoreChanged } from "@/data/store-sync";
import type { BusinessTask } from "@/data/business.functions";
import type { Lot } from "@/data/lots";

type RegisterBook = { saved?: string; lots?: Lot[]; bills?: unknown[]; mowings?: unknown[]; board?: unknown[]; store?: Record<string, string> };

async function readRegister(): Promise<RegisterBook | null> {
  try {
    const book = (await readMaster()) as RegisterBook | null;
    return book?.lots?.length ? book : null;
  } catch {
    return null;
  }
}

export type BoardNote = { id: string; kind: "message" | "sticky" | "reminder" | "pin"; text: string; when: string; color: string; x?: number; y?: number; pin?: string };

export const BOARD_KEY = "magnolia-meeting-board";
const HOA_BOARD_KEY = "magnolia-hoa-board";
const TASK_STICKY_KEY = "magnolia-task-stickies";
const DISMISSED_STICKY_KEY = "magnolia-dismissed-stickies";
type TaskSticky = { id: string; text: string; color: string };

function loadDismissedStickies(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(DISMISSED_STICKY_KEY) ?? "[]") as unknown;
    return new Set(Array.isArray(raw) ? raw.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function dismissSticky(id: string) {
  const next = loadDismissedStickies();
  next.add(id);
  localStorage.setItem(DISMISSED_STICKY_KEY, JSON.stringify([...next]));
  markStoreChanged();
}

function loadTaskStickies(): Record<string, TaskSticky[]> {
  try {
    const raw = JSON.parse(localStorage.getItem(TASK_STICKY_KEY) ?? "{}") as Record<string, TaskSticky[]>;
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function writeTaskSticky(taskId: string, sticky: TaskSticky) {
  const all = loadTaskStickies();
  const list = Array.isArray(all[taskId]) ? all[taskId] : [];
  if (!list.some((item) => item.id === sticky.id)) all[taskId] = [...list, sticky];
  localStorage.setItem(TASK_STICKY_KEY, JSON.stringify(all));
  markStoreChanged();
}

function eraseTaskSticky(id: string) {
  const all = loadTaskStickies();
  for (const key of Object.keys(all)) all[key] = (all[key] ?? []).filter((item) => item.id !== id);
  localStorage.setItem(TASK_STICKY_KEY, JSON.stringify(all));
  markStoreChanged();
}
const STICKY_COLORS = ["#f08200", "#c6f000", "#46a0ff", "#ff4040", "#ffe628"];
const STICKY_SOLID: Record<string, string> = {
  "rgba(240, 130, 0, 0.76)": "#f08200",
  "rgba(170, 255, 0, 0.7)": "#c6f000",
  "rgba(70, 160, 255, 0.62)": "#46a0ff",
  "rgba(255, 64, 64, 0.55)": "#ff4040",
  "rgba(255, 230, 40, 0.75)": "#ffe628",
};
function solidSticky(color?: string) {
  if (!color) return "#ffe628";
  return STICKY_SOLID[color] ?? color;
}
const MESSAGE_INK: Record<string, string> = {
  "rgba(240, 130, 0, 0.76)": "#9a3e00",
  "rgba(170, 255, 0, 0.7)": "#2f5c00",
  "rgba(70, 160, 255, 0.62)": "#0d47a1",
  "rgba(255, 64, 64, 0.55)": "#9b1c1c",
  "rgba(255, 230, 40, 0.75)": "#6b4e00",
  "#f08200": "#9a3e00",
  "#c6f000": "#2f5c00",
  "#46a0ff": "#0d47a1",
  "#ff4040": "#9b1c1c",
  "#ffe628": "#6b4e00",
};


function messageStamp(note: { id: string; when?: string }) {
  const raw = note.when || (note.id.startsWith("board-") ? note.id.slice(6) : "");
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function messageInk(color: string) {
  return MESSAGE_INK[color] || (/^#|^rgb/.test(color) ? color : "#111");
}

export function postResidentBroadcast(title: string, message: string) {
  const note: BoardNote = {
    id: `alert-${Date.now()}`,
    kind: "message",
    text: `EMERGENCY: ${title}. ${message}`.trim(),
    when: new Date().toISOString(),
    color: "#9f1d16",
  };
  try {
    const saved = loadBoard(HOA_BOARD_KEY).filter((item) => item.text !== note.text);
    localStorage.setItem(HOA_BOARD_KEY, JSON.stringify([note, ...saved]));
    markStoreChanged();
  } catch {
    /* the email or text still opens */
  }
}

export function loadBoard(key = BOARD_KEY): BoardNote[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "[]") as BoardNote[];
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => item && typeof item.text === "string" && (item.kind === "message" || item.kind === "sticky" || item.kind === "reminder" || item.kind === "pin"));
  } catch {
    return [];
  }
}

function PinMarks({ notes, pin, open, onOpen, onRemove }: { notes: BoardNote[]; pin: string; open: string; onOpen: (id: string) => void; onRemove: (id: string) => void }) {
  const pins = notes.filter((note) => note.kind === "pin" && note.pin === pin);
  if (!pins.length) return null;
  return (
    <span className="pin-marks">
      {pins.map((item) => (
        <span className="pin-wrap" key={item.id}>
          <button type="button" className="pin-mark" style={{ background: item.color || "#ffe56a" }} aria-label="Open sticky note" onClick={(event) => { event.stopPropagation(); onOpen(open === item.id ? "" : item.id); }} />
          {open === item.id ? (
            <span className="pin-pop" role="note">
              {item.text}
              <button type="button" aria-label="Remove sticky" onClick={() => onRemove(item.id)}>×</button>
            </span>
          ) : null}
        </span>
      ))}
    </span>
  );
}

function taskStickyNotes(task: BusinessTask): BoardNote[] {
  const found: BoardNote[] = [];
  for (const match of task.notes.matchAll(/\[\[sticky:([^|\]]+)\|([^\]]+)\]\]([^\n]*)/g)) {
    found.push({ id: match[2], kind: "pin", text: match[3], when: "", color: match[1], pin: `task:${task.id}` });
  }
  return found;
}

function dropTarget(nodes: Element[]) {
  for (const node of nodes) {
    const el = node as HTMLElement;
    if (el.closest?.(".is-dragging")) continue;
    const task = el.closest?.("[data-task-id]") as HTMLElement | null;
    if (task?.dataset.taskId) return `task:${task.dataset.taskId}`;
    const todo = el.closest?.("[data-todo-id]") as HTMLElement | null;
    if (todo?.dataset.todoId) return `todo:${todo.dataset.todoId}`;
    const day = el.closest?.("[data-date]") as HTMLElement | null;
    if (day?.dataset.date) return `date:${day.dataset.date}`;
    const message = el.closest?.("[data-message-id]") as HTMLElement | null;
    if (message?.dataset.messageId) return `message:${message.dataset.messageId}`;
    const lot = el.closest?.("[data-lot-id]") as HTMLElement | null;
    if (lot?.dataset.lotId) return `lot:${lot.dataset.lotId}`;
    const board = el.closest?.("[data-board]") as HTMLElement | null;
    if (board?.dataset.board) return `board:${board.dataset.board}`;
  }
  return "";
}

function hitTarget(x: number, y: number, ignore: Element | null) {
  const nodes = document.elementsFromPoint(x, y).filter((node) => !ignore || (node !== ignore && !ignore.contains(node)));
  return dropTarget(nodes);
}

function stickySpot(note: BoardNote, index: number) {
  return {
    x: typeof note.x === "number" ? note.x : (index % 4) * 176 + 12,
    y: typeof note.y === "number" ? note.y : Math.floor(index / 4) * 140 + 12,
  };
}

export function MeetingBoard({ lots, onOpen, onSave, resident = false }: { lots: Lot[]; onOpen: (id: string) => void; onSave: (lot: Lot) => void; resident?: boolean }) {
  const boardKey = resident ? HOA_BOARD_KEY : BOARD_KEY;
  const [notes, setNotes] = useState<BoardNote[]>(() => (typeof window === "undefined" ? [] : loadBoard(boardKey)));
  const [text, setText] = useState("");
  const [stickyText, setStickyText] = useState("");
  const [stickyColor, setStickyColor] = useState(STICKY_COLORS[4]);
  const [messageColor, setMessageColor] = useState("#111");
  const [colorOpen, setColorOpen] = useState(false);
  const [messageColorOpen, setMessageColorOpen] = useState(false);
  const [boardBox, setBoardBox] = useState<{ w: number; h: number } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = JSON.parse(localStorage.getItem("magnolia-resize-board") ?? "") as { w?: number; h?: number };
      if (saved.w && saved.h) return { w: saved.w, h: saved.h };
    } catch { /* start at the even split */ }
    return null;
  });
  const composeDrag = useRef<{ dx: number; dy: number; x: number; y: number; w: number; sx: number; sy: number; live: boolean; startPin: string } | null>(null);
  const [when, setWhen] = useState("");
  const [ready, setReady] = useState(false);
  const [biz, setBiz] = useState<BusinessTask[]>([]);
  const [bills, setBills] = useState<ParkBill[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; x: number; y: number; homeX: number; homeY: number; startPin: string } | null>(null);
  const [dragging, setDragging] = useState("");
  const [dropHint, setDropHint] = useState("");
  const [openPin, setOpenPin] = useState("");
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [mapMode, setMapMode] = useState<"financial" | "main">("financial");
  const [dragTick, setDragTick] = useState(0);
  useEffect(() => {
    if (resident) {
      setReady(true);
      return;
    }
    let active = true;
    void readRegister()
      .then((book) => {
        if (!active) return;
        const saved = Array.isArray(book?.board) ? (book.board as BoardNote[]) : [];
        if (saved.length) {
          setNotes((current) => {
            const gone = loadDismissedStickies();
            const map = new Map<string, BoardNote>();
            for (const item of saved) if (item && typeof item.text === "string" && !gone.has(item.id)) map.set(item.id, item);
            for (const item of current) if (item && typeof item.text === "string" && !gone.has(item.id)) map.set(item.id, item);
            return [...map.values()];
          });
        }
        if (Array.isArray(book?.bills)) setBills(book.bills.filter((item) => item && typeof (item as ParkBill).name === "string") as ParkBill[]);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    void listBusinessTasks()
      .then((rows) => {
        if (active) setBiz(rows);
      })
      .catch(() => {});
    try {
      const local = JSON.parse(localStorage.getItem(BILLS_KEY) ?? "[]") as ParkBill[];
      if (Array.isArray(local)) setBills(local.filter((item) => item && typeof item.name === "string"));
    } catch {
      /* the calendar still shows tasks */
    }
    return () => {
      active = false;
    };
  }, [resident]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(boardKey, JSON.stringify(notes));
      markStoreChanged();
    } catch {
      /* the notes stay on screen */
    }
    if (resident) return;
    const timer = window.setTimeout(() => {
      void saveBoard({ data: { board: notes } }).catch(() => {});
    }, 400);
    return () => window.clearTimeout(timer);
  }, [notes, ready, resident, boardKey]);
  useEffect(() => {
    const root = frameRef.current;
    if (!root) return;
    const boxes = [...root.querySelectorAll<HTMLElement>("[data-resize]")];
    for (const el of boxes) {
      try {
        const saved = JSON.parse(localStorage.getItem("magnolia-resize-" + el.dataset.resize) ?? "") as { w?: number; h?: number };
        if (saved.w && el.dataset.resize !== "tasks" && el.dataset.resize !== "todo" && el.dataset.resize !== "calendar" && el.dataset.resize !== "finance" && el.dataset.resize !== "messages") el.style.width = `${saved.w}px`;
        if (saved.h && el.dataset.resize !== "tasks" && el.dataset.resize !== "todo" && el.dataset.resize !== "calendar" && el.dataset.resize !== "finance") el.style.height = `${saved.h}px`;
      } catch {
        /* keep the starting size */
      }
    }
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        const id = el.dataset.resize;
        if (!id) continue;
        localStorage.setItem("magnolia-resize-" + id, JSON.stringify({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) }));
      }
    });
    boxes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!ready || resident) return;
    setNotes((current) => {
      const gone = loadDismissedStickies();
      const have = new Set(current.map((item) => item.id));
      const extra: BoardNote[] = [];
      for (const lot of lots) {
        for (const sticky of lot.stickies ?? []) {
          if (!have.has(sticky.id) && !gone.has(sticky.id)) extra.push({ id: sticky.id, kind: "pin", text: sticky.text, when: "", color: sticky.color, pin: `todo:${lot.id}` });
        }
      }
      for (const task of biz) {
        for (const sticky of taskStickyNotes(task)) {
          if (!have.has(sticky.id) && !gone.has(sticky.id)) extra.push(sticky);
        }
      }
      for (const [taskId, stickies] of Object.entries(loadTaskStickies())) {
        for (const sticky of stickies) {
          if (!have.has(sticky.id) && !gone.has(sticky.id)) extra.push({ id: sticky.id, kind: "pin", text: sticky.text, when: "", color: sticky.color, pin: `task:${taskId}` });
        }
      }
      const kept = current.filter((item) => !gone.has(item.id));
      return extra.length || kept.length !== current.length ? [...extra, ...kept] : current;
    });
  }, [lots, biz, ready]);
  function add(kind: BoardNote["kind"]) {
    const body = text.trim();
    if (!body || (kind === "reminder" && !when)) return;
    setNotes((current) => {
      const stickiesNow = current.filter((item) => item.kind === "sticky").length;
      return [{ id: `board-${Date.now()}`, kind, text: body, when: kind === "reminder" ? when : new Date().toISOString(), color: kind === "message" ? messageColor : STICKY_COLORS[current.length % STICKY_COLORS.length], x: kind === "sticky" ? 12 + (stickiesNow % 4) * 176 : undefined, y: kind === "sticky" ? 12 : undefined }, ...current];
    });
    setText("");
    if (kind === "reminder") setWhen("");
  }
  function boardPoint(x: number, y: number) {
    const host = frameRef.current?.querySelector<HTMLElement>("[data-board]");
    const rect = host?.getBoundingClientRect();
    return {
      x: Math.max(8, Math.round(x - (rect?.left ?? 0) + (host?.scrollLeft ?? 0))),
      y: Math.max(8, Math.round(y - (rect?.top ?? 0) + (host?.scrollTop ?? 0))),
    };
  }
  function pinCompose(pin: string) {
    const body = stickyText.trim();
    if (!body) return;
    const id = `pin-${Date.now()}`;
    const target = pin.startsWith("lot:") ? `todo:${pin.slice(4)}` : pin;
    setNotes((current) => [{ id, kind: "pin", text: body, when: "", color: stickyColor, pin: target }, ...current]);
    try {
      const saved = loadBoard(boardKey).filter((item) => item.id !== id);
      localStorage.setItem(boardKey, JSON.stringify([{ id, kind: "pin", text: body, when: "", color: stickyColor, pin: target }, ...saved]));
      markStoreChanged();
    } catch {
      /* the next render writes the board again */
    }
    setStickyText("");
    setOpenPin(id);
    rememberPin(id, body, stickyColor, target);
  }
  function rememberPin(id: string, body: string, color: string, target: string) {
    if (resident) return;
    const lotId = target.startsWith("todo:") ? target.slice(5) : target.startsWith("task:lot-note:") ? target.slice("task:lot-note:".length) : "";
    if (lotId) {
      const lot = lots.find((item) => item.id === lotId);
      if (lot) onSave({ ...lot, stickies: [...(lot.stickies ?? []), { id, text: body, color }] });
    }
    if (target.startsWith("task:")) {
      const taskId = target.slice(5);
      writeTaskSticky(taskId, { id, text: body, color });
      const task = biz.find((item) => item.id === taskId);
      if (task && !taskId.startsWith("lot-note:")) {
        const notesText = `${task.notes ? `${task.notes}\n` : ""}[[sticky:${color}|${id}]]${body}`;
        const next = { ...task, notes: notesText };
        setBiz((current) => current.map((item) => (item.id === taskId ? next : item)));
        void saveBusinessTask({ data: { task: next, action: "Updated" } })
          .then((saved) => setBiz((current) => current.map((item) => (item.id === saved.id ? saved : item))))
          .catch(() => {});
      }
    }
  }
  function forgetPin(id: string) {
    setNotes((current) => current.filter((item) => item.id !== id));
    eraseTaskSticky(id);
    const lot = lots.find((item) => item.stickies?.some((sticky) => sticky.id === id));
    if (lot) onSave({ ...lot, stickies: (lot.stickies ?? []).filter((sticky) => sticky.id !== id) });
    const task = biz.find((item) => item.notes.includes(`|${id}]]`));
    if (task) {
      const notesText = task.notes.split("\n").filter((line) => !line.includes(`|${id}]]`)).join("\n").trim();
      void saveBusinessTask({ data: { task: { ...task, notes: notesText }, action: "Updated" } })
        .then((saved) => setBiz((current) => current.map((item) => (item.id === saved.id ? saved : item))))
        .catch(() => {});
    }
  }
  const todos = useMemo(() => buildTodo(lots), [lots]);
  const business = useMemo(() => {
    const saved = new Set(biz.map((task) => task.id));
    return [...noteTasksFromLots(lots).filter((task) => !saved.has(task.id)), ...biz].filter((task) => task.status !== "Completed");
  }, [biz, lots]);
  const reminders = notes.filter((note) => note.kind === "reminder").sort((a, b) => a.when.localeCompare(b.when));
  const stickies = notes.filter((note) => note.kind === "sticky");
  const messages = notes.filter((note) => note.kind === "message");
  const emergencies = resident ? messages.filter((note) => note.text.startsWith("EMERGENCY:")) : [];
  const chat = resident ? messages.filter((note) => !note.text.startsWith("EMERGENCY:")) : messages;
  return (
    <div className="meeting-board" ref={frameRef}>
      {resident && emergencies.length ? (
        <section className="meeting-alert">
          <h3>Emergency</h3>
          <ul>
            {emergencies.map((note) => (
              <li key={note.id}>
                <p>{note.text.replace(/^EMERGENCY:\s*/, "")}</p>
                <small className="message-stamp">{messageStamp(note)}</small>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="meeting-main">
        <div className="meeting-tiles" style={boardBox ? { ["--board-w" as string]: `${boardBox.w}px`, ["--board-h" as string]: `${boardBox.h}px` } : undefined}>
          <section className={dropHint === "board:meeting" ? "meeting-tile bulletin-tile drop-ready" : "meeting-tile bulletin-tile"} data-board="meeting">
            <h2>{resident ? "HOA Meeting Board" : "Meeting Board"}</h2>
            <div className="meeting-compose">
              <div
                className={composeDrag.current?.live ? "compose-sticky-wrap is-dragging" : "compose-sticky-wrap"}
                style={composeDrag.current?.live ? { background: solidSticky(stickyColor), position: "fixed", left: composeDrag.current.x, top: composeDrag.current.y, width: composeDrag.current.w, zIndex: 80 } : { background: solidSticky(stickyColor) }}
                onPointerDown={(event) => {
                  const target = event.target as HTMLElement;
                  if (target.closest("button") || target.closest("textarea") || !stickyText.trim()) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  composeDrag.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, x: rect.left, y: rect.top, w: rect.width, sx: event.clientX, sy: event.clientY, live: false, startPin: "" };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  const active = composeDrag.current;
                  if (!active) return;
                  if (!active.live) {
                    if (Math.hypot(event.clientX - active.sx, event.clientY - active.sy) < 6) return;
                    active.live = true;
                    active.startPin = hitTarget(active.sx, active.sy, event.currentTarget);
                    (event.currentTarget.querySelector("textarea") as HTMLTextAreaElement | null)?.blur();
                  }
                  active.x = event.clientX - active.dx;
                  active.y = event.clientY - active.dy;
                  const hint = hitTarget(event.clientX, event.clientY, event.currentTarget);
                  setDropHint((current) => (current === hint ? current : hint));
                  setDragTick((tick) => tick + 1);
                }}
                onPointerUp={(event) => {
                  const active = composeDrag.current;
                  if (!active) return;
                  const pin = active.live ? hitTarget(event.clientX, event.clientY, event.currentTarget) : "";
                  const moved = Math.hypot(event.clientX - active.sx, event.clientY - active.sy);
                  const body = stickyText.trim();
                  composeDrag.current = null;
                  setDropHint("");
                  setDragTick((tick) => tick + 1);
                  if (!active.live) return;
                  if (pin.startsWith("board:") && moved > 24 && body) {
                    const spot = boardPoint(active.x, active.y);
                    setNotes((current) => [{ id: `board-${Date.now()}`, kind: "sticky", text: body, when: "", color: stickyColor, pin: "board:meeting", x: spot.x, y: spot.y }, ...current]);
                    setStickyText("");
                    return;
                  }
                  if (pin && pin !== active.startPin) {
                    pinCompose(pin);
                    return;
                  }
                  if (moved > 24 && body) {
                    setNotes((current) => [{ id: `board-${Date.now()}`, kind: "sticky", text: body, when: "", color: stickyColor, x: Math.round(active.x), y: Math.round(active.y) }, ...current]);
                    setStickyText("");
                  }
                }}
                onPointerCancel={() => {
                  composeDrag.current = null;
                  setDropHint("");
                  setDragTick((tick) => tick + 1);
                }}
              >
                <button type="button" className="sticky-color" style={{ background: stickyColor }} aria-label="Choose sticky color" aria-expanded={colorOpen} onMouseDown={(event) => event.preventDefault()} onClick={() => setColorOpen((open) => !open)} />
                {colorOpen ? (
                  <span className="sticky-colors">
                    {STICKY_COLORS.map((color) => (
                      <button key={color} type="button" style={{ background: color }} aria-label={`Sticky color ${color}`} onMouseDown={(event) => event.preventDefault()} onClick={() => { setStickyColor(color); setColorOpen(false); }} />
                    ))}
                  </span>
                ) : null}
                <textarea
                  className="compose-sticky"
                  rows={3}
                  value={stickyText}
                  placeholder="Sticky note"
                  onChange={(event) => setStickyText(event.target.value)}
                />
              </div>
            </div>
            {stickies.filter((note) => note.pin === "board:meeting").map((note) => {
              const live = drag.current?.id === note.id;
              const spot = live ? { x: drag.current!.x, y: drag.current!.y } : { x: note.x ?? 24, y: note.y ?? 72 };
              return (
                <article
                  key={note.id}
                  className={dragging === note.id ? "sticky is-dragging" : "sticky"}
                  style={{ background: solidSticky(note.color), position: live ? "fixed" : "absolute", left: spot.x, top: spot.y, zIndex: live ? 80 : 5 }}
                  onPointerDown={(event) => {
                    const target = event.target as HTMLElement;
                    if (target.closest("button") || target.closest("p")) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    drag.current = { id: note.id, dx: event.clientX - rect.left, dy: event.clientY - rect.top, x: rect.left, y: rect.top, homeX: rect.left, homeY: rect.top, startPin: "board:meeting" };
                    setDragging(note.id);
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    const active = drag.current;
                    if (!active || active.id !== note.id) return;
                    active.x = event.clientX - active.dx;
                    active.y = event.clientY - active.dy;
                    const hint = hitTarget(event.clientX, event.clientY, event.currentTarget);
                    setDropHint((current) => (current === hint ? current : hint));
                    setDragTick((tick) => tick + 1);
                  }}
                  onPointerUp={(event) => {
                    const active = drag.current;
                    if (!active || active.id !== note.id) return;
                    const pin = hitTarget(event.clientX, event.clientY, event.currentTarget);
                    const left = Math.round(active.x);
                    const top = Math.round(active.y);
                    drag.current = null;
                    setDragging("");
                    setDropHint("");
                    if (pin.startsWith("board:") || !pin) {
                      const spot = boardPoint(left, top);
                      setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, pin: "board:meeting", x: spot.x, y: spot.y } : item)));
                      return;
                    }
                    const target = pin.startsWith("lot:") ? `todo:${pin.slice(4)}` : pin;
                    rememberPin(note.id, note.text, note.color, target);
                    setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, kind: "pin", pin: target, x: undefined, y: undefined } : item)));
                    setOpenPin(note.id);
                  }}
                  onPointerCancel={() => {
                    if (drag.current?.id !== note.id) return;
                    drag.current = null;
                    setDragging("");
                    setDropHint("");
                  }}
                >
                  <button type="button" aria-label="Remove sticky" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))}>×</button>
                  <p>{note.text}</p>
                </article>
              );
            })}
            <button
              type="button"
              className="board-resize"
              aria-label="Resize meeting board"
              onPointerDown={(event) => {
                const grid = event.currentTarget.closest(".meeting-tiles") as HTMLElement | null;
                const tile = event.currentTarget.closest(".bulletin-tile") as HTMLElement | null;
                if (!grid || !tile) return;
                event.preventDefault();
                event.stopPropagation();
                const rect = tile.getBoundingClientRect();
                const bounds = grid.getBoundingClientRect();
                const startX = event.clientX;
                const startY = event.clientY;
                const startW = rect.width;
                const startH = rect.height;
                const size = (x: number, y: number) => ({
                  w: Math.round(Math.max(220, Math.min(bounds.width - 180, startW + x - startX))),
                  h: Math.round(Math.max(160, Math.min(bounds.height - 160, startH + y - startY))),
                });
                const move = (e: PointerEvent) => setBoardBox(size(e.clientX, e.clientY));
                const up = (e: PointerEvent) => {
                  window.removeEventListener("pointermove", move);
                  window.removeEventListener("pointerup", up);
                  const next = size(e.clientX, e.clientY);
                  setBoardBox(next);
                  try { localStorage.setItem("magnolia-resize-board", JSON.stringify(next)); } catch { /* the size stays until refresh */ }
                };
                window.addEventListener("pointermove", move);
                window.addEventListener("pointerup", up);
              }}
            />
          </section>
          <div className="message-float meeting-tile" data-resize="messages">
            <div className="message-head">
              <h3>Message Board</h3>
              {chat.length > 2 ? (
                <button type="button" className="message-all" onClick={() => setMessagesOpen((open) => !open)}>{messagesOpen ? "Show latest" : "All messages"}</button>
              ) : null}
            </div>
            {chat.length ? (
              <ul className="meeting-messages">
                {(messagesOpen ? chat : chat.slice(0, 2)).map((note) => (
                  <li key={note.id} data-message-id={note.id} className={dropHint === `message:${note.id}` ? "drop-ready" : ""}>
                    <p><span className="message-line"><span className="message-ink" style={{ color: messageInk(note.color) }}>{note.text}</span>{note.when?.slice(0, 10) === dayStamp() ? <i className="today-pill">Today</i> : null}<small className="message-stamp">{messageStamp(note)}</small></span></p>
                    <PinMarks notes={notes} pin={`message:${note.id}`} open={openPin} onOpen={setOpenPin} onRemove={forgetPin} />
                    <button type="button" aria-label="Remove message" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))}>×</button>
                  </li>
                ))}
              </ul>
            ) : <p className="message-empty">No messages yet.</p>}
            <div className="message-compose">
              <textarea
                className="message-write"
                rows={1}
                value={text}
                placeholder="Write a message"
                style={{ color: messageInk(messageColor), fontWeight: 700 }}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    add("message");
                  }
                }}
              />
              <button type="button" className="sticky-color message-color" style={{ background: messageColor }} aria-label="Choose message color" aria-expanded={messageColorOpen} onMouseDown={(event) => event.preventDefault()} onClick={() => setMessageColorOpen((open) => !open)} />
              {messageColorOpen ? (
                <span className="sticky-colors message-colors">
                  {["#111", ...STICKY_COLORS].map((color) => (
                    <button key={color} type="button" style={{ background: color }} aria-label={`Message color ${color}`} onMouseDown={(event) => event.preventDefault()} onClick={() => { setMessageColor(color); setMessageColorOpen(false); }} />
                  ))}
                </span>
              ) : null}
            </div>
          </div>
        <section className="mini-list resize-box" data-resize="tasks">
          {resident ? null : <>
          <h3>Business tasks</h3>
          {business.length === 0 ? <p>No open tasks.</p> : (
            <ul>
              {business.map((task) => {
                const lotId = task.id.startsWith("lot-note:") ? task.id.slice("lot-note:".length) : "";
                const fromLot = (lots.find((lot) => lot.id === lotId)?.stickies ?? []).map((sticky) => ({ id: sticky.id, kind: "pin" as const, text: sticky.text, when: "", color: sticky.color, pin: `task:${task.id}` }));
                const fromSaved = (loadTaskStickies()[task.id] ?? []).filter((sticky) => !notes.some((item) => item.id === sticky.id)).map((sticky) => ({ id: sticky.id, kind: "pin" as const, text: sticky.text, when: "", color: sticky.color, pin: `task:${task.id}` }));
                const pinned = [...notes, ...fromLot, ...fromSaved].filter((note) => note.kind === "pin" && note.pin === `task:${task.id}`);
                const seen = new Set<string>();
                const shown = pinned.filter((note) => {
                  const key = note.text.trim().toLowerCase();
                  if (seen.has(key)) return false;
                  seen.add(key);
                  return true;
                });
                return (
                <li key={task.id} data-task-id={task.id} className={dropHint === `task:${task.id}` ? "drop-ready" : ""}>
                  <b>{task.title}</b>
                  <small>{task.category}{task.dueDate ? ` · ${task.dueDate}` : ""}</small>
                  <PinMarks notes={shown} pin={`task:${task.id}`} open={openPin} onOpen={setOpenPin} onRemove={forgetPin} />
                </li>
                );
              })}
            </ul>
          )}
          </>}
        </section>
        {resident ? null : (
        <section className="mini-list resize-box" data-resize="todo">
          <h3>To-Do</h3>
          {todos.length === 0 ? <p>Nothing open.</p> : (
            <ul>
              {todos.map((item) => (
                <li key={item.id} data-todo-id={item.id} className={dropHint === `todo:${item.id}` ? "drop-ready" : ""}>
                  <button type="button" onClick={() => onOpen(item.id)}>
                    <b>Lot {item.lot}</b> {item.name || "—"}
                    <small>{item.notes || item.text || "No notes"}</small>
                  </button>
                  <PinMarks
                    notes={[
                      ...notes.map((note) => (note.pin === `lot:${item.id}` ? { ...note, pin: `todo:${item.id}` } : note)),
                      ...(lots.find((lot) => lot.id === item.id)?.stickies ?? [])
                        .filter((sticky) => !notes.some((note) => note.id === sticky.id))
                        .map((sticky) => ({ id: sticky.id, kind: "pin" as const, text: sticky.text, when: "", color: sticky.color, pin: `todo:${item.id}` })),
                    ]}
                    pin={`todo:${item.id}`}
                    open={openPin}
                    onOpen={setOpenPin}
                    onRemove={forgetPin}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        )}
        <section className="mini-calendar resize-box" data-resize="calendar">
          <BusinessCalendar
            mini
            dropDate={dropHint.startsWith("date:") ? dropHint.slice(5) : ""}
            pins={notes.filter((note) => note.kind === "pin" && note.pin?.startsWith("date:"))}
            openPin={openPin}
            onPin={setOpenPin}
            bills={bills}
            tasks={[
              ...business,
              ...reminders.map((note) => ({ id: note.id, title: note.text, category: "Other", dueDate: note.when, followUp: "", status: "Open", owner: "", cost: "", reference: "", notes: note.text })),
            ]}
          />
        </section>
        <section className="mini-finance resize-box" data-resize="finance">
          {resident ? (
            <>
              <div className="mini-map-head"><h3>Map</h3></div>
              <div className="mini-heat">
                {([1, 2, 3] as const).map((id) => (
                  <PlatMap key={id} sheet={id} query="" filter="all" selected={null} lots={lots} hideNames onlyNameId="" onSelect={() => {}} />
                ))}
              </div>
            </>
          ) : (
          <>
          <div className="mini-map-head">
            <h3>{mapMode === "financial" ? "Financial" : "Main"}</h3>
            <button type="button" className="mini-map-switch" onClick={() => setMapMode((mode) => (mode === "financial" ? "main" : "financial"))}>
              {mapMode === "financial" ? "Main map" : "Financial"}
            </button>
          </div>
          {mapMode === "financial" ? (
            <HeatBoard lots={lots} scoped={lots} selected={null} onOpen={onOpen} mini dropLot={dropHint.startsWith("lot:") ? dropHint.slice(4) : ""} stickyIds={new Set([...notes.filter((note) => note.kind === "pin" && (note.pin?.startsWith("todo:") || note.pin?.startsWith("lot:"))).map((note) => note.pin!.slice(note.pin!.indexOf(":") + 1)), ...lots.filter((lot) => lot.stickies?.length).map((lot) => lot.id)])} />
          ) : (
            <div className="mini-heat">
              {([1, 2, 3] as const).map((id) => (
                <PlatMap key={id} sheet={id} query="" filter="all" selected={null} lots={lots} dropLot={dropHint.startsWith("lot:") ? dropHint.slice(4) : ""} stickyIds={new Set([...notes.filter((note) => note.kind === "pin" && (note.pin?.startsWith("todo:") || note.pin?.startsWith("lot:"))).map((note) => note.pin!.slice(note.pin!.indexOf(":") + 1)), ...lots.filter((lot) => lot.stickies?.length).map((lot) => lot.id)])} onSelect={onOpen} />
              ))}
            </div>
          )}
          </>
          )}
        </section>
        </div>
        {reminders.length ? (
          <section>
            <h3>Reminders</h3>
            <ul className="meeting-reminders">
              {reminders.map((note) => (
                <li key={note.id} className={note.when < dayStamp() ? "is-due" : ""}>
                  <time>{formatTodoDate(note.when)}</time>
                  <p>{note.text}</p>
                  <button type="button" aria-label="Remove reminder" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))}>×</button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      {stickies.filter((note) => note.pin !== "board:meeting").map((note) => {
        const live = drag.current?.id === note.id;
        const spot = live ? { x: drag.current!.x, y: drag.current!.y } : { x: note.x ?? 40, y: note.y ?? 80 };
        return (
          <article
            key={note.id}
            className={dragging === note.id ? "sticky is-dragging" : "sticky"}
            style={{ background: solidSticky(note.color), position: "fixed", left: spot.x, top: spot.y, zIndex: live ? 80 : 30 }}
            onPointerDown={(event) => {
              const target = event.target as HTMLElement;
              if (target.closest("button") || target.closest("p")) return;
              const rect = event.currentTarget.getBoundingClientRect();
              drag.current = { id: note.id, dx: event.clientX - rect.left, dy: event.clientY - rect.top, x: rect.left, y: rect.top, homeX: rect.left, homeY: rect.top, startPin: hitTarget(event.clientX, event.clientY, event.currentTarget) };
              setDragging(note.id);
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const active = drag.current;
              if (!active || active.id !== note.id) return;
              active.x = event.clientX - active.dx;
              active.y = event.clientY - active.dy;
              const hint = hitTarget(event.clientX, event.clientY, event.currentTarget);
              setDropHint((current) => (current === hint ? current : hint));
              setDragTick((tick) => tick + 1);
            }}
            onPointerUp={(event) => {
              const active = drag.current;
              if (!active || active.id !== note.id) return;
              const pin = hitTarget(event.clientX, event.clientY, event.currentTarget);
              const left = Math.round(active.x);
              const top = Math.round(active.y);
              drag.current = null;
              setDragging("");
              setDropHint("");
              if (pin.startsWith("board:")) {
                const spot = boardPoint(left, top);
                setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, pin: "board:meeting", x: spot.x, y: spot.y } : item)));
                return;
              }
              if (pin && pin !== active.startPin) {
                const target = pin.startsWith("lot:") ? `todo:${pin.slice(4)}` : pin;
                rememberPin(note.id, note.text, note.color, target);
                setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, kind: "pin", pin: target, x: undefined, y: undefined } : item)));
                setOpenPin(note.id);
                return;
              }
              setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, x: left, y: top } : item)));
            }}
            onPointerCancel={() => {
              if (drag.current?.id !== note.id) return;
              drag.current = null;
              setDragging("");
              setDropHint("");
            }}
          >
            <button type="button" aria-label="Remove sticky" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))}>×</button>
            <p>{note.text}</p>
          </article>
        );
      })}
    </div>
  );
}

const BILLS_KEY = "magnolia-park-bills";
const BILL_ROWS = [
  { id: "taxes", name: "Taxes" },
  { id: "electric", name: "Electric" },
  { id: "power", name: "Power" },
  { id: "water", name: "Water" },
  { id: "garbage", name: "Garbage" },
  { id: "utilities", name: "Pay utilities" },
  { id: "cards", name: "Credit cards" },
  { id: "wiring", name: "Wiring insurance" },
] as const;

type ParkBill = { id: string; name: string; amount: string; due: string };

function moneyNumber(value: string) {
  const n = Number(String(value).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function billTone(days: number | null) {
  if (days === null) return "";
  if (days > 15) return "bill-green";
  if (days > 0) return "bill-orange";
  return "bill-red";
}

function billDueLabel(days: number | null) {
  if (days === null) return "Set a due date";
  if (days > 1) return `Due in ${days} days`;
  if (days === 1) return "Due in 1 day";
  if (days === 0) return "Due today";
  return `${Math.abs(days)} days past due`;
}

function BillsBoard({ onChange, children }: { onChange?: (bills: ParkBill[]) => void; children?: ReactNode }) {
  const [bills, setBills] = useState<ParkBill[]>(() => BILL_ROWS.map((row) => ({ ...row, amount: "", due: "" })));
  const [ready, setReady] = useState(false);
  const edited = useRef(false);

  useEffect(() => {
    let cancel = false;
    void readRegister()
      .then((book) => {
        if (cancel || edited.current) return;
        const saved = Array.isArray(book?.bills) ? (book.bills as Partial<ParkBill>[]) : null;
        const local = (() => {
          try {
            return JSON.parse(localStorage.getItem(BILLS_KEY) ?? "[]") as Partial<ParkBill>[];
          } catch {
            return [];
          }
        })();
        const source = saved?.some((item) => item.amount || item.due) ? saved : local;
        if (source.length) {
          setBills(
            BILL_ROWS.map((row) => {
              const found = source.find((item) => item.id === row.id);
              return { ...row, amount: found?.amount ?? "", due: found?.due ?? "" };
            }),
          );
        }
      })
      .catch(() => {
        /* the blank rows stay editable */
      })
      .finally(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(BILLS_KEY, JSON.stringify(bills));
    } catch {
      /* the numbers stay on screen */
    }
    const timer = window.setTimeout(() => {
      onChange?.(bills);
      void saveBills({ data: { bills } }).catch(() => {
        /* the browser copy is still there */
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [bills, ready, onChange]);

  function update(id: string, patch: Partial<ParkBill>) {
    edited.current = true;
    setBills((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="bills-board">
      {children}
      <h3 className="bills-title">Bills</h3>
      <div className="bill-list">
        {bills.map((bill) => {
          const days = businessDays(bill.due);
          const tone = billTone(days);
          return (
            <article className={"bill-row " + tone} key={bill.id}>
              <input aria-label="Expense name" value={bill.name} onChange={(event) => update(bill.id, { name: event.target.value })} />
              <label>
                Amount
                <input
                  inputMode="decimal"
                  value={bill.amount}
                  placeholder="0"
                  onChange={(event) => update(bill.id, { amount: event.target.value })}
                />
              </label>
              <label>
                Due date
                <input type="date" value={bill.due} onChange={(event) => update(bill.id, { due: event.target.value })} />
              </label>
              <p className={"bill-days " + tone}>{billDueLabel(days)}</p>
            </article>
          );
        })}
      </div>
      <button className="business-primary" type="button" onClick={() => setBills((current) => [...current, { id: `expense-${Date.now()}`, name: "New expense", amount: "", due: "" }])}>
        Add business expense
      </button>
    </div>
  );
}

type CalendarItem = { date: string; title: string; kind: "due" | "follow" | "bill" };

function calendarStamp(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function calendarDays(cursor: Date) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function icsText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function nextDate(stamp: string) {
  const day = new Date(stamp + "T00:00:00");
  day.setDate(day.getDate() + 1);
  return calendarStamp(day).replace(/-/g, "");
}

export function BusinessCalendar({ tasks, bills, mini = false, dropDate = "", pins = [], openPin = "", onPin }: { tasks: BusinessTask[]; bills: ParkBill[]; mini?: boolean; dropDate?: string; pins?: BoardNote[]; openPin?: string; onPin?: (id: string) => void }) {
  const [cursor, setCursor] = useState(() => new Date());
  const [note, setNote] = useState("");
  const items = useMemo(() => {
    const rows: CalendarItem[] = [];
    for (const task of tasks) {
      if (task.status === "Completed") continue;
      if (task.dueDate) rows.push({ date: task.dueDate, title: task.title || "Task due", kind: "due" });
      if (task.followUp) rows.push({ date: task.followUp, title: `${task.title || "Task"} follow-up`, kind: "follow" });
    }
    for (const bill of bills) {
      if (bill.due) rows.push({ date: bill.due, title: `${bill.name} bill`, kind: "bill" });
    }
    return rows;
  }, [tasks, bills]);
  const days = calendarDays(cursor);
  const today = calendarStamp(new Date());
  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  function syncGoogle() {
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Magnolia Estates//Business Center//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
    items.forEach((item, index) => {
      const start = item.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT", `UID:magnolia-${item.kind}-${start}-${index}@magnolia`, `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${nextDate(item.date)}`, `SUMMARY:${icsText(item.title)}`, "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "magnolia-business.ics";
    link.click();
    URL.revokeObjectURL(url);
    window.open("https://calendar.google.com/calendar/u/0/r/settings/export", "_blank", "noopener,noreferrer");
    setNote(items.length ? `Downloaded ${items.length} date${items.length === 1 ? "" : "s"}. In the Google Calendar tab, choose Import and pick magnolia-business.ics.` : "Add a due date first, then sync.");
  }

  return (
    <section className={mini ? "park-calendar is-mini" : "park-calendar"}>
      <div className="park-calendar-head">
        <div>
          {mini ? null : <p className="eyebrow">CALENDAR</p>}
          <h3>{monthLabel}</h3>
        </div>
        <div className="park-calendar-actions">
          <button type="button" className="business-secondary" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month">‹</button>
          <button type="button" className="business-secondary" onClick={() => setCursor(new Date())}>Today</button>
          <button type="button" className="business-secondary" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month">›</button>
          {mini ? null : <button type="button" className="business-primary" onClick={syncGoogle}>Sync Google Calendar</button>}
        </div>
      </div>
      {note ? <p className="park-calendar-note">{note}</p> : null}
      <div className="park-calendar-week">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div>
      <div className="park-calendar-grid">
        {days.map((day) => {
          const stamp = calendarStamp(day);
          const here = items.filter((item) => item.date === stamp);
          const outside = day.getMonth() !== cursor.getMonth();
          return (
            <div data-date={stamp} className={"park-day" + (outside ? " is-outside" : "") + (stamp === today ? " is-today" : "") + (dropDate === stamp ? " drop-ready" : "")} key={stamp + (outside ? "-x" : "")}>
              <strong>{day.getDate()}</strong>
              {pins.filter((note) => note.pin === `date:${stamp}`).map((note) => (
                <span className="pin-wrap" key={note.id}>
                  <button type="button" className="pin-mark" style={{ background: note.color || "#ffe56a" }} aria-label="Open sticky note" onClick={() => onPin?.(openPin === note.id ? "" : note.id)} />
                  {openPin === note.id ? <span className="pin-pop" role="note">{note.text}</span> : null}
                </span>
              ))}
              {here.slice(0, mini ? 1 : 3).map((item) => <em className={"cal-" + item.kind} key={item.kind + item.title}>{item.title}</em>)}
              {here.length > (mini ? 1 : 3) ? <em className="cal-more">+{here.length - (mini ? 1 : 3)}</em> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

