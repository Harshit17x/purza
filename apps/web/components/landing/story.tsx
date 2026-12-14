"use client";
import Link from "next/link";
import { ArrowRight, Play, MapPin, ChevronDown, ArrowUpRight } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { BearingStage } from "@/components/bearing/bearing-stage";
import { useLocale } from "@/lib/client/locale-provider";
import { Burst, Glyph, Ribbon, Underline } from "@/components/brand/graphics";
import { CountUp } from "@/components/ui/count-up";
import { useRef } from "react";
const figures = [
  [648, ["Catalogue parts", "कैटलॉग पार्ट", "कॅटलॉग पार्ट"]],
  [1587, ["Local aliases", "स्थानीय नाम", "स्थानिक नावे"]],
  [40, ["Demo organisations", "डेमो संस्थाएँ", "डेमो संस्था"]],
  [3, ["Industrial clusters", "औद्योगिक क्षेत्र", "औद्योगिक क्षेत्रे"]],
] as const;
export function Story() {
  const { t, locale } = useLocale();
  const i = locale === "en" ? 0 : locale === "hi" ? 1 : 2;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const rise = useTransform(scrollYProgress, [0, 1], [0, -84]),
    tilt = useTransform(scrollYProgress, [0, 1], [0, 10]);
  return (
    <section className="hero" ref={ref}>
      <div className="wrap hero-main">
        <div className="hero-copy">
          <div className="beacon">
            <i />
            {["Nagpur · Demo network", "नागपुर · डेमो नेटवर्क", "नागपूर · डेमो नेटवर्क"][i]}
          </div>
          <h1 className="display">
            <span className="title-row">
              <span>{t.hero.line1}</span>
            </span>
            <span className="title-row">
              <span>{t.hero.line2}</span>
              <Underline />
            </span>
          </h1>
          <p>{t.hero.sub}</p>
          <div className="hero-actions">
            <Link href="/demo" className="action mint">
              <Play size={17} fill="currentColor" />
              {t.hero.ctaPrimary}
            </Link>
            <a className="action glass" href="#play">
              {t.hero.ctaSecondary}
              <ChevronDown size={17} />
            </a>
          </div>
          <div className="areas">
            <MapPin size={16} /> Hingna MIDC <b /> Butibori <b /> MIHAN
          </div>
        </div>
        <motion.div className="hero-art" style={{ y: rise, rotate: tilt }}>
          <BearingStage />
        </motion.div>
      </div>
      <div className="numbers">
        <div className="wrap">
          {figures.map(([value, labels], n) => (
            <div key={value}>
              <Glyph kind={n} />
              <div>
                <strong>
                  <CountUp value={value} duration={0.8 + n * 0.14} />
                </strong>
                <span>{labels[i]}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Network() {
  const { t } = useLocale();
  const steps = [
    [t.how.s2t, t.how.s2b, "/#play"],
    [t.how.s4t, t.how.s4b, "/supplier"],
    [t.how.s7t, t.how.s7b, "/buyer"],
  ] as const;
  return (
    <section id="how" className="wrap block-section">
      <div className="eyebrow">{t.nav.howItWorks}</div>
      <h2 className="display">{t.how.title}</h2>
      <div className="features">
        {steps.map(([title, body, url], i) => (
          <motion.div
            key={i}
            initial={{ y: 35, opacity: 0, rotate: i === 1 ? 3 : -3 }}
            whileInView={{ y: 0, opacity: 1, rotate: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ type: "spring", bounce: 0.18, duration: 0.68, delay: 0.11 * i }}
          >
            <Link className="panel" href={url}>
              <div className="card-art">
                <b>0{i + 1}</b>
                {i === 0 ? <Ribbon /> : i === 1 ? <Glyph kind={2} /> : <Burst />}
                <ArrowUpRight />
              </div>
              <h3>
                {title} <ArrowRight size={20} />
              </h3>
              <p>{body}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
