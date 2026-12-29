import { createServerFn } from "@tanstack/react-start";
import { dbSource, getSql } from "@/lib/db";

export type SerializableValue = string | number | boolean | null | SerializableValue[] | { [key: string]: SerializableValue | undefined };

export type MasterBook = {
  saved: string;
  lots: SerializableValue[];
  bills?: SerializableValue[];
  mowings?: SerializableValue[];
  board?: SerializableValue[];
  store?: Record<string, string>;
  changedIds?: string[];
  replace?: boolean;
  role?: string;
  actor?: string;
  lotId?: string;
};

function settleManagerRequest(older: Record<string, unknown>, incoming: Record<string, unknown>, role: string) {
  const cleared = [older.managerClearedAt, incoming.managerClearedAt].filter((item) => typeof item === "string").sort().at(-1) as string | undefined;
  let request = (role === "landlord" ? incoming.managerRequest : incoming.managerRequest ?? older.managerRequest) as { at?: string } | null | undefined;
  if (request && cleared && request.at && request.at <= cleared) request = null;
  if (role === "landlord" && (incoming.managerRequest === null || incoming.managerRequest === undefined)) request = null;
  return { managerRequest: request ?? null, managerClearedAt: cleared ?? "" };
}

function mergeLot(older: Record<string, unknown>, incoming: Record<string, unknown>, role: string) {
  const settled = settleManagerRequest(older, incoming, role);
  if (role === "manager") return { ...older, ...settled, id: older.id ?? incoming.id };
  return { ...older, ...incoming, ...settled, id: older.id ?? incoming.id };
}

function quietStore(store: Record<string, string> | undefined) {
  if (!store) return null;
  const copy = { ...store };
  delete copy["magnolia-lot-edits"];
  delete copy["magnolia-lot-edits-at"];
  return copy;
}
const FILE = "data/magnolia-master.json";
const ARCHIVE = "data/archive";

async function readFileBook(): Promise<MasterBook | null> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  for (const file of [join(process.cwd(), FILE), join("/tmp", FILE)]) {
    try {
      const parsed = JSON.parse(await readFile(file, "utf8")) as MasterBook;
      if (!parsed || !Array.isArray(parsed.lots)) continue;
      return parsed;
    } catch {
      /* try the next copy */
    }
  }
  return null;
}

async function writeFileBook(book: MasterBook) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname, join } = await import("node:path");
  const targets = [join(process.cwd(), FILE), join("/tmp", FILE)];
  let last: unknown = null;
  for (const file of targets) {
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, `${JSON.stringify(book)}\n`);
      return;
    } catch (err) {
      last = err;
    }
  }
  throw last instanceof Error ? last : new Error("Could not write the register file");
}

async function readDbBook(): Promise<{ book: MasterBook | null; ok: boolean }> {
  try {
    const sql = await getSql();
    const rows = await sql<{ book: MasterBook | string }>`select book from magnolia_register where id = 1`;
    const raw = rows[0]?.book;
    const book = typeof raw === "string" ? (JSON.parse(raw) as MasterBook) : raw;
    if (!book || !Array.isArray(book.lots)) return { book: null, ok: true };
    return { book, ok: true };
  } catch {
    return { book: null, ok: false };
  }
}

async function writeDbBook(book: MasterBook, id = 1) {
  const sql = await getSql();
  await sql`insert into magnolia_register (id, saved, book) values (${id}, ${book.saved}, ${JSON.stringify(book)}::jsonb) on conflict (id) do update set saved = excluded.saved, book = excluded.book`;
}

function newerBook(left: MasterBook | null, right: MasterBook | null) {
  if (!left?.lots?.length) return right;
  if (!right?.lots?.length) return left;
  return (right.saved || "") > (left.saved || "") ? right : left;
}

async function readSharedBook(): Promise<MasterBook | null> {
  const db = await readDbBook();
  const file = await readFileBook();
  return newerBook(db.ok ? db.book : null, file);
}


const SHARED_REPO = "scottrand7691/mag-estates-master-app";
const SHARED_PATH = "magnolia-register.json";

