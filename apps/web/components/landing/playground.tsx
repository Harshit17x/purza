"use client";
import { useState, useEffect } from "react";
import { Glyph } from "@/components/brand/graphics";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ScanLine, Search, X } from "lucide-react";
import { parseText, resolveAnswer, type IntakeResult } from "@purza/core";
import { useLocale } from "@/lib/client/locale-provider";
import { clusters, parser, type Search as Query } from "@/lib/workshop";
export function useText() {
  const { locale } = useLocale();
  return (en: string, hi: string, mr: string) => (locale === "hi" ? hi : locale === "mr" ? mr : en);
}
const examples = [
  "6205 bearing chahiye",
  "SKF 6205 2RS 2 pcs",
  "A38 belt",
  "35x52x7 oil seal",
  "६२०५ 2RS २ नग",
];
export function PartFinder({
  initial = "6205 bearing chahiye",
  initialQty,
  submit,
  busy = false,
}: {
  initial?: string;
  initialQty?: number;
  submit?: (r: Query) => void;
  busy?: boolean;
}) {
  const { t } = useLocale(),
    l = useText();
  const [text, set] = useState(initial),
    [result, read] = useState<IntakeResult | null>(null);
  const [qty, setQty] = useState(String(initialQty ?? 1)),
    [area, setArea] = useState<Query["area"]>("Hingna"),
    [brand, setBrand] = useState(""),
    [equivalent, allow] = useState(true),
    [urgency, setUrgency] = useState<Query["urgency"]>("line_down");
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        void parseText(text, parser).then((r) => {
          if (!live) return;
          read(r);
          setQty(String(text === initial && initialQty ? initialQty : r.parsed.qty));
          setBrand(r.parsed.brandPref ?? "");
          allow(r.parsed.acceptsEquivalent);
          if (r.clusterHint)
            setArea(
              (Object.keys(clusters).find(
                (a) => a.toLowerCase() === r.clusterHint,
              ) as Query["area"]) ?? "Hingna",
            );
          if (r.urgency) setUrgency(r.urgency);
        }),
      100,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text, initial, initialQty]);
  function change(s: string) {
    read(null);
    set(s);
  }
  const p = result?.parsed,
    q = result?.question,
    mark = p?.designation ?? "";
  const canonical = [
    brand,
    mark,
    p?.family === "oil_seal" ? "oil seal" : p?.family === "v_belt" ? "belt" : "bearing",
    !equivalent ? "only" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const dim = p?.dims
    ? Object.entries(p.dims)
        .map(([key, v]) => v + (key.endsWith("_in") ? "″" : ""))
        .join(" × ") + (p.family === "v_belt" ? "" : " mm")
    : "";
  const variant = q?.id.split("_").at(-1);
  return (
    <div className="finder">
      <div className="search-box">
        <Search size={20} />
        <input
          aria-label={t.play.part}
          maxLength={260}
          placeholder={t.play.placeholder}
          value={text}
          onChange={(e) => change(e.target.value)}
        />
        {text && (
          <button aria-label={t.play.reset} onClick={() => change("")}>
            <X size={18} />
          </button>
        )}
      </div>
      <div className="chips">
        {examples.map((s) => (
          <button
            key={s}
            onClick={() => {
              if (s !== text) change(s);
            }}
            aria-pressed={s === text}
          >
            {s}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {text && q ? (
          <div className="prompt">
            <b>
              {q.id.startsWith("q_closure")
                ? l(q.text, `कौन सा ${variant} बेयरिंग चाहिए?`, `कोणते ${variant} बेअरिंग हवे आहे?`)
                : q.id === "q_part"
                  ? l(q.text, "पहले कौन सा पार्ट खोजें?", "आधी कोणता पार्ट शोधू?")
                  : q.id.startsWith("q_width")
                    ? l(q.text, "ऑयल सील की मोटाई कितनी है?", "ऑइल सीलची जाडी किती आहे?")
                    : l(q.text, "पार्ट का पूरा नंबर या माप लिखें।", "पूर्ण क्रमांक किंवा माप लिहा.")}
            </b>
            <div className="chips">
              {q.choices
                ?.filter((c) => !c.startsWith("Not sure"))
                .map((choice, i) => (
                  <button
                    key={choice}
                    onClick={async () => {
                      if (q.id === "q_part") return change(choice);
                      const r = await resolveAnswer(q, choice, text, parser);
                      read(r);
                    }}
                  >
                    {q.id.startsWith("q_closure")
                      ? l(
                          choice,
                          [
                            "2RS · दो रबर सील",
                            "ZZ · दो धातु शील्ड",
                            "RS · एक सील",
                            "Z · एक शील्ड",
                            "खुला",
                          ][i]!,
                          [
                            "2RS · दोन रबर सील",
                            "ZZ · दोन धातू कवच",
                            "RS · एक सील",
                            "Z · एक कवच",
                            "उघडे",
                          ][i]!,
                        )
                      : choice}
                  </button>
                ))}
            </div>
            {q.choices && (
              <small>
                {l(
                  "Unsure? Check the marking on the old part before ordering.",
                  "पुराने पार्ट पर लिखा नंबर जाँचें।",
                  "जुन्या पार्टवरील क्रमांक तपासा.",
                )}
              </small>
            )}
          </div>
        ) : p?.canonicalPartId ? (
          <div className="prompt match">
            <div className="flex gap-3 items-center">
              <CheckCircle2 size={20} />
              <b>
                {t.play.matched} · {[submit ? brand : p.brandPref, mark].filter(Boolean).join(" ")}
              </b>
            </div>
            <p>
              {dim} · {t.play.qty} {submit ? qty : p.qty} · {t.play.confidence}{" "}
              {Math.round(result!.confidence * 100)}%
            </p>
          </div>
        ) : (
          <p>{t.play.nothing}</p>
        )}
      </div>
      {!q &&
        p?.canonicalPartId &&
        (submit ? (
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              submit({
                part: p.canonicalPartId!,
                qty: Number(qty),
                area,
                brand: brand.trim(),
                equivalent,
                urgency,
              });
            }}
          >
            <label>
              {t.play.qty}
              <input
                type="number"
                min="1"
                max="999"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </label>
            <label>
              {t.play.area}
              <select value={area} onChange={(e) => setArea(e.target.value as Query["area"])}>
                {Object.keys(clusters).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              {t.play.brand}
              <input
                value={brand}
                maxLength={40}
                placeholder={t.play.any}
                onChange={(e) => setBrand(e.target.value)}
              />
            </label>
            <label>
              {t.play.urgency}
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as Query["urgency"])}
              >
                <option value="line_down">{t.play.lineDown}</option>
                <option value="today">{t.play.today}</option>
                <option value="this_week">{t.play.week}</option>
              </select>
            </label>
            <label className="check full">
              <input
                type="checkbox"
                checked={equivalent}
                onChange={(e) => allow(e.target.checked)}
              />
              {l(
                "Consider other brands · new parts only",
                "दूसरे ब्रांड भी दिखाएँ · सिर्फ नए पार्ट",
                "इतर ब्रँड दाखवा · फक्त नवीन पार्ट",
              )}
            </label>
            <button className="action dark full" disabled={busy}>
              {l("Ask nearby shops", "आसपास की दुकानों से पूछें", "जवळच्या दुकानांना विचारा")}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
        ) : (
          <Link
            className="action dark"
            href={{
              pathname: "/buyer",
              query: {
                part: canonical,
                qty: p.qty,
                area: result?.clusterHint,
                urgency: result?.urgency,
              },
            }}
          >
            {t.nav.cta}
            <ArrowRight size={18} />
          </Link>
        ))}
    </div>
  );
}
export function Playground() {
  const { t } = useLocale(),
    l = useText();
  return (
    <section id="play" className="parser-section">
      <div className="wrap block-section parser-grid">
        <div>
          <div className="eyebrow flex items-center gap-2">
            <ScanLine size={18} />
            {t.play.kicker}
          </div>
          <h2 className="display">
            {t.play.title}
            <Glyph kind={3} />
          </h2>
          <p>
            {l(
              "Try a bearing, V-belt or oil seal. Use English, Hindi, Marathi or a mix. Purza asks when a detail is missing.",
              t.play.body,
              t.play.body,
            )}
          </p>
        </div>
        <div className="panel">
          <PartFinder />
        </div>
      </div>
    </section>
  );
}
