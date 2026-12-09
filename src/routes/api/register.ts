import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";

async function readLiveBook() {
  const copies: { lots?: unknown[]; saved?: string }[] = [];
  try {
    const sql = await getSql();
    const rows = await sql<{ book: { lots?: unknown[]; saved?: string } | string }>`select book from magnolia_register where id = 1`;
    const raw = rows[0]?.book;
    const book = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (book && Array.isArray(book.lots)) copies.push(book);
  } catch { /* fall through to the file copy */ }
  try {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    for (const file of [join(process.cwd(), "data/magnolia-master.json"), join("/tmp", "data/magnolia-master.json"), join(process.cwd(), "public/magnolia-register.json")]) {
      try {
        const parsed = JSON.parse(await readFile(file, "utf8"));
        if (parsed && Array.isArray(parsed.lots)) copies.push(parsed);
      } catch { /* try the next copy */ }
    }
  } catch { /* no file copy */ }
  return copies.reduce<{ lots?: unknown[]; saved?: string } | null>((best, book) => {
    if (!best?.lots?.length) return book;
    if (!book.lots?.length) return best;
    return (book.saved || "") > (best.saved || "") ? book : best;
  }, null) ?? { lots: [] };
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