async function githubToken(forceCli = false) {
  if (!forceCli) {
    const env = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
    if (env) return env;
  }
  try {
    const { execFile } = await import("node:child_process");
    return await new Promise<string>((resolve) => {
      execFile("gh", ["auth", "token"], { timeout: 8000 }, (err, stdout) => {
        if (err) resolve("");
        else resolve(String(stdout).trim());
      });
    });
  } catch {
    return "";
  }
}

function hardCopyBody(book: MasterBook) {
  const store = book.store ? { ...book.store } : undefined;
  if (store) {
    delete store["magnolia-lot-edits"];
    delete store["magnolia-lot-edits-at"];
    for (const key of Object.keys(store)) {
      if (key.startsWith("photo-") || store[key].length > 80_000) delete store[key];
    }
  }
  return JSON.stringify({ saved: book.saved, lots: book.lots, bills: book.bills, mowings: book.mowings, board: book.board, store });
}

async function putHardCopy(token: string, body: string, sha?: string) {
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "magnolia-estates" };
  const put = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ message: "Update shared Magnolia register", content: Buffer.from(body).toString("base64"), sha }),
  });
  return put;
}

async function publishToGithub(book: MasterBook) {
  let token = await githubToken();
  if (!token) return false;
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "magnolia-estates" };
  let current = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, { headers });
  if (current.status === 401) {
    token = await githubToken(true);
    if (!token) return false;
    headers.Authorization = `Bearer ${token}`;
    current = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, { headers });
  }
  const sha = current.ok ? ((await current.json()) as { sha?: string }).sha : undefined;
  const body = hardCopyBody(book);
  let put = await putHardCopy(token, body, sha);
  if (put.status === 409) {
    const again = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, { headers });
    const nextSha = again.ok ? ((await again.json()) as { sha?: string }).sha : undefined;
    put = await putHardCopy(token, body, nextSha);
  }
  if (!put.ok && put.status !== 409) {
    const slim = hardCopyBody({ ...book, store: undefined });
    if (slim !== body) put = await putHardCopy(token, slim, sha);
  }
  if (!put.ok) return false;
  return true;
}

async function writePublicRegister(book: MasterBook) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname, join } = await import("node:path");
  const body = `${hardCopyBody(book)}\n`;
  for (const file of [join(process.cwd(), "public/magnolia-register.json"), join("/tmp", "magnolia-register.json")]) {
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
    } catch { /* the shared book is already the master */ }
  }
}

const MANAGER_FILE = "data/magnolia-manager.json";

async function readManagerFile(): Promise<MasterBook | null> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  for (const file of [join(process.cwd(), MANAGER_FILE), join("/tmp", MANAGER_FILE)]) {
    try {
      const parsed = JSON.parse(await readFile(file, "utf8")) as MasterBook;
      if (!parsed || !Array.isArray(parsed.lots)) continue;
      return parsed;
    } catch {
      /* try the next copy */
    }
  }
  return null;
}

async function writeManagerFile(book: MasterBook) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname, join } = await import("node:path");
  const targets = [join(process.cwd(), MANAGER_FILE), join("/tmp", MANAGER_FILE)];
  let wrote = false;
  for (const file of targets) {
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, `${JSON.stringify(book)}\n`);
      wrote = true;
    } catch {
      /* the other copy may still save */
    }
  }
  return wrote;
}

async function readDbBookId(id: number): Promise<MasterBook | null> {
  try {
    const sql = await getSql();
    const rows = await sql<{ book: MasterBook | string }>`select book from magnolia_register where id = ${id}`;
    const raw = rows[0]?.book;
    const book = typeof raw === "string" ? (JSON.parse(raw) as MasterBook) : raw;
    if (!book || !Array.isArray(book.lots)) return null;
    return book;
  } catch {
    return null;
  }
}

async function readManagerBook(): Promise<MasterBook | null> {
  const db = await readDbBookId(2);
  const file = await readManagerFile();
  return newerBook(db, file);
}

async function writeManagerBook(book: MasterBook) {
  let dbOk = false;
  let fileOk = false;
  try {
    await writeDbBook(book, 2);
    dbOk = true;
  } catch { /* the file copy can still hold it */ }
  try {
    fileOk = await writeManagerFile(book);
  } catch { /* the database copy can still hold it */ }
  if (!dbOk && !fileOk) throw new Error("No connection. Your copy is still on this screen.");
}

