import { memo, useMemo, useState } from "react";
import { isRenterLot, type Lot, type LotStatus } from "@/data/lots";

function formatPhone(value?: string) {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  if (digits.length === 11 && digits.startsWith("1")) return `${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  return value ?? "";
}

function dollar(amount: number) {
  return amount.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export type RegisterCol =
  | { label: string; kind: "field"; field: keyof Lot }
  | { label: string; kind: "check"; field: "fridge" | "stove" | "washer" | "dryer" | "microwave" }
  | { label: string; kind: "homeIns" }
  | { label: string; kind: "insShare" }
  | { label: string; kind: "lotShare" }
  | { label: string; kind: "sewerShare" }
  | { label: string; kind: "waterShare" }
  | { label: string; kind: "garbageShare" }
  | { label: string; kind: "homeInsDate" }
  | { label: string; kind: "emptyCheck"; field: "readyPower" | "readyClean" | "readyInspected" }
  | { label: string; kind: "zillow" }
  | { label: string; kind: "zillowUrl" }
  | { label: string; kind: "homeWide" }
  | { label: string; kind: "first" }
  | { label: string; kind: "last" }
  | { label: string; kind: "status" }
  | { label: string; kind: "mow" }
  | { label: string; kind: "roofReplace" }
  | { label: string; kind: "dogs" }
  | { label: string; kind: "cats" }
  | { label: string; kind: "wiring" };

export const REGISTER_COLUMNS: RegisterCol[] = [
  { label: "Lot", kind: "field", field: "lot" },
  { label: "Address", kind: "field", field: "address" },
  { label: "Street", kind: "field", field: "street" },
  { label: "Name(s)", kind: "field", field: "name" },
  { label: "First name", kind: "first" },
  { label: "Last name", kind: "last" },
  { label: "Issues", kind: "field", field: "issues" },
  { label: "Status", kind: "status" },
  { label: "Maintenance", kind: "field", field: "maintenance" },
  { label: "Renter/Owner", kind: "field", field: "renter" },
  { label: "Rental Amount", kind: "field", field: "rent" },
  { label: "Lot rent", kind: "field", field: "lotRent" },
  { label: "Home rent", kind: "field", field: "homeRent" },
  { label: "08/2026", kind: "field", field: "rentInc2026" },
  { label: "08/2027", kind: "field", field: "rentInc2027" },
  { label: "Move-in", kind: "field", field: "moveIn" },
  { label: "Rent due", kind: "field", field: "rentDue" },
  { label: "Deposit", kind: "field", field: "deposit" },
  { label: "Balance", kind: "field", field: "balance" },
  { label: "Notice date", kind: "field", field: "noticeDate" },
  { label: "Notice note", kind: "field", field: "noticeNote" },
  { label: "Lease end", kind: "field", field: "leaseEnd" },
  { label: "Emergency name", kind: "field", field: "emergencyName" },
  { label: "Emergency phone", kind: "field", field: "emergencyPhone" },
  { label: "Court date", kind: "field", field: "courtDate" },
  { label: "Court note", kind: "field", field: "courtNote" },
  { label: "Waiting name", kind: "field", field: "waitName" },
  { label: "Waiting phone", kind: "field", field: "waitPhone" },
  { label: "Key", kind: "field", field: "key" },
  { label: "Phone Number", kind: "field", field: "phone" },
  { label: "Email", kind: "field", field: "email" },
  { label: "MOW", kind: "mow" },
  { label: "Late Rent", kind: "field", field: "lateRent" },
  { label: "Bounced Check", kind: "field", field: "bouncedCheck" },
  { label: "Guest", kind: "field", field: "guest" },
  { label: "Vehicle", kind: "field", field: "vehicle" },
  { label: "A/C Filter", kind: "field", field: "acFilter" },
  { label: "A/C Cleaning", kind: "field", field: "acCleaning" },
  { label: "A/C Service", kind: "field", field: "acService" },
  { label: "Roof age", kind: "field", field: "roofAge" },
  { label: "Roof material", kind: "field", field: "roofMaterial" },
  { label: "Roof installed", kind: "field", field: "roofInstalled" },
  { label: "Roof needs replaced", kind: "roofReplace" },
  { label: "Exterior Pressure Wash", kind: "field", field: "pressureWash" },
  { label: "Violations", kind: "field", field: "violations" },
  { label: "Refrigerator", kind: "check", field: "fridge" },
  { label: "Stove", kind: "check", field: "stove" },
  { label: "Washer", kind: "check", field: "washer" },
  { label: "Dryer", kind: "check", field: "dryer" },
  { label: "Microwave", kind: "check", field: "microwave" },
  { label: "Dogs", kind: "dogs" },
  { label: "Cats", kind: "cats" },
  { label: "Home wiring insurance", kind: "wiring" },
  { label: "Home insurance", kind: "homeIns" },
  { label: "Yearly insurance cost", kind: "insShare" },
  { label: "Yearly taxes", kind: "lotShare" },
  { label: "Yearly sewer", kind: "sewerShare" },
  { label: "Yearly water", kind: "waterShare" },
  { label: "Yearly garbage", kind: "garbageShare" },
  { label: "Insurance expires", kind: "homeInsDate" },
  { label: "Power on", kind: "emptyCheck", field: "readyPower" },
  { label: "Cleaned", kind: "emptyCheck", field: "readyClean" },
  { label: "Inspected", kind: "emptyCheck", field: "readyInspected" },
  { label: "Listed on Zillow", kind: "zillow" },
  { label: "Zillow link", kind: "zillowUrl" },
  { label: "Year", kind: "field", field: "homeYear" },
  { label: "Make", kind: "field", field: "homeMake" },
  { label: "Model", kind: "field", field: "homeModel" },
  { label: "Width", kind: "field", field: "homeWidth" },
  { label: "Length", kind: "field", field: "homeLength" },
  { label: "Single or double", kind: "homeWide" },
  { label: "Inspection date", kind: "field", field: "inspectionDate" },
  { label: "Inspection notes", kind: "field", field: "inspectionNotes" },
];

export const SHORT_COLUMNS: RegisterCol[] = [
  { label: "Lot", kind: "field", field: "lot" },
  { label: "Address", kind: "field", field: "address" },
  { label: "Street", kind: "field", field: "street" },
  { label: "Name", kind: "field", field: "name" },
  { label: "MOW", kind: "mow" },
  { label: "Rent", kind: "field", field: "rent" },
  { label: "Notes", kind: "field", field: "issues" },
];

export const HOME_COLUMNS: RegisterCol[] = [
  { label: "Lot", kind: "field", field: "lot" },
  { label: "Address", kind: "field", field: "address" },
  { label: "Street", kind: "field", field: "street" },
  { label: "Name(s)", kind: "field", field: "name" },
  { label: "Year", kind: "field", field: "homeYear" },
  { label: "Make", kind: "field", field: "homeMake" },
  { label: "Model", kind: "field", field: "homeModel" },
  { label: "Width", kind: "field", field: "homeWidth" },
  { label: "Length", kind: "field", field: "homeLength" },
  { label: "Single or double", kind: "homeWide" },
];

export function lotCostShares(lots: Lot[]) {
  return splitPool(lots, 30000);
}

export function insuranceShares(lots: Lot[]) {
  return splitPool(
    lots.filter((lot) => lot.homeIns === "Yes"),
    7000,
  );
}

function splitPool(lots: Lot[], dollars: number) {
  const shares = new Map<string, number>();
  if (!lots.length) return shares;
  const cents = dollars * 100;
  const base = Math.floor(cents / lots.length);
  let extra = cents - base * lots.length;
  for (const lot of lots) {
    const share = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    shares.set(lot.id, share / 100);
  }
  return shares;
}

export function sewerShares(lots: Lot[]) {
  return splitPool(lots, 30000);
}

export function waterShares(lots: Lot[]) {
  return splitPool(lots, 30000);
}

export function garbageShares(lots: Lot[]) {
  return splitPool(lots, 30000);
}

function registerText(item: Lot, col: RegisterCol): string {
  if (col.kind === "check") {
    const raw = String(item[col.field] ?? "").trim().toLowerCase();
    return raw !== "" && raw !== "no" ? "Yes" : "";
  }
  if (col.kind === "status") return item.status;
  if (col.kind === "mow") return item.noMow === "Owe" || item.noMow === "NO-OWE" ? "Owe-Mow" : item.noMow === "Yes" || item.noMow === "No" || item.noMow === "Owe-Mow" || item.noMow === "Unmowed" ? item.noMow : "";
  if (col.kind === "first" || col.kind === "last") {
    const parts = nameParts(item.name);
    return col.kind === "first" ? parts.first : parts.last;
  }
  if (col.kind === "dogs" || col.kind === "cats") {
    const value = item[col.kind];
    return value === "1" || value === "2" ? value : "";
  }
  if (col.kind === "homeIns" || col.kind === "homeInsDate") {
    if (!isRenterLot(item)) return "—";
    if (col.kind === "homeInsDate") return item.homeInsDate ?? "";
    return item.homeIns === "Yes" || item.homeIns === "No" ? item.homeIns : "";
  }
  if (col.kind === "emptyCheck" || col.kind === "zillow" || col.kind === "zillowUrl") {
    if (item.status !== "Empty") return "—";
    if (col.kind === "emptyCheck") return item[col.field] === "Yes" ? "Yes" : "";
    if (col.kind === "zillow") return item.zillow === "Yes" || item.zillow === "No" ? item.zillow : "";
    return item.zillowUrl ?? "";
  }
  if (col.kind === "roofReplace") return item.roofReplace === "Yes" || item.roofReplace === "No" ? item.roofReplace : "";
  if (col.kind === "wiring") return item.wiring === "Yes" || item.wiring === "No" ? item.wiring : "";
  if (col.kind === "homeWide") return item.homeWide === "Single Wide" || item.homeWide === "Double Wide" ? item.homeWide : "";
  if (col.kind === "field") {
    const raw = item[col.field];
    if (typeof raw !== "string") return "";
    if (col.field === "phone" || col.field === "emergencyPhone" || col.field === "waitPhone") return formatPhone(raw);
    return raw;
  }
  return "";
}

const RegisterCell = memo(function RegisterCell({
  item,
  col,
  onSave,
  live,
}: {
  item: Lot;
  col: RegisterCol;
  onSave: (next: Lot) => void;
  live: boolean;
}) {
  if (!live) return <td>{registerText(item, col)}</td>;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  if (col.kind === "check") {
    const raw = String(item[col.field] ?? "").trim().toLowerCase();
    const on = raw !== "" && raw !== "no";
    return (
      <td onClick={stop}>
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onSave({ ...item, [col.field]: e.target.checked ? "Yes" : "" })}
        />
      </td>
    );
  }
  if (col.kind === "status") {
    return (
      <td onClick={stop}>
        <select
          className="cell-edit"
          value={item.status}
          onChange={(e) => {
            const status: LotStatus =
              e.target.value === "Empty" || e.target.value === "Open" || e.target.value === "Eviction"
                ? e.target.value
                : "Occupied";
            onSave({ ...item, status });
          }}
        >
          <option>Occupied</option>
          <option>Empty</option>
          <option>Open</option>
          <option>Eviction</option>
        </select>
      </td>
    );
  }
  if (col.kind === "mow") {
    return (
      <td onClick={stop}>
        <select
          className="cell-edit"
          value={item.noMow === "Yes" || item.noMow === "No" || item.noMow === "Owe-Mow" || item.noMow === "Owe" || item.noMow === "NO-OWE" || item.noMow === "Unmowed" ? (item.noMow === "Owe" || item.noMow === "NO-OWE" ? "Owe-Mow" : item.noMow) : ""}
          onChange={(e) => {
            const noMow = e.target.value;
            const owed = Number((item.mowCost ?? "").replace(/[$,\s]/g, ""));
            onSave({ ...item, noMow: Number.isFinite(owed) && owed > 72 ? "Owe-Mow" : noMow });
          }}
        >
          <option value="">—</option>
          <option>Yes</option>
          <option>No</option>
          <option>Owe-Mow</option>
          <option>Unmowed</option>
        </select>
      </td>
    );
  }
  if (col.kind === "roofReplace") {
    const value = item.roofReplace === "Yes" || item.roofReplace === "No" ? item.roofReplace : "";
    return (
      <td onClick={stop}>
        <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, roofReplace: e.target.value })}>
          <option value="">—</option>
          <option>Yes</option>
          <option>No</option>
        </select>
      </td>
    );
  }
  if (col.kind === "wiring") {
    const value = item.wiring === "Yes" || item.wiring === "No" ? item.wiring : "";
    return (
      <td onClick={stop}>
        <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, wiring: e.target.value })}>
          <option value="">—</option>
          <option>Yes</option>
          <option>No</option>
        </select>
      </td>
    );
  }
  if (col.kind === "homeIns" || col.kind === "homeInsDate") {
    if (!isRenterLot(item)) return <td onClick={stop}>—</td>;
    if (col.kind === "homeInsDate") {
      return (
        <td onClick={stop}>
          <input
            className="cell-edit"
            type="date"
            value={item.homeInsDate ?? ""}
            onChange={(e) => onSave({ ...item, homeInsDate: e.target.value })}
          />
        </td>
      );
    }
    const value = item.homeIns === "Yes" || item.homeIns === "No" ? item.homeIns : "";
    return (
      <td onClick={stop}>
        <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, homeIns: e.target.value })}>
          <option value="">—</option>
          <option>Yes</option>
          <option>No</option>
        </select>
      </td>
    );
  }
  if (col.kind === "emptyCheck" || col.kind === "zillow" || col.kind === "zillowUrl") {
    if (item.status !== "Empty") return <td onClick={stop}>—</td>;
    if (col.kind === "emptyCheck") {
      const on = item[col.field] === "Yes";
      return (
        <td onClick={stop}>
          <input type="checkbox" checked={on} onChange={(e) => onSave({ ...item, [col.field]: e.target.checked ? "Yes" : "" })} />
        </td>
      );
    }
    if (col.kind === "zillow") {
      const value = item.zillow === "Yes" || item.zillow === "No" ? item.zillow : "";
      return (
        <td onClick={stop}>
          <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, zillow: e.target.value })}>
            <option value="">—</option>
            <option>Yes</option>
            <option>No</option>
          </select>
        </td>
      );
    }
    return (
      <td onClick={stop}>
        <input className="cell-edit" value={item.zillowUrl ?? ""} onChange={(e) => onSave({ ...item, zillowUrl: e.target.value })} />
      </td>
    );
  }
  if (col.kind === "dogs" || col.kind === "cats") {
    const value = item[col.kind] === "1" || item[col.kind] === "2" ? item[col.kind] : "";
    return (
      <td onClick={stop}>
        <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, [col.kind]: e.target.value })}>
          <option value="">—</option>
          <option value="1">1</option>
          <option value="2">2</option>
        </select>
      </td>
    );
  }
  if (col.kind === "first" || col.kind === "last") {
    const parts = nameParts(item.name);
    const value = col.kind === "first" ? parts.first : parts.last;
    return (
      <td onClick={stop}>
        <input
          className="cell-edit"
          value={value}
          onChange={(e) =>
            onSave({
              ...item,
              name: col.kind === "first" ? joinName(parts.last, e.target.value) : joinName(e.target.value, parts.first),
            })
          }
        />
      </td>
    );
  }
  if (col.kind === "homeWide") {
    const value = item.homeWide === "Single Wide" || item.homeWide === "Double Wide" ? item.homeWide : "";
    return (
      <td onClick={stop}>
        <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, homeWide: e.target.value })}>
          <option value="">—</option>
          <option>Single Wide</option>
          <option>Double Wide</option>
        </select>
      </td>
    );
  }
  if (col.kind === "field" && col.field === "renter") {
    const value = ["Renter", "Owner", "Rent-to-Own"].includes(item.renter) ? item.renter : "";
    return (
      <td onClick={stop}>
        <select className="cell-edit" value={value} onChange={(e) => onSave({ ...item, renter: e.target.value })}>
          <option value="">—</option>
          <option>Renter</option>
          <option>Owner</option>
          <option>Rent-to-Own</option>
        </select>
      </td>
    );
  }
  if (col.kind !== "field") return <td onClick={stop}>—</td>;
  const field = col.field;
  return (
    <td onClick={stop}>
      <input
        className="cell-edit"
        value={String(item[field] ?? "")}
        onChange={(e) => onSave({ ...item, [field]: e.target.value })}
      />
    </td>
  );
});

export function nameParts(name?: string): { first: string; last: string } {
  const raw = (name ?? "").trim();
  if (!raw) return { first: "", last: "" };
  const comma = raw.indexOf(",");
  if (comma >= 0) return { last: raw.slice(0, comma).trim(), first: raw.slice(comma + 1).trim() };
  return { first: "", last: raw };
}

export function joinName(last: string, first: string) {
  const l = last.trim();
  const f = first.trim();
  if (l && f) return `${l}, ${f}`;
  return l || f;
}

export function neighbors(lots: Lot[], lot: Lot) {
  const street = (lot.street ?? "").trim().toLowerCase();
  const same = lots.filter((item) => (item.street ?? "").trim().toLowerCase() === street);
  const list = (same.length > 0 ? same : lots).slice().sort((a, b) => {
    const na = Number(a.lot);
    const nb = Number(b.lot);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return (a.address ?? "").localeCompare(b.address ?? "", undefined, { numeric: true });
  });
  const index = list.findIndex((item) => item.id === lot.id);
  return {
    prev: index > 0 ? list[index - 1] : null,
    next: index >= 0 && index < list.length - 1 ? list[index + 1] : null,
  };
}

export function isOutsideLot(lot: Lot) {
  return lot.id === "4053-Bonnie Drive" || lot.id === "1471-Lake Drive" || lot.id === "3530-Magnolia Terrace Ave" || /\(outside park\)/i.test(lot.lot);
}

export function parkLotOrder(a: Lot, b: Lot) {
  const aEnd = a.id === "130.5" ? 1 : 0;
  const bEnd = b.id === "130.5" ? 1 : 0;
  if (aEnd !== bEnd) return aEnd - bEnd;
  return byStreetAddress(a, b);
}

export function outsideLotOrder(a: Lot, b: Lot) {
  const rank = (lot: Lot) => (lot.address === "4053" ? 0 : lot.address === "1471" ? 1 : lot.address === "3530" ? 2 : 3);
  return rank(a) - rank(b) || a.address.localeCompare(b.address, undefined, { numeric: true });
}

export function streetGroup(street: string) {
  const name = street.toLowerCase();
  if (name.includes("jaleen")) return { rank: 0, label: "Jaleen" };
  if (name.includes("denise")) return { rank: 1, label: "Denise" };
  if (name.includes("leon")) return { rank: 2, label: "Leon" };
  if (name.includes("michelle")) return { rank: 3, label: "Michelle" };
  if (name.includes("kirkwood")) return { rank: 4, label: "Kirkwood" };
  return { rank: 5, label: street.trim() || "Other" };
}

export function byStreetAddress(a: Lot, b: Lot) {
  const ga = streetGroup(a.street);
  const gb = streetGroup(b.street);
  if (ga.rank !== gb.rank) return ga.rank - gb.rank;
  if (ga.label !== gb.label) return ga.label.localeCompare(gb.label);
  const address = a.address.localeCompare(b.address, undefined, { numeric: true });
  if (address) return address;
  return a.lot.localeCompare(b.lot, undefined, { numeric: true });
}

export function RegisterTable({
  lots,
  columns,
  visibleIds,
  selected,
  picked,
  onPick,
  onPickAll,
  onChoose,
  onSave,
}: {
  lots: Lot[];
  columns: RegisterCol[];
  visibleIds: Set<string>;
  selected: string | null;
  picked: Set<string>;
  onPick: (id: string, on: boolean) => void;
  onPickAll: (ids: string[], on: boolean) => void;
  onChoose: (id: string) => void;
  onSave: (next: Lot) => void;
}) {
  const [rowCap, setRowCap] = useState(40);
  const pins = columns.findIndex((col) => col.label.startsWith("Name")) + 1;
  const shares = useMemo(() => insuranceShares(lots), [lots]);
  const taxes = useMemo(() => lotCostShares(lots), [lots]);
  const sewer = useMemo(() => sewerShares(lots), [lots]);
  const water = useMemo(() => waterShares(lots), [lots]);
  const garbage = useMemo(() => garbageShares(lots), [lots]);
  const ids = lots.map((item) => item.id);
  const allOn = ids.length > 0 && ids.every((id) => picked.has(id));
  return (
    <table className={`register has-pick pin-${pins >= 4 ? 4 : 3}`}>
      <thead>
        <tr>
          <th className="pick-col">
            <input
              type="checkbox"
              aria-label="Select all rows"
              checked={allOn}
              onChange={(event) => onPickAll(ids, event.target.checked)}
              onClick={(event) => event.stopPropagation()}
            />
          </th>
          {columns.map((col) => (
            <th key={col.label}>{col.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lots.slice(0, rowCap).map((item) => (
          <tr key={item.id} data-hit={visibleIds.has(item.id)} aria-selected={selected === item.id} onClick={() => onChoose(item.id)}>
            <td className="pick-col" onClick={(event) => event.stopPropagation()}>
              <input
                type="checkbox"
                aria-label={`Select ${item.name || item.lot}`}
                checked={picked.has(item.id)}
                onChange={(event) => onPick(item.id, event.target.checked)}
              />
            </td>
            {columns.map((col) =>
              col.kind === "insShare" || col.kind === "lotShare" || col.kind === "sewerShare" || col.kind === "waterShare" || col.kind === "garbageShare" ? (
                <td key={col.label}>
                  {col.kind === "insShare" && !shares.has(item.id)
                    ? ""
                    : dollar(
                        (col.kind === "insShare"
                          ? shares
                          : col.kind === "lotShare"
                            ? taxes
                            : col.kind === "sewerShare"
                              ? sewer
                              : col.kind === "waterShare"
                                ? water
                                : garbage
                        ).get(item.id) ?? 0,
                      )}
                </td>
              ) : (
                <RegisterCell key={col.label} item={item} col={col} onSave={onSave} live={selected === item.id} />
              ),
            )}
          </tr>
        ))}
        {lots.length > rowCap ? (
          <tr>
            <td colSpan={columns.length + 1}>
              <button type="button" onClick={() => setRowCap((cap) => cap + 40)}>Show {Math.min(40, lots.length - rowCap)} more</button>
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}

