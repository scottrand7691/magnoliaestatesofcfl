import { r as createServerFn } from "./ssr.mjs";
import { t as createServerRpc } from "./createServerRpc-CcvdN_gc.mjs";
import { r as getSql } from "./db-CtqT6S3p.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/master.functions-BdG8E_My.js
function quietStore(store) {
	if (!store) return null;
	const copy = { ...store };
	delete copy["magnolia-lot-edits"];
	delete copy["magnolia-lot-edits-at"];
	return copy;
}
var FILE = "data/magnolia-master.json";
var ARCHIVE = "data/archive";
async function readFileBook() {
	const { readFile } = await import("node:fs/promises");
	const { join } = await import("node:path");
	for (const file of [join(process.cwd(), FILE), join("/tmp", FILE)]) try {
		const parsed = JSON.parse(await readFile(file, "utf8"));
		if (!parsed || !Array.isArray(parsed.lots)) continue;
		return parsed;
	} catch {}
	return null;
}
async function writeFileBook(book) {
	const { mkdir, writeFile } = await import("node:fs/promises");
	const { dirname, join } = await import("node:path");
	const targets = [join(process.cwd(), FILE), join("/tmp", FILE)];
	let last = null;
	for (const file of targets) try {
		await mkdir(dirname(file), { recursive: true });
		await writeFile(file, `${JSON.stringify(book)}\n`);
		return;
	} catch (err) {
		last = err;
	}
	throw last instanceof Error ? last : /* @__PURE__ */ new Error("Could not write the register file");
}
async function readDbBook() {
	try {
		const raw = (await (await getSql())`select book from magnolia_register where id = 1`)[0]?.book;
		const book = typeof raw === "string" ? JSON.parse(raw) : raw;
		if (!book || !Array.isArray(book.lots)) return {
			book: null,
			ok: true
		};
		return {
			book,
			ok: true
		};
	} catch {
		return {
			book: null,
			ok: false
		};
	}
}
async function writeDbBook(book) {
	await (await getSql())`insert into magnolia_register (id, saved, book) values (1, ${book.saved}, ${JSON.stringify(book)}::jsonb) on conflict (id) do update set saved = excluded.saved, book = excluded.book`;
}
async function readSharedBook() {
	const db = await readDbBook();
	if (db.ok && db.book?.lots?.length) return db.book;
	return readFileBook();
}
var SHARED_REPO = "scottrand7691/mag-estates-master-app";
var SHARED_PATH = "magnolia-register.json";
async function githubToken(forceCli = false) {
	if (!forceCli) {
		const env = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
		if (env) return env;
	}
	try {
		const { execFile } = await import("node:child_process");
		return await new Promise((resolve) => {
			execFile("gh", ["auth", "token"], { timeout: 8e3 }, (err, stdout) => {
				if (err) resolve("");
				else resolve(String(stdout).trim());
			});
		});
	} catch {
		return "";
	}
}
function hardCopyBody(book) {
	const store = book.store ? { ...book.store } : void 0;
	if (store) {
		delete store["magnolia-lot-edits"];
		delete store["magnolia-lot-edits-at"];
		for (const key of Object.keys(store)) if (key.startsWith("photo-") || store[key].length > 8e4) delete store[key];
	}
	return JSON.stringify({
		saved: book.saved,
		lots: book.lots,
		bills: book.bills,
		mowings: book.mowings,
		board: book.board,
		store
	});
}
async function putHardCopy(token, body, sha) {
	const headers = {
		Authorization: `Bearer ${token}`,
		Accept: "application/vnd.github+json",
		"Content-Type": "application/json",
		"User-Agent": "magnolia-estates"
	};
	return await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, {
		method: "PUT",
		headers,
		body: JSON.stringify({
			message: "Update shared Magnolia register",
			content: Buffer.from(body).toString("base64"),
			sha
		})
	});
}
async function publishToGithub(book) {
	let token = await githubToken();
	if (!token) return false;
	const headers = {
		Authorization: `Bearer ${token}`,
		Accept: "application/vnd.github+json",
		"User-Agent": "magnolia-estates"
	};
	let current = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, { headers });
	if (current.status === 401) {
		token = await githubToken(true);
		if (!token) return false;
		headers.Authorization = `Bearer ${token}`;
		current = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, { headers });
	}
	const sha = current.ok ? (await current.json()).sha : void 0;
	const body = hardCopyBody(book);
	let put = await putHardCopy(token, body, sha);
	if (put.status === 409) {
		const again = await fetch(`https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`, { headers });
		const nextSha = again.ok ? (await again.json()).sha : void 0;
		put = await putHardCopy(token, body, nextSha);
	}
	if (!put.ok && put.status !== 409) {
		const slim = hardCopyBody({
			...book,
			store: void 0
		});
		if (slim !== body) put = await putHardCopy(token, slim, sha);
	}
	if (!put.ok) return false;
	return true;
}
async function writeSharedBook(book) {
	let dbOk = false;
	let fileOk = false;
	try {
		await writeDbBook(book);
		dbOk = true;
	} catch {}
	try {
		await writeFileBook(book);
		fileOk = true;
	} catch {}
	if (!dbOk && !fileOk) throw new Error("No connection. The change is still on this screen.");
}
async function archiveBook(book) {
	const { mkdir, writeFile, readdir, unlink } = await import("node:fs/promises");
	const { join } = await import("node:path");
	const saved = book.saved || (/* @__PURE__ */ new Date()).toISOString();
	const id = `magnolia-${saved.replace(/[:.]/g, "-")}.json`;
	const dir = join(process.cwd(), ARCHIVE);
	await mkdir(dir, { recursive: true });
	await writeFile(join(dir, id), `${JSON.stringify({
		saved,
		lots: book.lots,
		bills: book.bills,
		mowings: book.mowings,
		board: book.board,
		store: book.store
	})}\n`);
	const names = (await readdir(dir)).filter((name) => name.endsWith(".json")).sort();
	const extras = names.slice(0, Math.max(0, names.length - 3));
	await Promise.all(extras.map((name) => unlink(join(dir, name)).catch(() => void 0)));
	return id;
}
var listVersions_createServerFn_handler = createServerRpc({
	id: "63b2278e80f850fb8a80f752dae9b14d45011a628e2335494e988a272f4c8a3d",
	name: "listVersions",
	filename: "src/data/master.functions.ts"
}, (opts) => listVersions.__executeServer(opts));
var listVersions = createServerFn({ method: "GET" }).handler(listVersions_createServerFn_handler, async () => {
	const { readdir, readFile } = await import("node:fs/promises");
	const { join } = await import("node:path");
	try {
		const dir = join(process.cwd(), ARCHIVE);
		const names = (await readdir(dir)).filter((name) => name.endsWith(".json"));
		return (await Promise.all(names.map(async (id) => {
			try {
				const parsed = JSON.parse(await readFile(join(dir, id), "utf8"));
				if (!parsed || !Array.isArray(parsed.lots)) return null;
				return {
					id,
					saved: typeof parsed.saved === "string" ? parsed.saved : id,
					count: parsed.lots.length
				};
			} catch {
				return null;
			}
		}))).filter((item) => Boolean(item)).sort((a, b) => b.saved.localeCompare(a.saved));
	} catch {
		return [];
	}
});
var restoreVersion_createServerFn_handler = createServerRpc({
	id: "e6440476118fcdacc74a3fe14b5285fa6e88db22cd0c8c49c06f9cf6d20d1c9a",
	name: "restoreVersion",
	filename: "src/data/master.functions.ts"
}, (opts) => restoreVersion.__executeServer(opts));
var restoreVersion = createServerFn({ method: "POST" }).validator((data) => {
	const id = typeof data?.id === "string" ? data.id : "";
	if (!/^magnolia-[\w-]+\.json$/.test(id)) throw new Error("Unknown version");
	return { id };
}).handler(restoreVersion_createServerFn_handler, async ({ data }) => {
	const { readFile, writeFile, mkdir } = await import("node:fs/promises");
	const { join } = await import("node:path");
	const archived = JSON.parse(await readFile(join(process.cwd(), ARCHIVE, data.id), "utf8"));
	if (!archived || !Array.isArray(archived.lots)) throw new Error("That version could not be read");
	const file = join(process.cwd(), FILE);
	try {
		const current = JSON.parse(await readFile(file, "utf8"));
		if (current && Array.isArray(current.lots)) await archiveBook(current);
	} catch {}
	const saved = (/* @__PURE__ */ new Date()).toISOString();
	await mkdir(join(process.cwd(), "data"), { recursive: true });
	let bills = archived.bills;
	let mowings = archived.mowings;
	let board = archived.board;
	if (!bills || !mowings || !board) try {
		const live = JSON.parse(await readFile(file, "utf8"));
		if (!bills && Array.isArray(live.bills)) bills = live.bills;
		if (!mowings && Array.isArray(live.mowings)) mowings = live.mowings;
		if (!board && Array.isArray(live.board)) board = live.board;
	} catch {}
	await writeSharedBook({
		saved,
		lots: archived.lots,
		bills,
		mowings,
		board,
		store: archived.store
	});
	return {
		saved,
		lots: archived.lots,
		count: archived.lots.length
	};
});
var readMaster_createServerFn_handler = createServerRpc({
	id: "93f4e9998517322f949f4cdcf16a741c3e82df3147f942aeda823f14047ef63c",
	name: "readMaster",
	filename: "src/data/master.functions.ts"
}, (opts) => readMaster.__executeServer(opts));
var readMaster = createServerFn({ method: "POST" }).handler(readMaster_createServerFn_handler, async () => readSharedBook());
var liveRegister_createServerFn_handler = createServerRpc({
	id: "103749fd27fab981a6985417dcc78b84a1384aaa3835309c52db5b0b95b7e5a2",
	name: "liveRegister",
	filename: "src/data/master.functions.ts"
}, (opts) => liveRegister.__executeServer(opts));
var liveRegister = createServerFn({ method: "GET" }).handler(liveRegister_createServerFn_handler, async () => readSharedBook());
var writeMaster_createServerFn_handler = createServerRpc({
	id: "a69e9ce8decaba572e2a0b279bb6090ff0d09bec755a1b4e3629e0bc1600ddf1",
	name: "writeMaster",
	filename: "src/data/master.functions.ts"
}, (opts) => writeMaster.__executeServer(opts));
var writeMaster = createServerFn({ method: "POST" }).validator((data) => {
	if (!data || !Array.isArray(data.lots)) throw new Error("Master file needs a lot list");
	const store = data.store && typeof data.store === "object" ? Object.fromEntries(Object.entries(data.store).filter((entry) => typeof entry[0] === "string" && typeof entry[1] === "string")) : void 0;
	const role = typeof data.role === "string" ? data.role : "";
	const actor = typeof data.actor === "string" ? data.actor : "";
	const lotId = typeof data.lotId === "string" ? data.lotId : "";
	return {
		saved: typeof data.saved === "string" ? data.saved : (/* @__PURE__ */ new Date()).toISOString(),
		lots: data.lots,
		bills: Array.isArray(data.bills) ? data.bills : void 0,
		mowings: Array.isArray(data.mowings) ? data.mowings : void 0,
		board: Array.isArray(data.board) ? data.board : void 0,
		store,
		changedIds: Array.isArray(data.changedIds) ? data.changedIds.filter((id) => typeof id === "string") : void 0,
		replace: data.replace === true,
		role,
		actor,
		lotId
	};
}).handler(writeMaster_createServerFn_handler, async ({ data }) => {
	if (data.role === "vendor") throw new Error("Vendors cannot change the register.");
	if (data.role === "resident") {
		const only = data.lotId ? [data.lotId] : data.changedIds ?? [];
		data.changedIds = only;
		data.replace = false;
		const allowed = /* @__PURE__ */ new Set([
			"name",
			"phone",
			"email",
			"guest",
			"guests",
			"residentRequest"
		]);
		data.lots = data.lots.map((lot) => {
			const id = String(lot.id);
			if (!only.includes(id)) return lot;
			const next = { id };
			for (const key of allowed) if (key in lot) next[key] = lot[key];
			return next;
		});
	}
	if (data.role === "manager") {
		const blocked = /* @__PURE__ */ new Set([
			"rent",
			"lotRent",
			"homeRent",
			"deposit",
			"balance",
			"rentInc2026",
			"rentInc2027"
		]);
		data.lots = data.lots.map((lot) => {
			const next = { ...lot };
			for (const key of blocked) delete next[key];
			return next;
		});
	}
	if (data.replace && data.role === "landlord") {
		const book = {
			saved: data.saved,
			lots: data.lots,
			bills: data.bills,
			mowings: data.mowings,
			board: data.board,
			store: data.store
		};
		try {
			await publishToGithub(book);
		} catch {}
		try {
			await archiveBook(data);
		} catch {}
		await writeSharedBook(book);
		return {
			ok: true,
			count: data.lots.length,
			shared: true,
			where: "shared"
		};
	}
	const current = await readSharedBook();
	if (current && Array.isArray(current.lots)) {
		const incoming = new Map(data.lots.map((lot) => [String(lot.id), lot]));
		const previous = new Map(current.lots.map((lot) => [String(lot.id), lot]));
		const only = data.changedIds;
		const merged = only ? current.lots.map((lot) => {
			const id = String(lot.id);
			if (!only.includes(id)) return lot;
			const next = incoming.get(id);
			return next && typeof next === "object" ? {
				...lot,
				...next,
				id
			} : lot;
		}) : data.lots.map((lot) => {
			const older = previous.get(String(lot.id));
			if (!older || typeof older !== "object") return lot;
			const next = {
				...older,
				...lot
			};
			const thin = Object.keys(lot).length < 40;
			const oldMow = older.noMow;
			if (thin && !next.noMow && (oldMow === "Yes" || oldMow === "No")) next.noMow = oldMow;
			return next;
		});
		if (only) {
			const seen = new Set(merged.map((lot) => String(lot.id)));
			for (const id of only) {
				if (seen.has(id)) continue;
				const next = incoming.get(id);
				if (next) merged.push(next);
			}
		} else {
			const seen = new Set(merged.map((lot) => String(lot.id)));
			for (const lot of current.lots) {
				const id = String(lot.id);
				if (!seen.has(id)) merged.push(lot);
			}
		}
		const store = data.store ?? current.store;
		if (JSON.stringify(current.lots) === JSON.stringify(merged) && JSON.stringify(current.bills ?? null) === JSON.stringify(data.bills ?? current.bills ?? null) && JSON.stringify(current.mowings ?? null) === JSON.stringify(data.mowings ?? current.mowings ?? null) && JSON.stringify(current.board ?? null) === JSON.stringify(data.board ?? current.board ?? null) && JSON.stringify(quietStore(current.store)) === JSON.stringify(quietStore(store))) return {
			ok: true,
			count: merged.length
		};
		try {
			await archiveBook(current);
		} catch {}
		await writeSharedBook({
			saved: data.saved,
			lots: merged,
			bills: data.bills ?? current.bills,
			mowings: data.mowings ?? current.mowings,
			board: data.board ?? current.board,
			store
		});
		return {
			ok: true,
			count: merged.length,
			shared: true,
			where: "shared"
		};
	}
	await writeSharedBook({
		saved: data.saved,
		lots: data.lots,
		bills: data.bills,
		mowings: data.mowings,
		board: data.board,
		store: data.store
	});
	return {
		ok: true,
		count: data.lots.length,
		shared: true,
		where: "shared"
	};
});
var saveBills_createServerFn_handler = createServerRpc({
	id: "8a5c096e51c7fa1603bcbebdffe4f71a0c7c825cc457d059b29c650e22041394",
	name: "saveBills",
	filename: "src/data/master.functions.ts"
}, (opts) => saveBills.__executeServer(opts));
var saveBills = createServerFn({ method: "POST" }).validator((data) => {
	if (!data || !Array.isArray(data.bills)) throw new Error("Bills need a list");
	return { bills: data.bills };
}).handler(saveBills_createServerFn_handler, async ({ data }) => {
	const current = await readSharedBook();
	const book = current && Array.isArray(current.lots) ? current : {
		saved: (/* @__PURE__ */ new Date()).toISOString(),
		lots: []
	};
	if (JSON.stringify(book.bills ?? null) === JSON.stringify(data.bills)) return { ok: true };
	await writeSharedBook({
		...book,
		saved: (/* @__PURE__ */ new Date()).toISOString(),
		bills: data.bills
	});
	return { ok: true };
});
var saveMowings_createServerFn_handler = createServerRpc({
	id: "af7d6386af86ff7e1e46913c237d29b24079d16eb53d52c4d5130cae25c217c0",
	name: "saveMowings",
	filename: "src/data/master.functions.ts"
}, (opts) => saveMowings.__executeServer(opts));
var saveMowings = createServerFn({ method: "POST" }).validator((data) => {
	if (!data || !Array.isArray(data.mowings)) throw new Error("Mowings need a list");
	return { mowings: data.mowings };
}).handler(saveMowings_createServerFn_handler, async ({ data }) => {
	const current = await readSharedBook();
	const book = current && Array.isArray(current.lots) ? current : {
		saved: (/* @__PURE__ */ new Date()).toISOString(),
		lots: []
	};
	if (JSON.stringify(book.mowings ?? null) === JSON.stringify(data.mowings)) return { ok: true };
	await writeSharedBook({
		...book,
		saved: (/* @__PURE__ */ new Date()).toISOString(),
		mowings: data.mowings
	});
	return { ok: true };
});
var saveBoard_createServerFn_handler = createServerRpc({
	id: "d369c18cc29680223a2bc5a4ac5ceadfe62a988c086856d0301f283a1c882af7",
	name: "saveBoard",
	filename: "src/data/master.functions.ts"
}, (opts) => saveBoard.__executeServer(opts));
var saveBoard = createServerFn({ method: "POST" }).validator((data) => {
	if (!data || !Array.isArray(data.board)) throw new Error("Board needs a list");
	return { board: data.board };
}).handler(saveBoard_createServerFn_handler, async ({ data }) => {
	const current = await readSharedBook();
	const book = current && Array.isArray(current.lots) ? current : {
		saved: (/* @__PURE__ */ new Date()).toISOString(),
		lots: []
	};
	if (JSON.stringify(book.board ?? null) === JSON.stringify(data.board)) return { ok: true };
	await writeSharedBook({
		...book,
		saved: (/* @__PURE__ */ new Date()).toISOString(),
		board: data.board
	});
	return { ok: true };
});
//#endregion
export { listVersions_createServerFn_handler, liveRegister_createServerFn_handler, readMaster_createServerFn_handler, restoreVersion_createServerFn_handler, saveBills_createServerFn_handler, saveBoard_createServerFn_handler, saveMowings_createServerFn_handler, writeMaster_createServerFn_handler };