export const readManagerCopy = createServerFn({ method: "POST" }).handler(async (): Promise<MasterBook | null> => readManagerBook());

export const writeManagerCopy = createServerFn({ method: "POST" })
  .validator((data: MasterBook) => {
    if (!data || !Array.isArray(data.lots)) throw new Error("Manager copy needs a lot list");
    const store = data.store && typeof data.store === "object" ? Object.fromEntries(Object.entries(data.store).filter((entry): entry is [string, string] => typeof entry[0] === "string" && typeof entry[1] === "string")) : undefined;
    return {
      saved: typeof data.saved === "string" ? data.saved : new Date().toISOString(),
      lots: data.lots,
      store,
    };
  })
  .handler(async ({ data }) => {
    const book = { saved: data.saved, lots: data.lots, store: data.store };
    await writeManagerBook(book);
    return { ok: true as const, where: "manager" as const, saved: book.saved };
  });

async function writeSharedBook(book: MasterBook) {
  let dbOk = false;
  let fileOk = false;
  try {
    await writeDbBook(book);
    dbOk = true;
  } catch { /* try the file copy */ }
  try {
    await writeFileBook(book);
    fileOk = true;
  } catch { /* the other copy may have saved */ }
  if (!dbOk && !fileOk) throw new Error("No connection. The change is still on this screen.");
  try { await writePublicRegister(book); } catch { /* the live file is a second copy */ }
  try { await publishToGithub(book); } catch { /* GitHub is a second copy */ }
}

async function archiveBook(book: MasterBook) {
  const { mkdir, writeFile, readdir, unlink } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const saved = book.saved || new Date().toISOString();
  const id = `magnolia-${saved.replace(/[:.]/g, "-")}.json`;
  const dir = join(process.cwd(), ARCHIVE);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, id), `${JSON.stringify({ saved, lots: book.lots, bills: book.bills, mowings: book.mowings, board: book.board, store: book.store })}\n`);
  const names = (await readdir(dir)).filter((name) => name.endsWith(".json")).sort();
  const extras = names.slice(0, Math.max(0, names.length - 3));
  await Promise.all(extras.map((name) => unlink(join(dir, name)).catch(() => undefined)));
  return id;
}

export const listVersions = createServerFn({ method: "GET" }).handler(async (): Promise<{ id: string; saved: string; count: number }[]> => {
  const { readdir, readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  try {
    const dir = join(process.cwd(), ARCHIVE);
    const names = (await readdir(dir)).filter((name) => name.endsWith(".json"));
    const versions = await Promise.all(
      names.map(async (id) => {
        try {
          const parsed = JSON.parse(await readFile(join(dir, id), "utf8")) as MasterBook;
          if (!parsed || !Array.isArray(parsed.lots)) return null;
          return { id, saved: typeof parsed.saved === "string" ? parsed.saved : id, count: parsed.lots.length };
        } catch {
          return null;
        }
      }),
    );
    return versions
      .filter((item): item is { id: string; saved: string; count: number } => Boolean(item))
      .sort((a, b) => b.saved.localeCompare(a.saved));
  } catch {
    return [];
  }
});

export const restoreVersion = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => {
    const id = typeof data?.id === "string" ? data.id : "";
    if (!/^magnolia-[\w-]+\.json$/.test(id)) throw new Error("Unknown version");
    return { id };
  })
  .handler(async ({ data }) => {
    const { readFile, writeFile, mkdir } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const archived = JSON.parse(await readFile(join(process.cwd(), ARCHIVE, data.id), "utf8")) as MasterBook;
    if (!archived || !Array.isArray(archived.lots)) throw new Error("That version could not be read");
    const file = join(process.cwd(), FILE);
    try {
      const current = JSON.parse(await readFile(file, "utf8")) as MasterBook;
      if (current && Array.isArray(current.lots)) await archiveBook(current);
    } catch {
      /* nothing live to archive */
    }
    const saved = new Date().toISOString();
    await mkdir(join(process.cwd(), "data"), { recursive: true });
    let bills = archived.bills;
    let mowings = archived.mowings;
    let board = archived.board;
    if (!bills || !mowings || !board) {
      try {
        const live = JSON.parse(await readFile(file, "utf8")) as MasterBook;
        if (!bills && Array.isArray(live.bills)) bills = live.bills;
        if (!mowings && Array.isArray(live.mowings)) mowings = live.mowings;
        if (!board && Array.isArray(live.board)) board = live.board;
      } catch {
        /* no live extras to keep */
      }
    }
    await writeSharedBook({ saved, lots: archived.lots, bills, mowings, board, store: archived.store });
    return { saved, lots: archived.lots, count: archived.lots.length };
  });

