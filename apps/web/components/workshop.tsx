"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  PackageCheck,
  ShoppingBag,
  Store,
  Truck,
  ClipboardCheck,
  Search,
  MapPin,
} from "lucide-react";
import { etaMinFor } from "@purza/core";
import { Glyph, Ribbon } from "@/components/brand/graphics";
import { Recap } from "@/components/recap";
import { PartFinder, useText } from "@/components/landing/playground";
import { formatDistance, formatElapsedMs, formatPaise } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";
import {
  normaliser,
  transition,
  fresh,
  itemFrom,
  leads,
  sample,
  defaultPrice,
  preview,
  ordered,
  isAlternative,
  type Command,
  type Item,
  type Workspace,
  type Order,
} from "@/lib/workshop";
const label = (id: string) => normaliser.part(id)?.designation ?? id;
const key = "purza-workshop-v1";
const local = (): Workspace => JSON.parse(localStorage.getItem(key) ?? "null") ?? fresh();
function useWorkshop(database: boolean) {
  const [state, setState] = useState<Workspace | null>(null),
    [error, fail] = useState(""),
    [busy, working] = useState(false);
  const id = useRef(""),
    lock = useRef(false);
  async function run(action?: Command) {
    if (lock.current) return false;
    lock.current = true;
    working(true);
    fail("");
    try {
      let updated: Workspace;
      if (database) {
        const r = await fetch("/api/workshop", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: id.current, revision: state?.revision ?? 0, action }),
          signal: AbortSignal.timeout(9000),
        });
        const data = await r.json();
        if (!r.ok) {
          if (data.state) setState(data.state);
          throw Error(data.message ?? data.error?.message ?? "Unable to save. Please retry.");
        }
        updated = data;
      } else {
        const latest = local();
        if (action && latest.revision !== state?.revision) {
          setState(latest);
          throw Error("Updated in another tab. Check the latest values.");
        }
        updated = action ? transition(latest, action) : latest;
        if (action) localStorage.setItem(key, JSON.stringify(updated));
      }
      setState(updated);
      return true;
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to open the demo.");
      return false;
    } finally {
      lock.current = false;
      working(false);
    }
  }
  useEffect(() => {
    const refresh = () => void run();
    try {
      id.current = localStorage.getItem(key + "-id") || crypto.randomUUID();
      localStorage.setItem(key + "-id", id.current);
    } catch {
      fail("Allow browser storage to use the workshop.");
      return;
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [database]);
  return { state, error, busy, run };
}
type Controls = { state: Workspace; busy: boolean; run: (a: Command) => Promise<boolean> };
export function Workshop({
  role,
  initial,
  qty,
  database,
}: {
  role: "buyer" | "supplier";
  initial: string;
  qty: number;
  database: boolean;
}) {
  const l = useText(),
    { t } = useLocale();
  const { state, error, busy, run } = useWorkshop(database);
  const buyer = role === "buyer",
    order = state?.order;
  const [editing, edit] = useState(!!initial && buyer),
    [adding, add] = useState(!!initial && !buyer);
  const [registerKey, resetRegister] = useState(0);
  const title = buyer
    ? l("Find a spare", "पार्ट खोजें", "पार्ट शोधा")
    : l("Supplier desk", "सप्लायर डेस्क", "पुरवठादार कक्ष");
  const reserved = !!order?.reservation && !order.delivered;
  const listing = !!order && !editing;
  const step = reserved
    ? 3
    : adding
      ? 0
      : editing
        ? 1
        : order?.delivered
          ? 4
          : listing
            ? 2
            : buyer
              ? 1
              : 0;
  const controls = state ? { state, busy, run } : null;
  return (
    <main className="work wrap" data-role={role}>
      <div className="work-head">
        <div>
          <div className="eyebrow">
            {l("Demo workspace", "डेमो कार्यक्षेत्र", "डेमो कार्यक्षेत्र")} ·{" "}
            {database ? "Postgres" : "Browser"} · Nagpur
          </div>
          <h1 className="display">
            {title}
            <Glyph kind={buyer ? 2 : 0} />
          </h1>
        </div>
        <nav className="role-switch" aria-label="Switch role">
          <Link aria-current={!buyer ? "page" : undefined} href="/supplier">
            <Store size={16} />
            {l("Supplier", "सप्लायर", "पुरवठादार")}
          </Link>
          <Link aria-current={buyer ? "page" : undefined} href="/buyer">
            <ShoppingBag size={16} />
            {l("Buyer", "खरीदार", "खरेदीदार")}
          </Link>
        </nav>
      </div>
      <ol className="flow-track">
        {[
          l("Stock", "स्टॉक", "साठा"),
          t.play.part,
          l("Quote", "भाव", "दर"),
          l("Reserve", "बुक", "राखीव"),
          l("Receipt", "रसीद", "पावती"),
        ].map((x, i) => (
          <li key={i} data-on={step >= i}>
            <span>{i < step ? "✓" : i + 1}</span>
            {x}
          </li>
        ))}
      </ol>
      {error && (
        <div className="notice warn" role="alert">
          {error}{" "}
          <button className="underline" onClick={() => void run()}>
            {t.room.retry}
          </button>
        </div>
      )}
      {!controls ? (
        <div className="panel" aria-busy={busy}>
          {busy ? "Loading…" : t.room.error}
        </div>
      ) : (
        <div className="workspace">
          <div className="stack view-step" key={String(editing) + String(adding) + step}>
            {order?.reservation && (!order.delivered || (!editing && !adding)) ? (
              <Handover {...controls} order={order} buyer={buyer} />
            ) : buyer ? (
              !order || editing ? (
                <section className="panel stack">
                  <h3>
                    <Search />
                    {l("What do you need?", "क्या चाहिए?", "काय हवे आहे?")}
                  </h3>
                  <PartFinder
                    initial={initial || "SKF 6205 2RS 2 pcs"}
                    initialQty={qty}
                    busy={busy}
                    submit={async (request) => {
                      if (await run({ kind: "search", request })) {
                        edit(false);
                        if (initial) window.history.replaceState(null, "", "/buyer");
                      }
                    }}
                  />
                </section>
              ) : (
                <Offers {...controls} order={order} change={() => edit(true)} />
              )
            ) : order && !adding && !order.delivered ? (
              <SupplierReply {...controls} order={order} add={() => add(true)} />
            ) : null}
            {!buyer && !reserved && (!order || adding) && (
              <Register
                key={registerKey}
                {...controls}
                initial={
                  (!registerKey && initial) ||
                  (adding && order ? marking(order.request.part, order.request.brand) : "")
                }
                done={() => {
                  if (order) add(false);
                  if (initial) window.history.replaceState(null, "", "/supplier");
                }}
              />
            )}
          </div>
          <aside className="stack">
            <div className="panel inventory">
              <h3>
                <PackageCheck size={22} />
                {l("Published stock", "प्रकाशित स्टॉक", "प्रकाशित साठा")}
              </h3>
              {Object.values(controls.state.inventory).length === 0 ? (
                <p>
                  {l(
                    "No rows published yet. Start with the sample register in the supplier desk.",
                    "सप्लायर डेस्क से नमूना सूची डालें।",
                    "पुरवठादार कक्षातून नमुना यादी भरा.",
                  )}
                </p>
              ) : (
                Object.values(controls.state.inventory).map((item) => {
                  const held =
                    reserved &&
                    order?.reservation?.offer.shop === "local" &&
                    order.request.part === item.part
                      ? order.request.qty
                      : 0;
                  return (
                    <div key={item.part} className="shelf">
                      <div>
                        <b>
                          {item.brand} {label(item.part)}
                        </b>
                        <small>
                          {formatPaise(item.price)} / pc · {item.qty - held}{" "}
                          {l("available", "उपलब्ध", "उपलब्ध")}
                          {held > 0 && ` · ${held} held`}
                        </small>
                      </div>
                      {!reserved && item.qty > 0 ? (
                        <Link
                          className="go"
                          aria-label={t.nav.cta + " " + label(item.part)}
                          href={{
                            pathname: "/buyer",
                            query: {
                              part: marking(item.part, item.brand),
                              qty: Math.min(item.qty, 2),
                            },
                          }}
                        >
                          <ArrowRight size={18} />
                        </Link>
                      ) : (
                        <b>{held ? "✓" : "—"}</b>
                      )}
                    </div>
                  );
                })
              )}
              {!reserved &&
                (buyer ? (
                  <Link href="/supplier" className="text-link">
                    {t.nav.suppliers} →
                  </Link>
                ) : (
                  <button
                    className="text-link"
                    onClick={() => {
                      const row = document.querySelector(".register-row");
                      if (row) row.scrollIntoView({ block: "center" });
                      else {
                        resetRegister((n) => n + 1);
                        add(true);
                        window.scrollTo({ top: 0 });
                      }
                    }}
                  >
                    {l("Update inventory", "स्टॉक बदलें", "साठा बदला")} →
                  </button>
                ))}
            </div>
            <section className="panel fineprint">
              <Ribbon />
              <div className="eyebrow">{l("How to try it", "कैसे आज़माएँ", "कसे वापरावे")}</div>
              <p>
                {l(
                  "Play both roles here. Publish a real quantity for a fictional shop, request the same part, then switch roles to quote and verify the handover.",
                  "दोनों भूमिकाएँ आज़माएँ। स्टॉक भरें, वही पार्ट खोजें, फिर भाव भेजकर हैंडओवर पूरा करें।",
                  "दोन्ही भूमिका वापरा. साठा भरा, तोच पार्ट शोधा, दर पाठवा आणि हस्तांतरण पूर्ण करा.",
                )}
              </p>
              <p>
                {l(
                  "Simulated orders only. No payment or external messages.",
                  "केवल डेमो। कोई भुगतान या बाहरी संदेश नहीं।",
                  "फक्त डेमो. पैसे किंवा बाहेरील संदेश नाहीत.",
                )}
              </p>
              <small>
                {l("Handovers", "डिलीवरी", "वितरण")} · {controls.state.completed}
              </small>
            </section>
            {order && !order.delivered && (
              <button
                disabled={busy}
                className="text-link"
                onClick={() => void run({ kind: "close" })}
              >
                {reserved
                  ? l("Release reservation", "बुकिंग छोड़ें", "आरक्षण सोडा")
                  : l("Close this request", "अनुरोध बंद करें", "मागणी बंद करा")}
              </button>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
function marking(id: string, brand: string) {
  const part = normaliser.part(id)!;
  return [
    brand,
    part.designation,
    part.family === "oil_seal" ? "oil seal" : part.family === "v_belt" ? "belt" : "bearing",
  ]
    .filter(Boolean)
    .join(" ");
}
function draft(source: string) {
  return preview(source)
    .slice(0, 200)
    .map((row) => {
      const part = row.partGuess?.canonicalPartId ?? "";
      return {
        raw: row.rawText,
        text: row.rawText.split(" · Qty ")[0]!,
        qty: row.qty === null ? "" : String(row.qty),
        price: part ? String(defaultPrice(part) / 100) : "",
        skip: false,
        review: row.needsReview,
      };
    });
}
function Register({
  initial,
  done,
  state,
  busy,
  run,
}: Controls & { initial: string; done: () => void }) {
  const l = useText(),
    { t } = useLocale();
  const shelf = Object.values(state.inventory).slice(0, 200);
  const [source, set] = useState(() =>
    initial
      ? "Part,Qty\n" + initial + ","
      : shelf.length
        ? ["Part,Qty", ...shelf.map((i) => marking(i.part, i.brand) + "," + i.qty)].join("\n")
        : sample,
  );
  const [rows, show] = useState(() =>
      draft(source).map((row, i) =>
        !initial && shelf[i] ? { ...row, price: String(shelf[i].price / 100) } : row,
      ),
    ),
    [saved, save] = useState<Item[]>([]),
    [problem, report] = useState("");
  const items = rows
    .filter((r) => !r.skip)
    .map((r) => {
      const item = itemFrom(r.text, Number(r.qty)),
        price = Math.round(Number(r.price) * 100);
      return item && /^\d{1,5}$/.test(r.qty) && price > 0 && Number.isSafeInteger(price)
        ? { ...item, price }
        : null;
    });
  const valid = items.length > 0 && items.every(Boolean);
  function patch(i: number, change: Partial<(typeof rows)[number]>) {
    show(rows.map((r, j) => (i === j ? { ...r, ...change } : r)));
  }
  function parse(s: string) {
    set(s);
    const result = draft(s);
    show(result);
    report(result.length ? "" : "No rows found. Paste a part number and quantity.");
    save([]);
  }
  async function publish() {
    if (!valid) return;
    const selected = items.filter((x): x is Item => !!x);
    if (await run({ kind: "publish", items: selected })) {
      save(selected);
      done();
    }
  }
  if (saved.length) {
    const first = saved.find((r) => r.qty > 0);
    return (
      <div className="panel stack">
        <h3>
          <CheckCircle2 />
          {saved.length} {l("rows published", "पंक्तियाँ प्रकाशित", "नोंदी प्रकाशित")}
        </h3>
        <p>
          {l(
            "Reviewed today. This shop can now appear in matching searches for the parts in stock.",
            "आज जाँचा गया। खरीदार अब इन पार्ट्स को खोज सकते हैं।",
            "आज तपासले. खरेदीदार आता हे पार्ट शोधू शकतात.",
          )}
        </p>
        {first && (
          <Link
            className="action dark"
            href={{
              pathname: "/buyer",
              query: { part: marking(first.part, first.brand), qty: Math.min(2, first.qty) },
            }}
          >
            {l("Continue as buyer", "खरीदार बनें", "खरेदीदार व्हा")} · {label(first.part)}{" "}
            <ArrowRight size={18} />
          </Link>
        )}
        <button className="text-link" onClick={() => save([])}>
          {l("Edit stock", "स्टॉक संपादित करें", "साठा संपादित करा")}
        </button>
      </div>
    );
  }
  return (
    <section className="panel stack">
      <h3>
        <FileSpreadsheet />
        {l("Review your register", "रजिस्टर जाँचें", "रजिस्टर तपासा")}
      </h3>
      <p>
        {source === sample
          ? l(
              "Sample register · The first quantity is unclear. Check the shelf and enter a count, or skip the row. Prices are editable examples in rupees.",
              "नमूना रजिस्टर · पहली मात्रा स्पष्ट नहीं है। गिनती डालें या पंक्ति छोड़ें। भाव रुपये में है।",
              "नमुना रजिस्टर · पहिले प्रमाण अस्पष्ट आहे. संख्या भरा किंवा ओळ वगळा. दर रुपयांत आहेत.",
            )
          : l(
              "Check the part, quantity and price per piece before publishing.",
              "पार्ट, मात्रा और प्रति पीस भाव की जाँच करें।",
              "पार्ट, प्रमाण व नगाचा दर तपासा.",
            )}
      </p>
      <details>
        <summary>
          {l("Paste a list or import CSV", "सूची पेस्ट करें या CSV डालें", "यादी पेस्ट करा किंवा CSV घ्या")}
        </summary>
        <div className="stack mt-4">
          <textarea
            aria-label="Stock list"
            rows={5}
            value={source}
            onChange={(e) => set(e.target.value)}
          />
          <input
            aria-label="Import CSV"
            type="file"
            accept=".csv,.tsv,.txt"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                if (f.size > 200000) return report("Please use a smaller file.");
                parse(await f.text());
              }
            }}
          />
          <div className="chips">
            <button onClick={() => parse(source)}>Preview</button>
            <button onClick={() => parse(sample)}>Sample CSV</button>
          </div>
          <small>
            First 200 rows · CSV, TSV or text. Telegram also supports Excel and configured register
            scans.
          </small>
        </div>
      </details>
      {problem && <p role="alert">{problem}</p>}
      <div>
        {rows.map((r, i) => {
          const part = itemFrom(r.text, Number(r.qty)),
            known = part && state.inventory[part.part];
          return (
            <div key={i} className="register-row" data-skip={r.skip}>
              <div className="full flex justify-between items-center gap-2">
                <small>
                  {r.raw} {known && "· " + known.qty + " on hand"}
                </small>
                <button className="text-link" onClick={() => patch(i, { skip: !r.skip })}>
                  {r.skip ? l("Restore", "वापस लें", "परत") : l("Skip", "छोड़ें", "वगळा")}
                </button>
              </div>
              {!r.skip && (
                <>
                  <label>
                    {t.play.part}
                    <input
                      aria-label={t.play.part + " " + (i + 1)}
                      value={r.text}
                      onChange={(e) => patch(i, { text: e.target.value })}
                    />
                  </label>
                  <label>
                    {t.play.qty}
                    <input
                      type="number"
                      min="0"
                      max="99999"
                      step="1"
                      aria-label={t.play.qty + " " + (i + 1)}
                      placeholder="?"
                      aria-invalid={r.qty === ""}
                      value={r.qty}
                      onChange={(e) => patch(i, { qty: e.target.value })}
                    />
                  </label>
                  <label>
                    ₹ / pc
                    <input
                      type="number"
                      min=".01"
                      step=".01"
                      aria-label={"Price " + (i + 1)}
                      value={r.price}
                      onChange={(e) => patch(i, { price: e.target.value })}
                    />
                  </label>
                  <small className="full">
                    {part
                      ? "✓ " + label(part.part)
                      : l("Check the marking", "नंबर जाँचें", "क्रमांक तपासा")}{" "}
                    {r.review &&
                      !r.qty &&
                      " · " + l("Quantity required", "मात्रा चाहिए", "संख्या हवी")}
                  </small>
                </>
              )}
            </div>
          );
        })}
      </div>
      <button className="action dark" onClick={publish} disabled={!valid || busy}>
        {l("Publish stock", "स्टॉक प्रकाशित करें", "साठा प्रकाशित करा")} · {items.length}{" "}
        <ArrowRight size={17} />
      </button>
    </section>
  );
}
function RequestSummary({ order }: { order: Order }) {
  const r = order.request,
    { t } = useLocale();
  return (
    <div>
      <h3>
        {r.qty} × {r.brand} {label(r.part)}
      </h3>
      <p className="flex items-center gap-2 mt-2">
        <MapPin size={16} />
        {r.area} ·{" "}
        {r.urgency === "line_down"
          ? t.play.lineDown
          : r.urgency === "today"
            ? t.play.today
            : t.play.week}
      </p>
    </div>
  );
}
function SupplierReply({
  state,
  busy,
  order,
  run,
  add,
}: Controls & { order: Order; add: () => void }) {
  const l = useText(),
    r = order.request,
    item = state.inventory[r.part],
    candidate = leads(state, r, order.created).local;
  const offer = order.offers.find((q) => q.shop === "local");
  const [amount, change] = useState(
    String((offer?.price ?? item?.price ?? defaultPrice(r.part)) / 100),
  );
  const [qty, count] = useState(String(Math.min(item?.qty ?? 0, r.qty)));
  return (
    <section className="panel stack">
      <div className="eyebrow">{l("Incoming request", "नया अनुरोध", "नवीन मागणी")}</div>
      <RequestSummary order={order} />
      {item && candidate ? (
        <>
          <div className="notice">
            {item.brand} {label(item.part)} · {item.qty}{" "}
            {l("in stock · new", "स्टॉक में · नया", "साठ्यात · नवीन")} ·{" "}
            {formatDistance(candidate.distanceM)}
          </div>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              void run({
                kind: "quote",
                qty: Number(qty),
                price: Math.round(Number(amount) * 100),
              });
            }}
          >
            <label>
              {l("Available now", "अभी उपलब्ध", "आता उपलब्ध")}
              <input
                type="number"
                value={qty}
                min={1}
                max={Math.min(item.qty, r.qty)}
                required
                onChange={(e) => count(e.target.value)}
              />
            </label>
            <label>
              {l("Unit price", "प्रति पार्ट", "प्रति नग")} ₹
              <input
                type="number"
                min=".01"
                step=".01"
                value={amount}
                required
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <p className="full">
              {Number(qty) < r.qty
                ? l(
                    "Partial supply. The buyer needs the full quantity.",
                    "मात्रा कम है।",
                    "संख्या अपुरी आहे.",
                  )
                : formatPaise(Math.round(Number(amount) * 100) * Number(qty))}
            </p>
            <button className="action dark" disabled={busy}>
              {offer
                ? l("Update quote", "भाव बदलें", "दर बदला")
                : l("Send quote", "भाव भेजें", "दर पाठवा")}
            </button>
            <button
              type="button"
              className="text-link"
              disabled={busy || order.declined}
              onClick={() => void run({ kind: "decline" })}
            >
              {l("Decline", "मना करें", "नकार द्या")}
            </button>
          </form>
          {offer && (
            <div className="notice" role="status">
              {l("Quote sent", "भाव भेजा गया", "दर पाठवला")} · {offer.qty} ×{" "}
              {formatPaise(offer.price)}
            </div>
          )}
        </>
      ) : (
        <>
          <p>
            {l(
              "No matching row yet. Add this item to your register to respond.",
              "उत्तर देने के लिए यह पार्ट सूची में डालें।",
              "उत्तर देण्यासाठी हा पार्ट यादीत भरा.",
            )}
          </p>
          <button className="action dark" onClick={add}>
            {l("Add requested part", "पार्ट जोड़ें", "पार्ट जोडा")}
          </button>
        </>
      )}
      <Link href="/buyer" className="action mint">
        {l("View as buyer", "खरीदार की तरह देखें", "खरेदीदार म्हणून पाहा")} <ArrowRight size={17} />
      </Link>
    </section>
  );
}
function Offers({
  state,
  order,
  busy,
  run,
  change,
}: Controls & { order: Order; change: () => void }) {
  const l = useText(),
    r = order.request,
    local = leads(state, r, order.created).local,
    quotes = ordered(order);
  const [mode, set] = useState<"pickup" | "rider">("pickup"),
    [approved, approve] = useState("");
  const own = quotes.find((o) => o.shop === "local");
  return (
    <>
      <section className="panel stack">
        <div className="flex justify-between items-start gap-3">
          <RequestSummary order={order} />
          <button className="text-link" onClick={change}>
            {l("Edit", "बदलें", "बदला")}
          </button>
        </div>
        <div className="notice">
          {local && !order.declined ? (
            <>
              {l(
                "Strong lead · supplier reviewed this stock",
                "स्टॉक की जाँच हो चुकी है",
                "साठा तपासला आहे",
              )}{" "}
              · {formatDistance(local.distanceM)} ·{" "}
              {new Date(state.inventory[r.part]!.at).toLocaleDateString("en-IN")}
            </>
          ) : order.declined ? (
            l("Local shop declined.", "दुकान ने मना किया।", "दुकानाने नकार दिला.")
          ) : (
            l(
              "No matching local stock. Add the requested variant as a supplier.",
              "मिलता स्टॉक नहीं। सप्लायर की तरह पार्ट जोड़ें।",
              "साठा सापडला नाही. पुरवठादार म्हणून पार्ट भरा.",
            )
          )}
        </div>
        <Link href="/supplier" className={own ? "text-link" : "action dark"}>
          {own
            ? l("Edit supplier quote", "भाव बदलें", "दर बदला")
            : local
              ? l("Respond as supplier", "सप्लायर बनकर जवाब दें", "पुरवठादार म्हणून उत्तर द्या")
              : l("Add stock as supplier", "स्टॉक जोड़ें", "साठा भरा")}{" "}
          →
        </Link>
      </section>
      <section className="panel stack">
        <h3>
          {l("Compare quotes", "भाव की तुलना", "दर तुलना")} · {quotes.length}
        </h3>
        {!quotes.length ? (
          <p>
            {l(
              "No quotes yet. Answer the request from the supplier desk, or edit the search.",
              "सप्लायर डेस्क से जवाब दें या खोज बदलें।",
              "पुरवठादार कक्षातून उत्तर द्या किंवा शोध बदला.",
            )}
          </p>
        ) : (
          <div className="chips">
            <button aria-pressed={mode === "pickup"} onClick={() => set("pickup")}>
              <Store size={16} />
              {l("Pickup", "खुद लें", "स्वतः घ्या")}
            </button>
            <button aria-pressed={mode === "rider"} onClick={() => set("rider")}>
              <Truck size={16} />
              {l("Rider delivery", "डिलीवरी", "वितरण")}
            </button>
          </div>
        )}
        {quotes.map((q) => {
          const partial = q.qty < r.qty,
            alt = isAlternative(q, r),
            verified = approved === q.shop + q.brand;
          return (
            <article className="quote stack" key={q.shop}>
              <div className="flex flex-wrap justify-between gap-2">
                <b>
                  {q.brand} {label(r.part)}
                </b>
                <small>
                  {q.shop === "network"
                    ? l("Demo network", "डेमो नेटवर्क", "डेमो नेटवर्क")
                    : l("Your supplier quote", "आपका भाव", "तुमचा दर")}
                </small>
              </div>
              <small>
                {partial
                  ? l("Partial · cannot reserve", "अधूरा · बुक नहीं कर सकते", "अपूर्ण · राखीव नाही")
                  : alt
                    ? l("Alternative brand", "दूसरा ब्रांड", "पर्यायी ब्रँड")
                    : l("Exact · new", "सटीक · नया", "अचूक · नवीन")}{" "}
                · {formatDistance(q.distance)} · {etaMinFor(q.distance, mode)} min
              </small>
              <div className="total">
                {q.qty} × {formatPaise(q.price)} = <b>{formatPaise(q.price * q.qty)}</b>
              </div>
              {alt && !partial && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={verified}
                    onChange={(e) => approve(e.target.checked ? q.shop + q.brand : "")}
                  />
                  {l("I reviewed the different brand", "मैंने दूसरा ब्रांड जाँचा", "मी पर्यायी ब्रँड तपासला")}{" "}
                  · {q.brand || l("Brand unspecified", "ब्रांड नहीं बताया", "ब्रँड दिलेला नाही")}
                </label>
              )}
              {!partial && (
                <button
                  className="action dark"
                  disabled={busy || (alt && !verified)}
                  onClick={() =>
                    void run({ kind: "reserve", shop: q.shop, mode, reviewed: verified })
                  }
                >
                  {l("Reserve", "बुक करें", "राखीव ठेवा")} · {formatPaise(q.price * q.qty)}
                </button>
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}
function Handover({ state, busy, order, buyer, run }: Controls & { order: Order; buyer: boolean }) {
  const l = useText(),
    [pin, set] = useState(""),
    r = order.request,
    { offer, mode, code } = order.reservation!,
    done = order.delivered;
  const local = offer.shop === "local",
    qty = state.inventory[r.part]?.qty;
  return (
    <section className="panel stack">
      <div className="eyebrow flex items-center gap-2">
        <ClipboardCheck size={18} />
        {done
          ? l("Handover complete", "हैंडओवर पूरा", "हस्तांतरण पूर्ण")
          : l("Reserved", "बुक किया गया", "राखीव")}
      </div>
      <h3>
        {offer.qty} × {offer.brand} {label(r.part)} · {formatPaise(offer.qty * offer.price)}
      </h3>
      <p>
        {local ? "Vidarbha Spares" : "Central Industrial Supply"} · Hingna MIDC
        <br />
        {mode === "pickup"
          ? l("Pickup", "खुद लें", "स्वतः घ्या")
          : l("Rider delivery", "डिलीवरी", "वितरण")}{" "}
        · ETA {etaMinFor(offer.distance, mode)} min
      </p>
      {done ? (
        <>
          <Recap
            qty={offer.qty}
            total={offer.price * offer.qty}
            elapsed={done - order.created}
            mark={[offer.brand, label(r.part)].join(" ")}
          />
          <div className="notice">
            <b>
              {l("Demo receipt", "डेमो रसीद", "डेमो पावती")} · {formatElapsedMs(done - order.created)}
            </b>
            <p>
              {l("Time to quote", "भाव मिलने तक", "दर मिळेपर्यंत")}{" "}
              {formatElapsedMs(offer.at - order.created)} ·{" "}
              {l("Elapsed demo time", "डेमो समय", "डेमो वेळ")}
            </p>
            {local && (
              <p>
                {l("Remaining stock", "शेष स्टॉक", "उरलेला साठा")} · {qty}
              </p>
            )}
          </div>
          <button
            className="action dark"
            disabled={busy}
            onClick={() => void run({ kind: "close" })}
          >
            {l("Run again", "दोबारा चलाएँ", "पुन्हा सुरू करा")} <ArrowRight size={18} />
          </button>
        </>
      ) : buyer ? (
        <>
          <p>
            {l(
              "Share this demo code with the supplier when the part arrives.",
              "पार्ट मिलने पर यह डेमो कोड दें।",
              "पार्ट मिळाल्यावर हा डेमो कोड द्या.",
            )}
          </p>
          <output className="otp">{code}</output>
          <Link className="action dark" href="/supplier">
            {l("Verify as supplier", "सप्लायर बनकर जाँचें", "पुरवठादार म्हणून तपासा")} →
          </Link>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run({ kind: "handover", code: pin });
          }}
        >
          <label>
            {l("Buyer’s six-digit code", "खरीदार का छह अंकों का कोड", "खरेदीदाराचा सहा अंकी कोड")}
            <input
              required
              pattern="[0-9]{6}"
              autoComplete="off"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button className="action dark" disabled={busy}>
            {l("Confirm handover", "हैंडओवर पूरा करें", "हस्तांतरण पूर्ण करा")}
          </button>
          <Link href="/buyer" className="text-link">
            {l("View buyer code", "कोड देखें", "कोड पाहा")} →
          </Link>
        </form>
      )}
    </section>
  );
}
