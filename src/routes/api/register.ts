import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";

async function readLiveBook() {
  try {
    const sql = await getSql();
    const rows = await sql<{ book: { lots?: unknown[]; saved?: string } | string }>`select book from magnolia_register where id = 1`;
    const raw = rows[0]?.book;
    const book = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (book && Array.isArray(book.lots)) return book;
  } catch { /* fall through to the file copy */ }
  try {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    for (const file of [join(process.cwd(), "data/magnolia-master.json"), join("/tmp", "data/magnolia-master.json")]) {
      try {
        const parsed = JSON.parse(await readFile(file, "utf8"));
        if (parsed && Array.isArray(parsed.lots)) return parsed;
      } catch { /* try the next copy */ }
    }
  } catch { /* no file copy */ }
  return { lots: [] };
}

export const Route = createFileRoute("/api/register")({
  server: {
    handlers: {
      GET: async () => {
        const book = await readLiveBook();
        return new Response(JSON.stringify(book), {
          headers: {
            "content-type": "application/json",
            "cache-control": "no-store",
            "access-control-allow-origin": "*",
          },
        });
      },
    },
  },
});