export async function readLiveBook(): Promise<MasterBook | null> {
  return readSharedBook();
}

export const readMaster = createServerFn({ method: "POST" }).handler(async (): Promise<MasterBook | null> => readSharedBook());

export const liveRegister = createServerFn({ method: "GET" }).handler(async (): Promise<MasterBook | null> => readSharedBook());

export const writeMaster = createServerFn({ method: "POST" })
  .validator((data: MasterBook) => {
    if (!data || !Array.isArray(data.lots)) throw new Error("Master file needs a lot list");
    const store = data.store && typeof data.store === "object" ? Object.fromEntries(Object.entries(data.store).filter((entry): entry is [string, string] => typeof entry[0] === "string" && typeof entry[1] === "string")) : undefined;
    const role = typeof (data as MasterBook).role === "string" ? (data as MasterBook).role : "";
    const actor = typeof (data as MasterBook).actor === "string" ? (data as MasterBook).actor : "";
    const lotId = typeof (data as MasterBook).lotId === "string" ? (data as MasterBook).lotId : "";
    return {
      saved: typeof data.saved === "string" ? data.saved : new Date().toISOString(),
      lots: data.lots,
      bills: Array.isArray(data.bills) ? data.bills : undefined,
      mowings: Array.isArray(data.mowings) ? data.mowings : undefined,
      board: Array.isArray(data.board) ? data.board : undefined,
      store,
      changedIds: Array.isArray((data as MasterBook).changedIds) ? (data as MasterBook).changedIds.filter((id) => typeof id === "string") : undefined,
      replace: (data as MasterBook).replace === true,
      role,
      actor,
      lotId,
    };
  })
  .handler(async ({ data }) => {
    if (data.role === "vendor") throw new Error("Vendors cannot change the register.");
    if (data.role === "resident") {
      const only = data.lotId ? [data.lotId] : data.changedIds ?? [];
      data.changedIds = only;
      data.replace = false;
      const allowed = new Set(["name", "phone", "email", "guest", "guests", "residentRequest"]);
      data.lots = data.lots.map((lot) => {
        const id = String((lot as { id?: string }).id);
        if (!only.includes(id)) return lot;
        const next: Record<string, SerializableValue | undefined> = { id };
        for (const key of allowed) if (key in (lot as object)) next[key] = (lot as Record<string, SerializableValue | undefined>)[key];
        return next;
      });
    }
    if (data.role === "manager") {
      data.replace = false;
      data.store = undefined;
      data.bills = undefined;
      data.mowings = undefined;
      data.board = undefined;
      const blocked = new Set(["rent", "lotRent", "homeRent", "deposit", "balance", "rentInc2026", "rentInc2027"]);
      data.lots = data.lots.map((lot) => {
        const next = { ...(lot as object) } as Record<string, SerializableValue | undefined>;
        for (const key of blocked) delete next[key];
        return next;
      });
    }
    if (data.replace) {
      const book = { saved: data.saved, lots: data.lots, bills: data.bills, mowings: data.mowings, board: data.board, store: data.store };
      try { await archiveBook(data); } catch { /* a failed archive should not block the save */ }
      await writeSharedBook(book);
      return { ok: true as const, count: data.lots.length, shared: true as const, where: "shared" as const, master: true as const };
    }
    const current = await readSharedBook();
    if (current && Array.isArray(current.lots)) {
      const incoming = new Map(data.lots.map((lot) => [String((lot as { id?: string }).id), lot]));
      const previous = new Map(current.lots.map((lot) => [String((lot as { id?: string }).id), lot]));
      const only = data.changedIds;
      const merged = only
        ? current.lots.map((lot) => {
            const id = String((lot as { id?: string }).id);
            if (!only.includes(id)) return lot;
            const next = incoming.get(id);
            return next && typeof next === "object" ? mergeLot(lot as Record<string, unknown>, next as Record<string, unknown>, data.role ?? "") : lot;
          })
        : data.lots.map((lot) => {
            const older = previous.get(String((lot as { id?: string }).id));
            if (!older || typeof older !== "object") return lot;
            const next = mergeLot(older as Record<string, unknown>, lot as Record<string, unknown>, data.role ?? "") as { noMow?: string };
            const thin = Object.keys(lot as object).length < 40;
            const oldMow = (older as { noMow?: string }).noMow;
            if (thin && !next.noMow && (oldMow === "Yes" || oldMow === "No")) next.noMow = oldMow;
            return next;
          });
      if (only) {
        const seen = new Set(merged.map((lot) => String((lot as { id?: string }).id)));
        for (const id of only) {
          if (seen.has(id)) continue;
          const next = incoming.get(id);
          if (next) merged.push(next);
        }
      } else {
        const seen = new Set(merged.map((lot) => String((lot as { id?: string }).id)));
        for (const lot of current.lots) {
          const id = String((lot as { id?: string }).id);
          if (!seen.has(id)) merged.push(lot);
        }
      }
      const store = data.store ?? current.store;
      if (JSON.stringify(current.lots) === JSON.stringify(merged) && JSON.stringify(current.bills ?? null) === JSON.stringify(data.bills ?? current.bills ?? null) && JSON.stringify(current.mowings ?? null) === JSON.stringify(data.mowings ?? current.mowings ?? null) && JSON.stringify(current.board ?? null) === JSON.stringify(data.board ?? current.board ?? null) && JSON.stringify(quietStore(current.store)) === JSON.stringify(quietStore(store))) {
        return { ok: true as const, count: merged.length };
      }
      try { await archiveBook(current); } catch { /* a failed archive should not block the save */ }
      await writeSharedBook({ saved: data.saved, lots: merged, bills: data.bills ?? current.bills, mowings: data.mowings ?? current.mowings, board: data.board ?? current.board, store });
      return { ok: true as const, count: merged.length, shared: true as const, where: "shared" as const };
    }
    await writeSharedBook({ saved: data.saved, lots: data.lots, bills: data.bills, mowings: data.mowings, board: data.board, store: data.store });
    return { ok: true as const, count: data.lots.length, shared: true as const, where: "shared" as const };
  });

export const saveBills = createServerFn({ method: "POST" })
  .validator((data: { bills: SerializableValue[] }) => {
    if (!data || !Array.isArray(data.bills)) throw new Error("Bills need a list");
    return { bills: data.bills };
  })
  .handler(async ({ data }) => {
    const current = await readSharedBook();
    const book: MasterBook = current && Array.isArray(current.lots) ? current : { saved: new Date().toISOString(), lots: [] };
    if (JSON.stringify(book.bills ?? null) === JSON.stringify(data.bills)) return { ok: true as const };
    await writeSharedBook({ ...book, saved: new Date().toISOString(), bills: data.bills });
    return { ok: true as const };
  });

export const saveMowings = createServerFn({ method: "POST" })
  .validator((data: { mowings: SerializableValue[] }) => {
    if (!data || !Array.isArray(data.mowings)) throw new Error("Mowings need a list");
    return { mowings: data.mowings };
  })
  .handler(async ({ data }) => {
    const current = await readSharedBook();
    const book: MasterBook = current && Array.isArray(current.lots) ? current : { saved: new Date().toISOString(), lots: [] };
    if (JSON.stringify(book.mowings ?? null) === JSON.stringify(data.mowings)) return { ok: true as const };
    await writeSharedBook({ ...book, saved: new Date().toISOString(), mowings: data.mowings });
    return { ok: true as const };
  });

export const saveBoard = createServerFn({ method: "POST" })
  .validator((data: { board: SerializableValue[] }) => {
    if (!data || !Array.isArray(data.board)) throw new Error("Board needs a list");
    return { board: data.board };
  })
  .handler(async ({ data }) => {
    const current = await readSharedBook();
    const book: MasterBook = current && Array.isArray(current.lots) ? current : { saved: new Date().toISOString(), lots: [] };
    if (JSON.stringify(book.board ?? null) === JSON.stringify(data.board)) return { ok: true as const };
    await writeSharedBook({ ...book, saved: new Date().toISOString(), board: data.board });
    return { ok: true as const };
  });
