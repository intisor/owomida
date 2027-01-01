import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { fmtN, fmtShort } from "./core/money";
import { downloadShareCard } from "./core/share";
import { MonthContext, ParsedContext, useIsParsed, useMonth } from "./month-context";
import type { MonthView } from "./core/monthView";
import { useOwomida } from "./session";
import type { IngestState } from "./session";
import AiPanel from "./AiPanel";
import PasswordPrompt from "./PasswordPrompt";
import SpendingMindMapLedger from "./components/SpendingMindMapLedger";
import FinanceTrackerLedger from "./components/FinanceTrackerLedger";
import type { OwomidaSession } from "./session";

type Lens = "category" | "hour" | "person";
type ReportMode = "moneymap" | "tracker";
type View = "landing" | "report";

type RiverItem = {
  label: string;
  text: string;
  count: number;
  share: number;
  color: string;
  note: string;
  kobo: number;
};

const ReceiptLogo = () => (
  <span className="receipt-logo" aria-hidden="true">
    <svg viewBox="0 0 28 32" fill="none">
      <path
        className="receipt-logo-paper"
        d="M3 1.5h22A1.5 1.5 0 0 1 26.5 3v26.5L23.375 27 20.25 29.5 17.125 27 14 29.5 10.875 27 7.75 29.5 4.625 27 1.5 29.5V3A1.5 1.5 0 0 1 3 1.5Z"
      />
      <path
        className="receipt-logo-q"
        d="M9.8 10.3c.3-2.2 2-3.7 4.3-3.7 2.4 0 4.1 1.4 4.1 3.4 0 1.6-1 2.6-2.6 3.4-1.2.6-1.6 1.3-1.6 2.8"
      />
      <g className="receipt-logo-currency-dot">
        <circle cx="14" cy="21.4" r="2" />
        <path d="M11.5 18.9l1 1M16.5 18.9l-1 1M11.5 23.9l1-1M16.5 23.9l-1-1" />
      </g>
    </svg>
  </span>
);

const ArrowIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M4 10h11M11 6l4 4-4 4" />
  </svg>
);

const DownloadIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M10 3v9m-3-3 3 3 3-3M4 15.5h12" />
  </svg>
);

const flowQuip = (label: string) => {
  const quips: Record<string, string> = {
    "School & fees": "Education collected first.",
    "Rent & housing": "Rent entered. Rent won.",
    "POS & cash out": "Cash, now in the wild.",
    "Transfers to people": "Sent with love. Probably.",
    "Food & groceries": "Ate well. Receipts agree.",
    Clothing: "The wardrobe filed a request.",
    "Airtime & data": "Staying online has a tab.",
    Electronics: "The shiny thing got its way.",
    Health: "A necessary plot twist.",
    "Bills & utilities": "The lights demanded tribute.",
    Subscriptions: "Still quietly subscribed.",
    "Bank charges & taxes": "A fee for moving a fee.",
    Morning: "The wallet was barely awake.",
    Afternoon: "Peak wallet traffic.",
    Evening: "The evening shift clocked in.",
    "Late night": "Decisions after dark.",
  };
  return quips[label] ?? "The statement remembers.";
};

function Header({
  view,
  setView,
  onExport,
  onAi,
}: {
  view: View;
  setView: (view: View) => void;
  onExport: () => void;
  onAi: () => void;
}) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => setView("landing")} aria-label="Owomida home">
          <ReceiptLogo />
          <span>
            Owo<strong>mida</strong>
          </span>
        </button>
        {view === "landing" ? (
          <div className="local-note">
            <span className="diamond" />
            Runs on your phone
          </div>
        ) : (
          <div className="header-actions">
            <button className="ai-pill" onClick={onAi}>AI <span>optional</span></button>
            <button className="export-button" onClick={onExport}>
              <DownloadIcon />
              <span>Export</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

function StatTrio({ report = false }: { report?: boolean }) {
  const month = useMonth();
  const items = report
    ? [
        { label: "Came in", value: month.totals.inflow.text },
        { label: "Left", value: month.totals.outflow.text },
        { label: "Still yours", value: month.totals.remaining.text },
      ]
    : [
        { label: "Ready now", value: month.onboarding.assurances[0] },
        { label: "Private", value: month.onboarding.assurances[1] },
        { label: "Always", value: month.onboarding.assurances[2] },
      ];

  return (
    <div className={`stat-trio ${report ? "report-stats" : ""}`}>
      {items.map((item) => (
        <div className="stat" key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </div>
      ))}
    </div>
  );
}

const MONTH_NAME: Record<string, string> = {
  Jan: "January",
  Feb: "February",
  Mar: "March",
  Apr: "April",
  May: "May",
  Jun: "June",
  Jul: "July",
  Aug: "August",
  Sep: "September",
  Oct: "October",
  Nov: "November",
  Dec: "December",
}

function receiptPattern(rows: {
  text: string
}[]): { label: string; value: string; blurb: string } {
  if (!rows.length) {
    return {
      label: "No spending",
      value: "0 lines",
      blurb: "This statement records no debit line at all. Rare, and worth knowing.",
    }
  }
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.text, (counts.get(row.text) ?? 0) + 1)
  let bestText = ""
  let bestCount = 0
  for (const [text, count] of counts) {
    if (count > bestCount) {
      bestText = text
      bestCount = count
    }
  }
  if (bestCount >= 2) {
    return {
      label: "Pattern found",
      value: `${bestCount} × ${bestText.replace("−", "").replace(/\.00$/, "")}`,
      blurb: "Three lines. One repeated habit. No judgement, just the record.",
    }
  }
  return {
    label: "Three lines",
    value: "no repeats",
    blurb: "Three lines from the statement. No judgement, just the record.",
  }
}

/** The receipt chit is stamped with the file it actually came from. */
function receiptStamp(banks: string[], rows: { date: string }[]): string {
  const bank = banks[0]?.toUpperCase() || "STATEMENT"
  const month = MONTH_NAME[rows[0]?.date.split(" ")[1] ?? ""]?.toUpperCase()
  return month ? `${bank} / ${month}` : bank
}

function Landing({
  onEnter,
  onFiles,
  ingest,
  error,
  onDismissError,
}: {
  onEnter: () => void;
  onFiles: (files: File[]) => void;
  ingest: IngestState | null;
  error: string | null;
  onDismissError: () => void;
}) {
  const month = useMonth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const pattern = receiptPattern(month.onboarding.receipt);

  const acceptFile = (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    setFileName(list.map((file) => file.name).join(", "));
    onFiles(list);
  };

  return (
    <main className="landing paper-grain">
      <section className="landing-intro">
        <div className="hero-copy rise">
          <p className="eyebrow">No sign-up · No BVN · No upload</p>
          <h1>
            Where did the money <span className="marker">actually</span> go?
          </h1>
          <p className="lede">{month.onboarding.lede}</p>
          <div className="hero-cta">
            <button className="primary-button" onClick={onEnter}>
              See a real month <ArrowIcon />
            </button>
            <a
              className="apk-link"
              href="/downloads/owomida.apk"
              download="owomida.apk"
            >
              Android APK (43 KB)
            </a>
            <p>
              <span className="live-dot" /> {month.meta.title} ·{" "}
              {month.meta.sources.map((source) => source.bank).join(" + ")}
            </p>
          </div>
          <StatTrio />
        </div>

        <div className="evidence-well rise" style={{ animationDelay: "90ms" }}>
          <div className="section-kicker">
            <span>Step 1</span>
            Drop the evidence
          </div>
          <div
            className={`drop-zone ${dragging ? "is-dragging" : ""}`}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              acceptFile(event.dataTransfer.files);
            }}
          >
            <div className="paper-icon" aria-hidden="true">
              <span />
              <i />
            </div>
            <h2>{fileName || "Drop your PDFs"}</h2>
            <p>
              {ingest
                ? `Reading ${ingest.fileName} · ${Math.min(ingest.index + 1, ingest.total)}/${ingest.total}`
                : fileName
                  ? "Ready to examine on this device."
                  : "Bank statements work best"}
            </p>
            <button onClick={() => fileInput.current?.click()}>
              {fileName ? "Choose another" : "Choose files"}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".pdf"
              hidden
              onChange={(event) => acceptFile(event.target.files)}
            />
          </div>
          <div className="bank-row">
            {month.onboarding.banks.map((bank) => (
              <span key={bank}>{bank}</span>
            ))}
          </div>
          <p className="offline-note">
            <span className="diamond" /> Airplane mode and it still works.
          </p>
          {error && (
            <p className="ai-error" role="alert" onClick={onDismissError}>
              {error} Tap to dismiss.
            </p>
          )}
        </div>
      </section>

      <section className="receipt-section">
        <div className="receipt-heading">
          <div>
            <p className="eyebrow">The receipt</p>
            <h2>The small things leave a paper trail.</h2>
          </div>
          <p>{pattern.blurb}</p>
        </div>

        <div className="receipt-wrap">
          <div className="receipt-card receipt-edge">
            <div className="receipt-meta">
              <span>{receiptStamp(month.meta.sources.map((source) => source.bank), month.onboarding.receipt)}</span>
              <span>PAGE 01</span>
            </div>
            {month.onboarding.receipt.map((item, index) => (
              <div className="receipt-row" key={`${item.date}-${index}`}>
                <span className="receipt-date">{item.date}</span>
                <span className="receipt-desc">{item.description}</span>
                <strong className={index === 1 ? "receipt-marker" : ""}>{item.text}</strong>
              </div>
            ))}
            <div className="receipt-total">
              <span>{pattern.label}</span>
              <strong>{pattern.value}</strong>
            </div>
          </div>
          <div className="receipt-captions">
            <p><span>01</span> Self-transfers cancelled</p>
            <p><span>02</span> Charges exposed</p>
          </div>
        </div>
      </section>

      <section className="closing-cta">
        <p className="eyebrow">Your money, made visible</p>
        <h2>See the month as one story, not eighty-six alerts.</h2>
        <button className="primary-button" onClick={onEnter}>
          Open the report <ArrowIcon />
        </button>
      </section>
    </main>
  );
}

function MoneyCurrent({
  items,
  exact,
  lens,
  onSelect,
}: {
  items: RiverItem[];
  exact: boolean;
  lens: Lens;
  onSelect: (item: RiverItem) => void;
}) {
  return <MoneyRoute items={items} exact={exact} lens={lens} onSelect={onSelect} />;
}

type CoinGroup = {
  label: string;
  color: string;
  kobo: number;
  coins: number;
  raw: number;
  kept?: boolean;
  item?: RiverItem;
};

// Largest-remainder rounding so the 100 coins always add up to exactly 100.
function toHundred(items: RiverItem[], month: MonthView): CoinGroup[] {
  const pool = Math.max(1, month.totals.pool.kobo);
  const listed = items.reduce((sum, item) => sum + item.kobo, 0);
  const groups: Omit<CoinGroup, "coins">[] = items.map((item) => ({
    label: item.label,
    color: item.color,
    kobo: item.kobo,
    raw: (item.kobo / pool) * 100,
    item,
  }));
  const other = month.totals.outflow.kobo - listed;
  if (other > 100000) {
    groups.push({ label: "Everyone else", color: "#BDB29C", kobo: other, raw: (other / pool) * 100 });
  }
  groups.push({
    label: "Still yours",
    color: "#1C6B43",
    kobo: month.totals.remaining.kobo,
    raw: (month.totals.remaining.kobo / pool) * 100,
    kept: true,
  });

  const result = groups.map((group) => ({ ...group, coins: Math.floor(group.raw) }));
  let left = 100 - result.reduce((sum, group) => sum + group.coins, 0);
  [...result]
    .map((group, index) => ({ index, rest: group.raw - Math.floor(group.raw) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ index }) => {
      if (left > 0) {
        result[index].coins += 1;
        left -= 1;
      }
    });
  return result;
}

function HundredStory({
  items,
  onSelect,
}: {
  items: RiverItem[];
  onSelect: (item: RiverItem) => void;
}) {
  const month = useMonth();
  const [guess, setGuess] = useState(25);
  const [revealed, setRevealed] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const coinValue = `₦${(Math.max(1, month.totals.pool.kobo) / 10000).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const groups = useMemo(() => toHundred(items, month), [items, month]);
  const coins = groups.flatMap((group, groupIndex) =>
    Array.from({ length: group.coins }, () => groupIndex),
  );
  const kept = groups.find((group) => group.kept)?.coins ?? 0;
  const activeGroup = groups.find((group) => group.label === active);
  const gap = guess - kept;

  const verdict =
    gap > 2
      ? {
          title: `You guessed ₦${guess}. You kept ₦${kept}.`,
          body: `That ₦${gap} gap is the money memory lost track of. Big bills are easy to remember. Small ones slip past quietly.`,
        }
      : gap < -2
        ? {
            title: `You expected worse. You kept ₦${kept}.`,
            body: "Your instincts were harsher than your statement. Take the small win.",
          }
        : {
            title: `Sharp eye. You guessed ₦${guess}, you kept ₦${kept}.`,
            body: "You already knew. Now you can see exactly where the rest went.",
          };

  return (
    <section className="hs" aria-label="Where every ₦100 went">
      <div className="hs-head">
        <p className="eyebrow">Before we show you</p>
        <h2>
          Out of every <em>₦100</em> that came in, how much do you think you kept?
        </h2>
      </div>

      <div className="hs-stage">
        <div className="hs-grid-wrap">
          <div className={`hs-grid ${revealed ? "is-revealed" : ""} ${active ? "has-focus" : ""}`}>
            {coins.map((groupIndex, index) => {
              const group = groups[groupIndex];
              const inGuess = index >= 100 - guess;
              const dimmed = active && group.label !== active;
              return (
                <span
                  key={index}
                  className={`hs-coin ${!revealed && inGuess ? "is-guess" : ""} ${
                    revealed && inGuess && !group.kept ? "is-lost" : ""
                  } ${dimmed ? "is-dim" : ""}`}
                  style={
                    {
                      "--coin": group.color,
                      "--delay": `${index * 14}ms`,
                    } as CSSProperties
                  }
                />
              );
            })}
          </div>
          <p className="hs-scale">1 coin = {coinValue} of your real money</p>
        </div>

        <div className="hs-panel">
          {!revealed ? (
            <div className="hs-guess">
              <div className="hs-guess-readout">
                <span>Your guess</span>
                <strong>₦{guess}</strong>
                <small>kept from every ₦100</small>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                value={guess}
                onChange={(event) => setGuess(Number(event.target.value))}
                aria-label="Guess how much of every ₦100 you kept"
                style={{ "--fill": `${(guess / 60) * 100}%` } as CSSProperties}
              />
              <div className="hs-range-labels">
                <span>₦0, it all went</span>
                <span>₦60, very disciplined</span>
              </div>
              <button className="primary-button" onClick={() => setRevealed(true)}>
                Show me the truth
              </button>
              <p className="hs-why">Guessing first makes the answer stick. Be honest; nobody is watching.</p>
            </div>
          ) : (
            <div className="hs-result rise">
              {activeGroup ? (
                <div className="hs-focus">
                  <span style={{ background: activeGroup.color }} />
                  <p>{activeGroup.label}</p>
                  <strong>
                    {activeGroup.coins === 0 ? "<₦1" : `₦${activeGroup.coins}`}
                    <small> of every ₦100</small>
                  </strong>
                  {activeGroup.item && (
                    <button onClick={() => onSelect(activeGroup.item!)}>
                      See the evidence: {activeGroup.item.text} →
                    </button>
                  )}
                </div>
              ) : (
                <div className="hs-verdict">
                  <h3>{verdict.title}</h3>
                  <p>{verdict.body}</p>
                  <div className="hs-legend-note">
                    <i className="hs-ghost" /> Dashed coins were in your guess but left anyway.
                  </div>
                </div>
              )}

              <div className="hs-legend">
                {groups.map((group) => (
                  <button
                    key={group.label}
                    className={active === group.label ? "is-active" : ""}
                    onMouseEnter={() => setActive(group.label)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(group.label)}
                    onBlur={() => setActive(null)}
                    onClick={() => group.item && onSelect(group.item)}
                  >
                    <i style={{ background: group.color }} />
                    <span>{group.label}</span>
                    <b>{group.coins === 0 ? "<₦1" : `₦${group.coins}`}</b>
                  </button>
                ))}
              </div>
              <button className="hs-again" onClick={() => setRevealed(false)}>
                Guess again
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function LeakCompare() {
  const month = useMonth();
  const biggest = month.categories[0];
  const microKobo = month.behaviour.micro.kobo;
  const microCount = month.behaviour.micro.count;
  const microText = month.behaviour.micro.text;
  const max = Math.max(1, microKobo, biggest.kobo);
  const gap = microKobo - biggest.kobo;
  return (
    <section className="leak" aria-label="Small purchases compared with the biggest bill">
      <p className="eyebrow">The quiet heavyweight</p>
      <h2>
        You noticed the big bill. <br />You didn't notice the {microCount} small ones.
      </h2>

      <div className="leak-row">
        <div className="leak-label">
          <b>{biggest.label}</b>
          <span>{biggest.note} · felt huge</span>
        </div>
        <div className="leak-track">
          <div className="leak-bar is-big" style={{ width: `${(biggest.kobo / max) * 100}%`, background: biggest.color }}>
            <span />
          </div>
        </div>
        <strong>{biggest.text}</strong>
      </div>

      <div className="leak-row">
        <div className="leak-label">
          <b>{microCount} purchases under ₦5,000</b>
          <span>each one felt like nothing</span>
        </div>
        <div className="leak-track">
          <div className="leak-bar is-small" style={{ width: `${(microKobo / max) * 100}%` }}>
            {Array.from({ length: Math.min(microCount, 120) }, (_, index) => (
              <span key={index} style={{ "--delay": `${index * 18}ms` } as CSSProperties} />
            ))}
          </div>
        </div>
        <strong>{microText}</strong>
      </div>

      <p className="leak-foot">
        {gap >= 0
          ? "Together they outweighed your largest bill by "
          : "Together they still added up to "}
        <b>{fmtN(Math.abs(gap))}</b>.
      </p>
    </section>
  );
}

function useIsCompact(breakpoint = 680) {
  const [compact, setCompact] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(`(max-width: ${breakpoint}px)`).matches : false,
  );

  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [breakpoint]);

  return compact;
}

const truncateText = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

function CuboidTankSvg({
  variant,
  centerX,
  yT,
  W,
  H,
  dx,
  dy,
  level,
  eyebrow,
  value,
  caption,
  gaugeLabel,
  compact,
  inletWidth,
  inletStartY,
  outletWidth,
  outletEndY,
}: {
  variant: "source" | "retained";
  centerX: number;
  yT: number;
  W: number;
  H: number;
  dx: number;
  dy: number;
  level: number;
  eyebrow: string;
  value: string;
  caption: string;
  gaugeLabel: string;
  compact: boolean;
  inletWidth?: number;
  inletStartY?: number;
  outletWidth?: number;
  outletEndY?: number;
}) {
  const isSource = variant === "source";
  const clamped = Math.max(0.09, Math.min(0.88, level));
  const xL = centerX - W / 2 - dx / 2;
  const xR = xL + W;
  const yB = yT + H;
  const bxL = xL + dx;
  const bxR = xR + dx;
  const byT = yT - dy;
  const byB = yB - dy;

  const waterH = H * clamped;
  const wY = yB - waterH;
  const bwY = byB - waterH;

  const frontCols = [1, 2, 3].map((n) => xL + (W / 4) * n);
  const frontMidY = yT + H / 2;
  const backCols = frontCols.map((x) => x + dx);
  const backMidY = byT + H / 2;

  const sidePt = (u: number, v: number) =>
    `${(xR + u * dx).toFixed(1)},${(yT + v * H - u * dy).toFixed(1)}`;
  const sidePanels = [0, 1].flatMap((col) =>
    [0, 1].map((row) => {
      const u0 = col * 0.5 + 0.09;
      const u1 = (col + 1) * 0.5 - 0.09;
      const v0 = row * 0.5 + 0.07;
      const v1 = (row + 1) * 0.5 - 0.07;
      return {
        key: `${col}-${row}`,
        points: `${sidePt(u0, v0)} ${sidePt(u1, v0)} ${sidePt(u1, v1)} ${sidePt(u0, v1)}`,
      };
    }),
  );

  const gX = bxR + (compact ? 6 : 8);
  const gTop = byT;
  const gBot = byB;
  const gFillY = bwY;
  const roofMidY = byT + dy / 2;
  const frontCenterX = xL + W / 2;
  const textCenterY = isSource ? wY + (yB - wY) / 2 : yT + (bwY - yT) / 2;

  return (
    <g className={`cuboid-tank is-${variant}`}>
      {/* Ground / ambient shadow beneath cuboid */}
      <polygon
        className="tank-shadow"
        points={`${xL + 6},${yB + 8} ${xR + 5},${yB + 8} ${bxR + 6},${byB + 8} ${bxL + 6},${byB + 8}`}
      />

      {/* Structural steel waterworks trestle struts beneath top overhead tank */}
      {isSource && (
        <g className="tank-trestle" aria-hidden="true">
          <line x1={xL + 26} y1={yB + 4} x2={xL + 16} y2={yB + 28} />
          <line x1={xL + 26} y1={yB + 4} x2={xL + 58} y2={yB + 26} />
          <line x1={xR - 26} y1={yB + 4} x2={xR - 16} y2={yB + 28} />
          <line x1={xR - 26} y1={yB + 4} x2={xR - 58} y2={yB + 26} />
          <line x1={bxR - 22} y1={byB + 4} x2={bxR - 14} y2={byB + 26} />
          <line x1={xL + 10} y1={yB + 28} x2={xL + 64} y2={yB + 28} className="tank-trestle-foot" />
          <line x1={xR - 64} y1={yB + 28} x2={xR - 10} y2={yB + 28} className="tank-trestle-foot" />
        </g>
      )}

      {/* Bottom main 3D discharge riser pipe for source tank */}
      {isSource && outletWidth && outletEndY && (
        <g>
          <rect
            x={centerX - outletWidth / 2}
            y={yB}
            width={outletWidth}
            height={outletEndY - yB}
            fill="url(#riser-cyl)"
          />
          <line x1={centerX - outletWidth / 2} y1={yB} x2={centerX - outletWidth / 2} y2={outletEndY} className="tank-pipe-edge" />
          <line x1={centerX + outletWidth / 2} y1={yB} x2={centerX + outletWidth / 2} y2={outletEndY} className="tank-pipe-edge" />
          <line x1={centerX} y1={yB + 12} x2={centerX} y2={outletEndY} className="tank-pipe-spine" />
          <rect
            x={centerX - outletWidth / 2 - 8}
            y={yB + 2}
            width={outletWidth + 16}
            height={9}
            rx={1.5}
            className="tank-flange"
          />
          {[-0.38, -0.14, 0.14, 0.38].map((pos) => (
            <circle
              key={pos}
              cx={centerX + (outletWidth + 16) * pos}
              cy={yB + 6.5}
              r={1.4}
              className="tank-bolt"
            />
          ))}
        </g>
      )}

      {/* Inner 3D walls */}
      <polygon className="tank-wall-back" points={`${bxL},${byT} ${bxR},${byT} ${bxR},${byB} ${bxL},${byB}`} />
      <polygon className="tank-wall-left" points={`${xL},${yT} ${bxL},${byT} ${bxL},${byB} ${xL},${yB}`} />
      <polygon className="tank-wall-floor" points={`${xL},${yB} ${xR},${yB} ${bxR},${byB} ${bxL},${byB}`} />

      <g className="tank-inner-seams">
        {backCols.map((cx) => (
          <line key={`bc-${cx}`} x1={cx} y1={byT} x2={cx} y2={byB} />
        ))}
        <line x1={bxL} y1={backMidY} x2={bxR} y2={backMidY} />
        <line x1={xL + dx / 2} y1={yT - dy / 2} x2={xL + dx / 2} y2={yB - dy / 2} />
        <line x1={xL} y1={frontMidY} x2={bxL} y2={backMidY} />
        <line x1={bxL} y1={byT} x2={bxL} y2={byB} className="tank-inner-edge" />
        <line x1={bxL} y1={byB} x2={bxR} y2={byB} className="tank-inner-edge" />
        <line x1={xL} y1={yB} x2={bxL} y2={byB} className="tank-inner-edge" />
      </g>

      {/* 3D Water Volume inside cuboid */}
      <g className="tank-water">
        <polygon
          points={`${bxL},${bwY} ${bxR},${bwY} ${bxR},${byB} ${bxL},${byB}`}
          fill={isSource ? "rgba(61, 107, 128, 0.14)" : "rgba(28, 107, 67, 0.24)"}
        />
        <polygon
          points={`${xL},${wY} ${bxL},${bwY} ${bxL},${byB} ${xL},${yB}`}
          fill={isSource ? "rgba(61, 107, 128, 0.19)" : "rgba(28, 107, 67, 0.32)"}
        />
        <polygon
          points={`${xL},${wY} ${bxL},${bwY} ${bxR},${bwY} ${xR},${wY}`}
          fill={`url(#water-top-${variant})`}
          className="tank-water-surface"
        />
        <g className="tank-ripples">
          <line
            x1={xL + W * 0.12}
            y1={wY - dy * 0.28}
            x2={xL + W * 0.44}
            y2={wY - dy * 0.28}
            stroke={isSource ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.52)"}
          />
          <line
            x1={xL + W * 0.56}
            y1={wY - dy * 0.56}
            x2={xL + W * 0.92}
            y2={wY - dy * 0.56}
            stroke={isSource ? "rgba(255,255,255,0.54)" : "rgba(255,255,255,0.42)"}
          />
          <line
            x1={xL + W * 0.28}
            y1={wY - dy * 0.74}
            x2={xL + W * 0.62}
            y2={wY - dy * 0.74}
            stroke={isSource ? "rgba(61,107,128,0.22)" : "rgba(20,81,50,0.25)"}
          />
        </g>
        <polygon points={`${xL},${wY} ${xR},${wY} ${xR},${yB} ${xL},${yB}`} fill={`url(#water-front-${variant})`} />
        <polygon points={`${xR},${wY} ${bxR},${bwY} ${bxR},${byB} ${xR},${yB}`} fill={`url(#water-side-${variant})`} />
        <polyline points={`${xL},${wY} ${xR},${wY} ${bxR},${bwY}`} className={`tank-meniscus is-${variant}`} />
      </g>

      {/* Retained tank incoming trickle stream + concentric splash */}
      {!isSource && (
        <g>
          <line
            x1={centerX}
            y1={roofMidY + 2}
            x2={centerX}
            y2={wY - dy * 0.42}
            className="tank-drop-stream"
            stroke="url(#tank-stream-retained)"
          />
          <ellipse cx={centerX} cy={wY - dy * 0.42} rx={16} ry={4} className="tank-splash-ring" />
          <ellipse cx={centerX} cy={wY - dy * 0.42} rx={6.5} ry={1.8} className="tank-splash-core" />
        </g>
      )}

      {/* Right 3D exterior wall with Braithwaite pressed panels */}
      <polygon className="tank-side-pane" points={`${xR},${yT} ${bxR},${byT} ${bxR},${byB} ${xR},${yB}`} />
      <g className="tank-side-panels">
        <line x1={xR} y1={frontMidY} x2={bxR} y2={backMidY} />
        <line x1={xR + dx / 2} y1={yT - dy / 2} x2={xR + dx / 2} y2={yB - dy / 2} />
        {sidePanels.map((panel) => (
          <polygon key={panel.key} points={panel.points} />
        ))}
      </g>

      {/* Front cutaway glass sheen + sectional ribs */}
      <polygon
        points={`${xL},${yT} ${xL + W * 0.34},${yT} ${xL + W * 0.14},${yB} ${xL},${yB}`}
        fill="url(#tank-sheen)"
      />
      <g className="tank-front-ribs">
        {frontCols.map((cx) => (
          <line key={`fc-${cx}`} x1={cx} y1={yT} x2={cx} y2={yB} />
        ))}
        <line x1={xL} y1={frontMidY} x2={xR} y2={frontMidY} />
      </g>

      {/* Top roof plane + panel seams */}
      <polygon className="tank-top-pane" points={`${xL},${yT} ${bxL},${byT} ${bxR},${byT} ${xR},${yT}`} />
      <g className="tank-roof-ribs">
        {frontCols.map((cx, i) => (
          <line key={`rc-${cx}`} x1={cx} y1={yT} x2={backCols[i]} y2={byT} />
        ))}
      </g>

      {/* Roof fittings */}
      {isSource ? (
        <g className="tank-roof-fittings">
          {/* Raised 3D inspection hatch tucked on the back-left roof bay */}
          <polygon
            className="tank-hatch-top"
            points={`${xL + W * 0.09},${yT - dy * 0.38} ${xL + W * 0.09 + dx * 0.28},${yT - dy * 0.68} ${xL + W * 0.2 + dx * 0.28},${yT - dy * 0.68} ${xL + W * 0.2},${yT - dy * 0.38}`}
          />
          <polygon
            className="tank-hatch-front"
            points={`${xL + W * 0.09},${yT - dy * 0.38} ${xL + W * 0.2},${yT - dy * 0.38} ${xL + W * 0.2},${yT - dy * 0.38 + 3.5} ${xL + W * 0.09},${yT - dy * 0.38 + 3.5}`}
          />
          <polygon
            className="tank-hatch-side"
            points={`${xL + W * 0.2},${yT - dy * 0.38} ${xL + W * 0.2 + dx * 0.28},${yT - dy * 0.68} ${xL + W * 0.2 + dx * 0.28},${yT - dy * 0.68 + 3.5} ${xL + W * 0.2},${yT - dy * 0.38 + 3.5}`}
          />
          {/* Gooseneck breather vent on back-right roof */}
          <path
            className="tank-vent"
            d={`M ${bxR - (compact ? 20 : 30)} ${byT + 7} L ${bxR - (compact ? 20 : 30)} ${byT - 6} C ${bxR - (compact ? 20 : 30)} ${byT - 11}, ${bxR - (compact ? 12 : 20)} ${byT - 11}, ${bxR - (compact ? 12 : 20)} ${byT - 6}`}
          />
        </g>
      ) : (
        inletWidth !== undefined &&
        inletStartY !== undefined && (
          <g>
            <rect
              x={centerX - inletWidth / 2}
              y={inletStartY}
              width={inletWidth}
              height={roofMidY - inletStartY}
              fill="url(#riser-cyl-green)"
            />
            <line x1={centerX - inletWidth / 2} y1={inletStartY} x2={centerX - inletWidth / 2} y2={roofMidY} className="tank-pipe-edge" />
            <line x1={centerX + inletWidth / 2} y1={inletStartY} x2={centerX + inletWidth / 2} y2={roofMidY} className="tank-pipe-edge" />
            <ellipse cx={centerX} cy={roofMidY} rx={Math.max(13, inletWidth * 0.9)} ry={4.6} className="tank-inlet-collar" />
            <ellipse cx={centerX} cy={roofMidY - 1.5} rx={inletWidth / 2} ry={2.2} className="tank-inlet-bore" />
          </g>
        )
      )}

      {/* Heavy outer frame + structural I-beam base skid */}
      <g className={`tank-frame is-${variant}`}>
        <polygon
          className="tank-base-sill"
          points={`${xL - 4},${yB} ${xR + 3},${yB} ${xR + 3},${yB + 4.5} ${xL - 4},${yB + 4.5}`}
        />
        <polygon
          className="tank-base-sill-side"
          points={`${xR + 3},${yB} ${bxR + 3},${byB} ${bxR + 3},${byB + 4.5} ${xR + 3},${yB + 4.5}`}
        />
        <rect x={xL} y={yT} width={W} height={H} fill="none" />
        <polyline points={`${xL},${yT} ${bxL},${byT} ${bxR},${byT} ${bxR},${byB} ${xR},${yB}`} fill="none" />
        <line x1={xR} y1={yT} x2={bxR} y2={byT} />
      </g>

      {/* External sight-glass level gauge flush with back-right vertical edge */}
      <g className="tank-gauge" aria-hidden="true">
        <line x1={bxR} y1={gTop + 8} x2={gX} y2={gTop + 8} className="tank-gauge-bracket" />
        <line x1={bxR} y1={gBot - 8} x2={gX} y2={gBot - 8} className="tank-gauge-bracket" />
        <rect x={gX} y={gTop} width={5.5} height={H} rx={2.75} className="tank-gauge-tube" />
        <rect
          x={gX + 1}
          y={gFillY}
          width={3.5}
          height={Math.max(4, gBot - gFillY)}
          rx={1.75}
          className={`tank-gauge-fill is-${variant}`}
        />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const ty = gBot - H * t;
          return <line key={t} x1={gX + 6.5} y1={ty} x2={gX + 10.5} y2={ty} className="tank-gauge-tick" />;
        })}
        <line x1={bxR} y1={gFillY} x2={gX + 13} y2={gFillY} className={`tank-gauge-pointer is-${variant}`} />
        <text x={gX + 15} y={gFillY + 3.5} className={`tank-gauge-text is-${variant}`}>
          {gaugeLabel}
        </text>
      </g>

      {/* Crisp editorial typography right on the front tank face */}
      <g className={`cuboid-readout is-${variant}`}>
        <text
          x={frontCenterX}
          y={textCenterY - (compact ? 18 : 24)}
          textAnchor="middle"
          className="cuboid-eyebrow"
        >
          {eyebrow}
        </text>
        <text
          x={frontCenterX}
          y={textCenterY + (compact ? 5 : 7)}
          textAnchor="middle"
          className="cuboid-value"
        >
          {value}
        </text>
        <line
          x1={frontCenterX - (compact ? 64 : 92)}
          y1={textCenterY + (compact ? 15 : 19)}
          x2={frontCenterX + (compact ? 64 : 92)}
          y2={textCenterY + (compact ? 15 : 19)}
          className="cuboid-rule"
        />
        <text
          x={frontCenterX}
          y={textCenterY + (compact ? 27 : 33)}
          textAnchor="middle"
          className="cuboid-caption"
        >
          {caption}
        </text>
      </g>
    </g>
  );
}

function StorexTankSvg({
  item,
  index,
  cx,
  baseY,
  scale,
  isLeft,
  exact,
  compact,
  isHovered,
  isDimmed,
  onHover,
  onSelect,
}: {
  item: RiverItem;
  index: number;
  cx: number;
  baseY: number;
  scale: number;
  isLeft: boolean;
  exact: boolean;
  compact: boolean;
  isHovered: boolean;
  isDimmed: boolean;
  onHover: (label: string | null) => void;
  onSelect: (item: RiverItem) => void;
}) {
  const bw = (compact ? 84 : 104) * scale;
  const rx = bw / 2;
  const ry = rx * 0.25;
  const bh = (compact ? 68 : 84) * scale;
  const sh = bh * 0.19;
  const nrx = rx * 0.56;
  const nry = ry * 0.56;
  const lrx = rx * 0.3;
  const lry = ry * 0.32;
  const lh = compact ? 5.5 : 6.5;

  const bodyBotY = baseY - ry;
  const bodyTopY = bodyBotY - bh;
  const neckY = bodyTopY - sh;
  const lidTopY = neckY - lh;

  // Side-shoulder inlet nozzle facing the central riser
  const inletX = cx + (isLeft ? rx * 0.48 : -rx * 0.48);
  const inletY = neckY + sh * 0.48;

  // Cutaway vertical sight-window on the outer front face of the Storex cylinder
  const winW = compact ? 7.5 : 9;
  const winH = bh * 0.62;
  const winX = cx + (isLeft ? -rx * 0.52 : rx * 0.52) - winW / 2;
  const winY = bodyTopY + bh * 0.2;
  const fillRatio = Math.max(0.14, Math.min(0.92, Math.sqrt(item.share / 38)));
  const fillH = winH * fillRatio;
  const fillY = winY + winH - fillH;

  const bodyPath = `M ${cx - rx} ${bodyTopY} L ${cx - rx} ${bodyBotY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bodyBotY} L ${cx + rx} ${bodyTopY} Z`;
  const shoulderPath = `M ${cx - rx} ${bodyTopY} Q ${cx - rx * 0.88} ${neckY + sh * 0.25}, ${cx - nrx} ${neckY} A ${nrx} ${nry} 0 0 0 ${cx + nrx} ${neckY} Q ${cx + rx * 0.88} ${neckY + sh * 0.25}, ${cx + rx} ${bodyTopY} A ${rx} ${ry} 0 0 1 ${cx - rx} ${bodyTopY} Z`;
  const ribFractions = [0.27, 0.53, 0.78];
  const labelMax = compact ? 18 : 22;

  return (
    <g
      className={`storex-node ${isHovered ? "is-hovered" : ""} ${isDimmed ? "is-dimmed" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${item.label}, ${item.text}, ${item.share.toFixed(1)}% of spend, ${item.note}`}
      onMouseEnter={() => onHover(item.label)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(item.label)}
      onBlur={() => onHover(null)}
      onClick={() => onSelect(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(item);
        }
      }}
    >
      {/* Concrete plinth shadow beneath the Storex tank */}
      <ellipse cx={cx + 3} cy={baseY + 2} rx={rx * 1.08} ry={ry * 1.15} className="storex-shadow" />

      {/* Subtle raised cylindrical concrete pad */}
      <path
        className="storex-pad"
        d={`M ${cx - rx * 1.02} ${bodyBotY + 1} L ${cx - rx * 1.02} ${bodyBotY + 4.5} A ${rx * 1.02} ${ry * 1.02} 0 0 0 ${cx + rx * 1.02} ${bodyBotY + 4.5} L ${cx + rx * 1.02} ${bodyBotY + 1} Z`}
      />

      {/* Main cylindrical barrel in category color + 3D cylindrical lighting overlay */}
      <path d={bodyPath} fill={item.color} />
      <path d={bodyPath} fill="url(#storex-cyl-shade)" />

      {/* Domed Storex shoulder */}
      <path d={shoulderPath} fill={item.color} />
      <path d={shoulderPath} fill="url(#storex-shoulder-shade)" />

      {/* Flat top crown ellipse */}
      <ellipse cx={cx} cy={neckY} rx={nrx} ry={nry} fill={item.color} />
      <ellipse cx={cx} cy={neckY} rx={nrx} ry={nry} fill="url(#storex-top-shade)" />

      {/* Signature horizontal Storex corrugation ribs wrapping in 3D perspective */}
      {ribFractions.map((frac) => {
        const y = bodyTopY + bh * frac;
        return (
          <g key={frac} className="storex-rib" aria-hidden="true">
            <path d={`M ${cx - rx} ${y} A ${rx} ${ry} 0 0 0 ${cx + rx} ${y}`} className="storex-rib-dark" />
            <path d={`M ${cx - rx} ${y + 1.8} A ${rx} ${ry} 0 0 0 ${cx + rx} ${y + 1.8}`} className="storex-rib-light" />
          </g>
        );
      })}

      {/* Outer Storex silhouette contour */}
      <path
        className="storex-outline"
        d={`M ${cx - rx} ${bodyTopY} L ${cx - rx} ${bodyBotY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bodyBotY} L ${cx + rx} ${bodyTopY} Q ${cx + rx * 0.88} ${neckY + sh * 0.25}, ${cx + nrx} ${neckY} A ${nrx} ${nry} 0 0 0 ${cx - nrx} ${neckY} Q ${cx - rx * 0.88} ${neckY + sh * 0.25}, ${cx - rx} ${bodyTopY} Z`}
      />
      {/* Subtle shoulder seam ellipse */}
      <path
        className="storex-seam"
        d={`M ${cx - rx} ${bodyTopY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bodyTopY}`}
      />

      {/* Iconic black ribbed screw-on Storex top manhole lid */}
      <g className="storex-lid" aria-hidden="true">
        <path
          d={`M ${cx - lrx} ${lidTopY} L ${cx - lrx} ${neckY} A ${lrx} ${lry} 0 0 0 ${cx + lrx} ${neckY} L ${cx + lrx} ${lidTopY} Z`}
          fill="#23211c"
        />
        <ellipse cx={cx} cy={lidTopY} rx={lrx} ry={lry} fill="#36332c" stroke="#14130f" strokeWidth={0.9} />
        <ellipse cx={cx - lrx * 0.22} cy={lidTopY - lry * 0.15} rx={lrx * 0.34} ry={lry * 0.32} fill="rgba(255,255,255,0.22)" />
      </g>

      {/* Side-shoulder bolted pipe inlet union where supply pipe plugs in */}
      <g className="storex-union" aria-hidden="true">
        <ellipse cx={inletX} cy={inletY} rx={6.5} ry={2.6} fill="var(--paper-2)" stroke="var(--ink)" strokeWidth={0.9} />
        <ellipse cx={inletX} cy={inletY - 0.8} rx={3.2} ry={1.2} fill={item.color} />
      </g>

      {/* Vertical cutaway sight-window showing proportional liquid fill inside */}
      <g className="storex-window" aria-hidden="true">
        <rect x={winX} y={winY} width={winW} height={winH} rx={winW / 2} className="storex-win-bg" />
        <rect
          x={winX + 1.2}
          y={fillY}
          width={winW - 2.4}
          height={Math.max(4, fillH)}
          rx={(winW - 2.4) / 2}
          fill="#eaf3f6"
          fillOpacity="0.88"
        />
        <line x1={winX + 1.2} y1={fillY} x2={winX + winW - 1.2} y2={fillY} stroke="#ffffff" strokeWidth={1.3} />
        <rect x={winX} y={winY} width={winW} height={winH} rx={winW / 2} className="storex-win-rim" />
      </g>

      {/* Stenciled Storex rank & share badge directly on the cylinder wall */}
      <g className="storex-stencil" aria-hidden="true">
        <text
          x={cx + (isLeft ? rx * 0.1 : -rx * 0.1)}
          y={bodyTopY + bh * 0.44}
          textAnchor="middle"
          className="storex-rank-text"
        >
          {String(index + 1).padStart(2, "0")}
        </text>
        <text
          x={cx + (isLeft ? rx * 0.1 : -rx * 0.1)}
          y={bodyTopY + bh * 0.69}
          textAnchor="middle"
          className="storex-share-text"
        >
          {item.share.toFixed(1)}%
        </text>
      </g>

      {/* Clean editorial label grounded directly below the tank (no white box) */}
      <g className="storex-caption">
        <text x={cx} y={baseY + (compact ? 19 : 22)} textAnchor="middle" className="storex-title">
          {truncateText(item.label, labelMax)}
        </text>
        <text x={cx} y={baseY + (compact ? 35 : 40)} textAnchor="middle" className="storex-amount">
          {exact ? item.text : `${item.share.toFixed(1)}%`}
        </text>
        <text x={cx} y={baseY + (compact ? 48 : 55)} textAnchor="middle" className="storex-meta">
          {item.note}
        </text>
      </g>
    </g>
  );
}

type MonthTankDatum = {
  id: string;
  short: string;
  label: string;
  openingKobo: number;
  openingText: string;
  openingShort: string;
  inflowKobo: number;
  inflowText: string;
  inflowShort: string;
  poolKobo: number;
  poolText: string;
  poolShort: string;
  outflowKobo: number;
  outflowText: string;
  outflowShort: string;
  closingKobo: number;
  closingText: string;
  closingShort: string;
  keptShare: number;
  topDrain: string;
  topDrainText: string;
  topDrainColor: string;
  quip: string;
  drains: Array<{ label: string; text: string; share: number; color: string }>;
  current?: boolean;
};

function buildMonths(month: MonthView): MonthTankDatum[] {
  return [
  {
    id: "aug-2026",
    short: "AUG",
    label: "August 2026",
    openingKobo: 2480000,
    openingText: "₦24,800.00",
    openingShort: "₦24.8k",
    inflowKobo: 19850000,
    inflowText: "₦198,500.00",
    inflowShort: "₦198.5k",
    poolKobo: 22330000,
    poolText: "₦223,300.00",
    poolShort: "₦223.3k",
    outflowKobo: 18912000,
    outflowText: "₦189,120.00",
    outflowShort: "₦189.1k",
    closingKobo: 3418000,
    closingText: "₦34,180.00",
    closingShort: "₦34.2k",
    keptShare: 15.3,
    topDrain: "Food & groceries",
    topDrainText: "₦54,200.00",
    topDrainColor: "#B4341F",
    quip: "Calmest tank in the chain — strongest carryover forward.",
    drains: [
      { label: "Food & groceries", text: "₦54,200.00", share: 28.7, color: "#B4341F" },
      { label: "Transfers to people", text: "₦43,600.00", share: 23.1, color: "#A9701F" },
      { label: "POS & cash out", text: "₦31,500.00", share: 16.7, color: "#6E6656" },
    ],
  },
  {
    id: "sep-2026",
    short: "SEP",
    label: "September 2026",
    openingKobo: 3418000,
    openingText: "₦34,180.00",
    openingShort: "₦34.2k",
    inflowKobo: 21400000,
    inflowText: "₦214,000.00",
    inflowShort: "₦214.0k",
    poolKobo: 24818000,
    poolText: "₦248,180.00",
    poolShort: "₦248.2k",
    outflowKobo: 21973591,
    outflowText: "₦219,735.91",
    outflowShort: "₦219.7k",
    closingKobo: 2844409,
    closingText: "₦28,444.09",
    closingShort: "₦28.4k",
    keptShare: 11.5,
    topDrain: "Rent & housing",
    topDrainText: "₦68,000.00",
    topDrainColor: "#5B4B8A",
    quip: "Biggest pool, heaviest outflow — still fed October ₦28.4k.",
    drains: [
      { label: "Rent & housing", text: "₦68,000.00", share: 30.9, color: "#5B4B8A" },
      { label: "Food & groceries", text: "₦41,900.00", share: 19.1, color: "#B4341F" },
      { label: "POS & cash out", text: "₦34,800.00", share: 15.8, color: "#6E6656" },
    ],
  },
  {
    id: "oct-2026",
    short: "OCT",
    label: "October 2026",
    openingKobo: 2844409,
    openingText: "₦28,444.09",
    openingShort: "₦28.4k",
    inflowKobo: 19240000,
    inflowText: "₦192,400.00",
    inflowShort: "₦192.4k",
    poolKobo: 22084409,
    poolText: "₦220,844.09",
    poolShort: "₦220.8k",
    outflowKobo: 20450000,
    outflowText: "₦204,500.00",
    outflowShort: "₦204.5k",
    closingKobo: month.totals.opening.kobo,
    closingText: month.totals.opening.text,
    closingShort: fmtShort(month.totals.opening.kobo),
    keptShare: 7.4,
    topDrain: "Transfers to people",
    topDrainText: "₦58,400.00",
    topDrainColor: "#A9701F",
    quip: "Thinnest carryover pipe — delivered ₦16,344.09 into November.",
    drains: [
      { label: "Transfers to people", text: "₦58,400.00", share: 28.6, color: "#A9701F" },
      { label: "Food & groceries", text: "₦46,200.00", share: 22.6, color: "#B4341F" },
      { label: "Bills & utilities", text: "₦28,900.00", share: 14.1, color: "#B08A1E" },
    ],
  },
  {
    id: "nov-2026",
    short: "NOV",
    label: month.meta.title,
    openingKobo: month.totals.opening.kobo,
    openingText: month.totals.opening.text,
    openingShort: fmtShort(month.totals.opening.kobo),
    inflowKobo: month.totals.inflow.kobo,
    inflowText: month.totals.inflow.text,
    inflowShort: fmtShort(month.totals.inflow.kobo),
    poolKobo: month.totals.pool.kobo,
    poolText: month.totals.pool.text,
    poolShort: fmtShort(month.totals.pool.kobo),
    outflowKobo: month.totals.outflow.kobo,
    outflowText: month.totals.outflow.text,
    outflowShort: fmtShort(month.totals.outflow.kobo),
    closingKobo: month.totals.remaining.kobo,
    closingText: month.totals.remaining.text,
    closingShort: fmtShort(month.totals.remaining.kobo),
    keptShare: month.totals.remainingShare,
    topDrain: month.categories[0].label,
    topDrainText: month.categories[0].text,
    topDrainColor: month.categories[0].color,
    quip: `${month.categories[0].label} took the top pipe, and ${month.totals.remainingShare.toFixed(1)}% carried forward.`,
    drains: month.categories.slice(0, 3).map((cat) => ({
      label: cat.label,
      text: cat.text,
      share: cat.share,
      color: cat.color,
    })),
    current: true,
  },
  ];
}

function MiniStorexDrain({
  cx,
  baseY,
  color,
  fillRatio,
  amount,
  topDrain,
  compact,
}: {
  cx: number;
  baseY: number;
  color: string;
  fillRatio: number;
  amount: string;
  topDrain: string;
  compact: boolean;
}) {
  const rx = compact ? 29 : 34;
  const ry = rx * 0.26;
  const bh = compact ? 42 : 48;
  const sh = bh * 0.2;
  const nrx = rx * 0.56;
  const nry = ry * 0.56;
  const lrx = rx * 0.3;
  const lry = ry * 0.32;
  const lh = 4.5;

  const bodyBotY = baseY - ry;
  const bodyTopY = bodyBotY - bh;
  const neckY = bodyTopY - sh;
  const lidTopY = neckY - lh;

  const bodyPath = `M ${cx - rx} ${bodyTopY} L ${cx - rx} ${bodyBotY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bodyBotY} L ${cx + rx} ${bodyTopY} Z`;
  const shoulderPath = `M ${cx - rx} ${bodyTopY} Q ${cx - rx * 0.88} ${neckY + sh * 0.25}, ${cx - nrx} ${neckY} A ${nrx} ${nry} 0 0 0 ${cx + nrx} ${neckY} Q ${cx + rx * 0.88} ${neckY + sh * 0.25}, ${cx + rx} ${bodyTopY} A ${rx} ${ry} 0 0 1 ${cx - rx} ${bodyTopY} Z`;

  const winW = 6.5;
  const winH = bh * 0.62;
  const winX = cx + rx * 0.52 - winW / 2;
  const winY = bodyTopY + bh * 0.2;
  const fillH = winH * Math.max(0.25, Math.min(0.92, fillRatio));

  return (
    <g className="mm-storex-drain">
      <ellipse cx={cx + 2} cy={baseY + 2} rx={rx * 1.08} ry={ry * 1.15} className="storex-shadow" />
      <path d={bodyPath} fill={color} />
      <path d={bodyPath} fill="url(#mm-storex-shade)" />
      <path d={shoulderPath} fill={color} />
      <path d={shoulderPath} fill="url(#mm-storex-shoulder)" />
      <ellipse cx={cx} cy={neckY} rx={nrx} ry={nry} fill={color} />
      <ellipse cx={cx} cy={neckY} rx={nrx} ry={nry} fill="url(#mm-storex-top)" />
      {[0.32, 0.66].map((f) => {
        const y = bodyTopY + bh * f;
        return (
          <g key={f} aria-hidden="true">
            <path d={`M ${cx - rx} ${y} A ${rx} ${ry} 0 0 0 ${cx + rx} ${y}`} className="storex-rib-dark" />
            <path d={`M ${cx - rx} ${y + 1.5} A ${rx} ${ry} 0 0 0 ${cx + rx} ${y + 1.5}`} className="storex-rib-light" />
          </g>
        );
      })}
      <path
        className="storex-outline"
        d={`M ${cx - rx} ${bodyTopY} L ${cx - rx} ${bodyBotY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bodyBotY} L ${cx + rx} ${bodyTopY} Q ${cx + rx * 0.88} ${neckY + sh * 0.25}, ${cx + nrx} ${neckY} A ${nrx} ${nry} 0 0 0 ${cx - nrx} ${neckY} Q ${cx - rx * 0.88} ${neckY + sh * 0.25}, ${cx - rx} ${bodyTopY} Z`}
      />
      <path
        d={`M ${cx - lrx} ${lidTopY} L ${cx - lrx} ${neckY} A ${lrx} ${lry} 0 0 0 ${cx + lrx} ${neckY} L ${cx + lrx} ${lidTopY} Z`}
        fill="#23211c"
      />
      <ellipse cx={cx} cy={lidTopY} rx={lrx} ry={lry} fill="#36332c" stroke="#14130f" strokeWidth={0.8} />
      <rect x={winX} y={winY} width={winW} height={winH} rx={winW / 2} className="storex-win-bg" />
      <rect
        x={winX + 1}
        y={winY + winH - fillH}
        width={winW - 2}
        height={fillH}
        rx={(winW - 2) / 2}
        fill="#eaf3f6"
        fillOpacity="0.86"
      />
      <text x={cx - 4} y={bodyTopY + bh * 0.56} textAnchor="middle" className="mm-drain-val">
        {amount}
      </text>
      <text x={cx} y={baseY + 16} textAnchor="middle" className="mm-drain-sub">
        #1 {truncateText(topDrain, compact ? 14 : 18)}
      </text>
    </g>
  );
}

function MultiMonthCascade({ exact }: { exact: boolean }) {
  const month = useMonth();
  const MULTI_MONTHS = useMemo(() => buildMonths(month), [month]);
  const compact = useIsCompact(680);
  const [activeId, setActiveId] = useState(MULTI_MONTHS[MULTI_MONTHS.length - 1].id);
  const active = MULTI_MONTHS.find((m) => m.id === activeId) ?? MULTI_MONTHS[MULTI_MONTHS.length - 1];

  const maxPool = Math.max(...MULTI_MONTHS.map((m) => m.poolKobo));
  const maxCarry = Math.max(...MULTI_MONTHS.map((m) => m.closingKobo));
  const avgKept = (
    MULTI_MONTHS.reduce((sum, m) => sum + m.keptShare, 0) / MULTI_MONTHS.length
  ).toFixed(1);

  const carryPipeThickness = (kobo: number) =>
    Math.max(compact ? 7 : 8, Math.min(compact ? 17 : 20, 6 + (kobo / maxCarry) * (compact ? 11 : 14)));

  // Desktop horizontal 4-tank cascade geometry (viewBox 1120 x 426)
  const deskW = 176;
  const deskH = 118;
  const deskDx = 26;
  const deskDy = 18;
  const deskYT = 94;
  const deskYB = deskYT + deskH;
  const deskXLs = [34, 306, 578, 850];
  const deskDrainBaseY = 368;

  // Mobile vertical 4-tank cascade geometry (viewBox 440 x 936)
  const mobW = 192;
  const mobH = 98;
  const mobDx = 24;
  const mobDy = 16;
  const mobXL = 24;
  const mobRowStep = 224;
  const mobDrainCX = 356;

  const renderMiniCuboid = (
    m: MonthTankDatum,
    xL: number,
    yT: number,
    W: number,
    H: number,
    dx: number,
    dy: number,
  ) => {
    const xR = xL + W;
    const yB = yT + H;
    const bxL = xL + dx;
    const bxR = xR + dx;
    const byT = yT - dy;
    const byB = yB - dy;
    const isActive = m.id === activeId;

    // Upper translucent monthly pool waterline + lower emerald kept carryover slab
    const poolLevel = Math.max(0.55, Math.min(0.86, (m.poolKobo / maxPool) * 0.86));
    const keptLevel = Math.max(0.12, Math.min(0.32, (m.keptShare / 100) * 1.45));
    const poolWY = yB - H * poolLevel;
    const poolBWY = byB - H * poolLevel;
    const keptWY = yB - H * keptLevel;
    const keptBWY = byB - H * keptLevel;

    const frontCols = [1, 2, 3].map((n) => xL + (W / 4) * n);
    const backCols = frontCols.map((x) => x + dx);
    const frontMidY = yT + H / 2;
    const backMidY = byT + H / 2;
    const sidePt = (u: number, v: number) =>
      `${(xR + u * dx).toFixed(1)},${(yT + v * H - u * dy).toFixed(1)}`;

    return (
      <g
        className={`mm-tank-node ${isActive ? "is-active" : ""}`}
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        aria-label={`${m.label}: pool ${m.poolText}, outflow ${m.outflowText}, carried ${m.closingText} (${m.keptShare}% kept)`}
        onClick={() => setActiveId(m.id)}
        onMouseEnter={() => setActiveId(m.id)}
        onFocus={() => setActiveId(m.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setActiveId(m.id);
          }
        }}
      >
        {/* Active highlight aura beneath tank */}
        {isActive && (
          <polygon
            className="mm-active-plinth"
            points={`${xL - 8},${yB + 11} ${xR + 9},${yB + 11} ${bxR + 9},${byB + 11} ${bxL - 8},${byB + 11}`}
          />
        )}
        <polygon
          className="tank-shadow"
          points={`${xL + 4},${yB + 6} ${xR + 4},${yB + 6} ${bxR + 4},${byB + 6} ${bxL + 4},${byB + 6}`}
        />

        {/* Inner 3D cuboid walls */}
        <polygon className="tank-wall-back" points={`${bxL},${byT} ${bxR},${byT} ${bxR},${byB} ${bxL},${byB}`} />
        <polygon className="tank-wall-left" points={`${xL},${yT} ${bxL},${byT} ${bxL},${byB} ${xL},${yB}`} />
        <polygon className="tank-wall-floor" points={`${xL},${yB} ${xR},${yB} ${bxR},${byB} ${bxL},${byB}`} />

        <g className="tank-inner-seams">
          {backCols.map((cx) => (
            <line key={cx} x1={cx} y1={byT} x2={cx} y2={byB} />
          ))}
          <line x1={bxL} y1={backMidY} x2={bxR} y2={backMidY} />
          <line x1={bxL} y1={byT} x2={bxL} y2={byB} className="tank-inner-edge" />
          <line x1={bxL} y1={byB} x2={bxR} y2={byB} className="tank-inner-edge" />
          <line x1={xL} y1={yB} x2={bxL} y2={byB} className="tank-inner-edge" />
        </g>

        {/* Layer 1 water: monthly total pool high-water volume (translucent reservoir slate) */}
        <g className="mm-pool-water">
          <polygon
            points={`${xL},${poolWY} ${bxL},${poolBWY} ${bxR},${poolBWY} ${xR},${poolWY}`}
            fill="url(#mm-pool-top)"
          />
          <polygon
            points={`${xL},${poolWY} ${xR},${poolWY} ${xR},${keptWY} ${xL},${keptWY}`}
            fill="url(#mm-pool-front)"
          />
          <polygon
            points={`${xR},${poolWY} ${bxR},${poolBWY} ${bxR},${keptBWY} ${xR},${keptWY}`}
            fill="url(#mm-pool-side)"
          />
          <polyline
            points={`${xL},${poolWY} ${xR},${poolWY} ${bxR},${poolBWY}`}
            className="mm-pool-meniscus"
          />
        </g>

        {/* Layer 2 water: emerald kept carryover slab sitting at tank bottom */}
        <g className="mm-kept-water">
          <polygon
            points={`${xL},${keptWY} ${bxL},${keptBWY} ${bxR},${keptBWY} ${xR},${keptWY}`}
            fill="url(#mm-kept-top)"
          />
          <polygon
            points={`${xL},${keptWY} ${xR},${keptWY} ${xR},${yB} ${xL},${yB}`}
            fill="url(#mm-kept-front)"
          />
          <polygon
            points={`${xR},${keptWY} ${bxR},${keptBWY} ${bxR},${byB} ${xR},${yB}`}
            fill="url(#mm-kept-side)"
          />
          <polyline
            points={`${xL},${keptWY} ${xR},${keptWY} ${bxR},${keptBWY}`}
            className="tank-meniscus is-retained"
          />
        </g>

        {/* Right exterior wall with Braithwaite panels */}
        <polygon className="tank-side-pane" points={`${xR},${yT} ${bxR},${byT} ${bxR},${byB} ${xR},${yB}`} />
        <g className="tank-side-panels">
          <line x1={xR} y1={frontMidY} x2={bxR} y2={backMidY} />
          <line x1={xR + dx / 2} y1={yT - dy / 2} x2={xR + dx / 2} y2={yB - dy / 2} />
          {[0, 1].flatMap((col) =>
            [0, 1].map((row) => (
              <polygon
                key={`${col}-${row}`}
                points={`${sidePt(col * 0.5 + 0.1, row * 0.5 + 0.08)} ${sidePt((col + 1) * 0.5 - 0.1, row * 0.5 + 0.08)} ${sidePt((col + 1) * 0.5 - 0.1, (row + 1) * 0.5 - 0.08)} ${sidePt(col * 0.5 + 0.1, (row + 1) * 0.5 - 0.08)}`}
              />
            )),
          )}
        </g>

        {/* Front glass sheen + structural ribs */}
        <polygon
          points={`${xL},${yT} ${xL + W * 0.34},${yT} ${xL + W * 0.14},${yB} ${xL},${yB}`}
          fill="url(#mm-sheen)"
        />
        <g className="tank-front-ribs">
          {frontCols.map((cx) => (
            <line key={cx} x1={cx} y1={yT} x2={cx} y2={yB} />
          ))}
          <line x1={xL} y1={frontMidY} x2={xR} y2={frontMidY} />
        </g>

        {/* Top roof plane + ribs */}
        <polygon className="tank-top-pane" points={`${xL},${yT} ${bxL},${byT} ${bxR},${byT} ${xR},${yT}`} />
        <g className="tank-roof-ribs">
          {frontCols.map((cx, idx) => (
            <line key={cx} x1={cx} y1={yT} x2={backCols[idx]} y2={byT} />
          ))}
        </g>

        {/* Outer frame + structural base sill */}
        <g className={`tank-frame ${isActive ? "is-mm-active" : ""}`}>
          <polygon
            className="tank-base-sill"
            points={`${xL - 3},${yB} ${xR + 2},${yB} ${xR + 2},${yB + 3.5} ${xL - 3},${yB + 3.5}`}
          />
          <polygon
            className="tank-base-sill-side"
            points={`${xR + 2},${yB} ${bxR + 2},${byB} ${bxR + 2},${byB + 3.5} ${xR + 2},${yB + 3.5}`}
          />
          <rect x={xL} y={yT} width={W} height={H} fill="none" />
          <polyline points={`${xL},${yT} ${bxL},${byT} ${bxR},${byT} ${bxR},${byB} ${xR},${yB}`} fill="none" />
          <line x1={xR} y1={yT} x2={bxR} y2={byT} />
        </g>

        {/* Front face month readout */}
        <g className="mm-tank-readout">
          <text x={xL + W / 2} y={yT + 22} textAnchor="middle" className="mm-month-tag">
            {m.short} 2026{m.current ? " · NOW" : ""}
          </text>
          <text x={xL + W / 2} y={yT + (compact ? 47 : 54)} textAnchor="middle" className="mm-pool-num">
            {exact ? m.poolShort : "100%"}
          </text>
          <text x={xL + W / 2} y={yT + (compact ? 62 : 71)} textAnchor="middle" className="mm-kept-pill">
            {m.keptShare.toFixed(1)}% KEPT · {exact ? m.closingShort : `${m.keptShare.toFixed(1)}%`}
          </text>
        </g>
      </g>
    );
  };

  return (
    <section className="mm-section" aria-label="Multi-month tank to tank balance flow">
      <div className="current-heading">
        <div>
          <p className="eyebrow">Across four months · Tank to tank</p>
          <h2>Every leftover becomes next month's opening pipe.</h2>
        </div>
        <p>
          Each emerald bridge carries one month's closing balance straight into the next tank.
          Click any tank to inspect its drains.
        </p>
      </div>

      <div className="ww-canvas-wrap mm-canvas-wrap">
        <svg
          className="ww-schematic"
          viewBox={compact ? "0 0 440 872" : "0 0 1120 422"}
          role="region"
          aria-label="Four-month tank-to-tank waterworks balance chain from August to November 2026"
        >
          <defs>
            <linearGradient id="mm-pool-top" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#eaf3f6" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#c1d8e0" stopOpacity="0.82" />
            </linearGradient>
            <linearGradient id="mm-pool-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d6b80" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#3d6b80" stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id="mm-pool-side" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2c5669" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1e4050" stopOpacity="0.38" />
            </linearGradient>
            <linearGradient id="mm-kept-top" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9cd3b5" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#5aa67d" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id="mm-kept-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c6b43" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#145132" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id="mm-kept-side" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#165636" stopOpacity="0.86" />
              <stop offset="100%" stopColor="#0f3e26" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="mm-sheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="mm-carry-h" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#185938" />
              <stop offset="28%" stopColor="#77be97" />
              <stop offset="56%" stopColor="#1f754a" />
              <stop offset="100%" stopColor="#114028" />
            </linearGradient>
            <linearGradient id="mm-carry-v" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#185938" />
              <stop offset="28%" stopColor="#77be97" />
              <stop offset="56%" stopColor="#1f754a" />
              <stop offset="100%" stopColor="#114028" />
            </linearGradient>
            <linearGradient id="mm-inflow-v" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9bb0b9" />
              <stop offset="25%" stopColor="#e5eff2" />
              <stop offset="52%" stopColor="#c2d2d9" />
              <stop offset="100%" stopColor="#7b8f99" />
            </linearGradient>
            <linearGradient id="mm-storex-shade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#14130f" stopOpacity="0.34" />
              <stop offset="22%" stopColor="#ffffff" stopOpacity="0.3" />
              <stop offset="38%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="72%" stopColor="#14130f" stopOpacity="0.16" />
              <stop offset="92%" stopColor="#14130f" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="mm-storex-shoulder" x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#14130f" stopOpacity="0.22" />
              <stop offset="26%" stopColor="#ffffff" stopOpacity="0.36" />
              <stop offset="90%" stopColor="#14130f" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id="mm-storex-top" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#14130f" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {!compact ? (
            /* ================= DESKTOP HORIZONTAL 4-TANK CASCADE ================= */
            <g>
              {/* Subtle datum baseline under the Storex drain drums */}
              <line x1={20} y1={deskDrainBaseY + 2} x2={1100} y2={deskDrainBaseY + 2} className="mm-datum-line" />

              {/* Incoming opening stub feeding August from July */}
              <g className="mm-carry-pipe">
                <rect x={4} y={190} width={30} height={11} fill="url(#mm-carry-h)" />
                <line x1={4} y1={195.5} x2={32} y2={195.5} className="mm-carry-glint" />
                <rect x={30} y={187} width={5} height={17} rx={1} className="tank-flange" />
              </g>

              {/* Bottom drain vertical pipes + miniature 3D Storex outflow drums */}
              {MULTI_MONTHS.map((m, idx) => {
                const xL = deskXLs[idx];
                const cx = xL + deskW / 2 + deskDx / 2;
                const drainPipeW = 14 + (m.outflowKobo / maxPool) * 14;
                const fillRatio = m.outflowKobo / maxPool;
                return (
                  <g key={`drain-${m.id}`}>
                    <path
                      d={`M ${cx} ${deskYB} L ${cx} ${deskDrainBaseY - 62}`}
                      className="pipe-casing"
                      style={{ strokeWidth: drainPipeW + 2.4 }}
                    />
                    <path
                      d={`M ${cx} ${deskYB} L ${cx} ${deskDrainBaseY - 62}`}
                      className="pipe-body"
                      style={{ stroke: m.topDrainColor, strokeWidth: drainPipeW }}
                    />
                    <path
                      d={`M ${cx} ${deskYB} L ${cx} ${deskDrainBaseY - 62}`}
                      className="pipe-sheen"
                      style={{ strokeWidth: Math.max(2, drainPipeW * 0.26) }}
                    />
                    <path
                      d={`M ${cx} ${deskYB + 6} L ${cx} ${deskDrainBaseY - 64}`}
                      className="pipe-glint"
                      style={{ strokeWidth: 2 }}
                    />
                    <rect
                      x={cx - drainPipeW / 2 - 5}
                      y={deskYB + 1}
                      width={drainPipeW + 10}
                      height={7}
                      rx={1.5}
                      className="tank-flange"
                    />
                    <MiniStorexDrain
                      cx={cx}
                      baseY={deskDrainBaseY}
                      color={m.topDrainColor}
                      fillRatio={fillRatio}
                      amount={exact ? `−${m.outflowShort}` : `−${(100 - m.keptShare).toFixed(0)}%`}
                      topDrain={m.topDrain}
                      compact={false}
                    />
                  </g>
                );
              })}

              {/* The 4 3D Cuboid Monthly Tanks */}
              {MULTI_MONTHS.map((m, idx) => (
                <g key={m.id}>
                  {renderMiniCuboid(m, deskXLs[idx], deskYT, deskW, deskH, deskDx, deskDy)}
                </g>
              ))}

              {/* Top Fresh Income Feeder Pipes seated onto each tank roof */}
              {MULTI_MONTHS.map((m, idx) => {
                const xL = deskXLs[idx];
                const cx = xL + deskW / 2 + deskDx / 2;
                const roofMidY = deskYT - deskDy / 2;
                const inW = 14 + (m.inflowKobo / maxPool) * 14;
                return (
                  <g key={`in-${m.id}`} className="mm-inflow-pipe">
                    <ellipse cx={cx} cy={roofMidY} rx={inW * 0.72} ry={3.8} className="tank-flange" />
                    <rect x={cx - inW / 2} y={28} width={inW} height={roofMidY - 28} fill="url(#mm-inflow-v)" />
                    <line x1={cx - inW / 2} y1={28} x2={cx - inW / 2} y2={roofMidY} className="tank-pipe-edge" />
                    <line x1={cx + inW / 2} y1={28} x2={cx + inW / 2} y2={roofMidY} className="tank-pipe-edge" />
                    <line x1={cx} y1={30} x2={cx} y2={roofMidY - 4} className="intake-flow-glint" />
                    <text x={cx} y={19} textAnchor="middle" className="mm-inflow-tag">
                      +{exact ? m.inflowShort : `${((m.inflowKobo / m.poolKobo) * 100).toFixed(0)}%`} IN
                    </text>
                  </g>
                );
              })}

              {/* Tank-to-Tank 3D Emerald Carryover Bridges connecting right outlet -> next left inlet */}
              {MULTI_MONTHS.map((m, idx) => {
                const xL = deskXLs[idx];
                const startX = xL + deskW + deskDx * 0.52;
                const isLast = idx === MULTI_MONTHS.length - 1;
                const endX = isLast ? 1098 : deskXLs[idx + 1];
                const pipeY = deskYB - 18;
                const pH = carryPipeThickness(m.closingKobo);
                const midX = (startX + endX) / 2;

                return (
                  <g key={`bridge-${m.id}`} className="mm-carry-pipe">
                    <rect
                      x={startX}
                      y={pipeY - pH / 2}
                      width={endX - startX}
                      height={pH}
                      fill="url(#mm-carry-h)"
                    />
                    <line x1={startX} y1={pipeY - pH / 2} x2={endX} y2={pipeY - pH / 2} className="tank-pipe-edge" />
                    <line x1={startX} y1={pipeY + pH / 2} x2={endX} y2={pipeY + pH / 2} className="tank-pipe-edge" />
                    <line x1={startX + 4} y1={pipeY} x2={endX - 4} y2={pipeY} className="mm-carry-glint" />
                    {/* Outlet flange on source tank's right wall */}
                    <ellipse cx={startX} cy={pipeY} rx={3.6} ry={pH * 0.68} className="mm-carry-flange" />
                    {/* Inlet flange on next tank's left wall (or arrow to Dec) */}
                    {!isLast ? (
                      <rect x={endX - 3.5} y={pipeY - pH / 2 - 3} width={5} height={pH + 6} rx={1} className="mm-carry-flange" />
                    ) : (
                      <polygon
                        points={`${endX - 1},${pipeY - pH * 0.72} ${endX + 10},${pipeY} ${endX - 1},${pipeY + pH * 0.72}`}
                        fill="var(--ledger)"
                      />
                    )}
                    {/* Carryover readout sitting cleanly above the emerald bridge */}
                    <text
                      x={isLast ? endX - 18 : midX + 5}
                      y={pipeY - pH / 2 - 9}
                      textAnchor="middle"
                      className="mm-carry-label"
                    >
                      {exact ? m.closingShort : `${m.keptShare.toFixed(1)}%`}
                    </text>
                    <text
                      x={isLast ? endX - 18 : midX + 5}
                      y={pipeY + pH / 2 + 13}
                      textAnchor="middle"
                      className="mm-carry-arrow"
                    >
                      {isLast ? "TO DEC →" : "CARRIED →"}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : (
            /* ================= MOBILE VERTICAL 4-TANK CASCADE ================= */
            <g>
              {MULTI_MONTHS.map((m, idx) => {
                const yT = 36 + idx * mobRowStep;
                const yB = yT + mobH;
                const tankCX = mobXL + mobW / 2 + mobDx / 2;
                const pipeOutX = mobXL + mobW + mobDx * 0.55;
                const drainY = yT + 24;
                const drainW = 10 + (m.outflowKobo / maxPool) * 9;
                const isLast = idx === MULTI_MONTHS.length - 1;
                const nextRoofY = yT + mobRowStep - mobDy / 2;
                const carryW = carryPipeThickness(m.closingKobo);
                const drainBaseY = yB + 18;
                const drainTopY = drainBaseY - 58;
                const prevCarryW = idx > 0 ? carryPipeThickness(MULTI_MONTHS[idx - 1].closingKobo) : 0;
                const roofMidY = yT - mobDy / 2;

                return (
                  <g key={`mob-${m.id}`}>
                    {/* Horizontal branch from cuboid tank to mini Storex drain on right */}
                    <path
                      d={`M ${pipeOutX} ${drainY} L ${mobDrainCX - 14} ${drainY} Q ${mobDrainCX} ${drainY}, ${mobDrainCX} ${drainY + 14} L ${mobDrainCX} ${drainTopY}`}
                      className="pipe-casing"
                      style={{ strokeWidth: drainW + 2.2 }}
                    />
                    <path
                      d={`M ${pipeOutX} ${drainY} L ${mobDrainCX - 14} ${drainY} Q ${mobDrainCX} ${drainY}, ${mobDrainCX} ${drainY + 14} L ${mobDrainCX} ${drainTopY}`}
                      className="pipe-body"
                      style={{ stroke: m.topDrainColor, strokeWidth: drainW }}
                    />
                    <path
                      d={`M ${pipeOutX} ${drainY} L ${mobDrainCX - 14} ${drainY} Q ${mobDrainCX} ${drainY}, ${mobDrainCX} ${drainY + 14} L ${mobDrainCX} ${drainTopY}`}
                      className="pipe-glint"
                      style={{ strokeWidth: 1.8 }}
                    />

                    {/* Vertical emerald carryover pipe dropping straight into next month's cuboid tank */}
                    {!isLast ? (
                      <g className="mm-carry-pipe">
                        <rect
                          x={tankCX - carryW / 2}
                          y={yB}
                          width={carryW}
                          height={nextRoofY - yB}
                          fill="url(#mm-carry-v)"
                        />
                        <line x1={tankCX - carryW / 2} y1={yB} x2={tankCX - carryW / 2} y2={nextRoofY} className="tank-pipe-edge" />
                        <line x1={tankCX + carryW / 2} y1={yB} x2={tankCX + carryW / 2} y2={nextRoofY} className="tank-pipe-edge" />
                        <line x1={tankCX} y1={yB + 6} x2={tankCX} y2={nextRoofY - 6} className="intake-flow-glint" />
                        <rect x={tankCX - carryW / 2 - 4} y={yB + 1} width={carryW + 8} height={6} rx={1} className="mm-carry-flange" />
                        <text
                          x={tankCX + carryW / 2 + 10}
                          y={(yB + nextRoofY) / 2 + 2}
                          className="mm-carry-label"
                        >
                          ↓ {exact ? m.closingShort : `${m.keptShare.toFixed(1)}%`} TO {MULTI_MONTHS[idx + 1].short}
                        </text>
                      </g>
                    ) : (
                      <g className="mm-carry-pipe">
                        <rect x={tankCX - carryW / 2} y={yB} width={carryW} height={36} fill="url(#mm-carry-v)" />
                        <polygon
                          points={`${tankCX - carryW * 0.72},${yB + 35} ${tankCX},${yB + 46} ${tankCX + carryW * 0.72},${yB + 35}`}
                          fill="var(--ledger)"
                        />
                        <text x={tankCX + carryW / 2 + 10} y={yB + 28} className="mm-carry-label">
                          ↓ {exact ? m.closingShort : `${m.keptShare.toFixed(1)}%`} TO DEC
                        </text>
                      </g>
                    )}

                    {renderMiniCuboid(m, mobXL, yT, mobW, mobH, mobDx, mobDy)}

                    {idx > 0 && (
                      <ellipse
                        cx={tankCX}
                        cy={roofMidY}
                        rx={prevCarryW * 0.78}
                        ry={3.4}
                        className="mm-carry-flange"
                      />
                    )}

                    <MiniStorexDrain
                      cx={mobDrainCX}
                      baseY={drainBaseY}
                      color={m.topDrainColor}
                      fillRatio={m.outflowKobo / maxPool}
                      amount={exact ? `−${m.outflowShort}` : `−${(100 - m.keptShare).toFixed(0)}%`}
                      topDrain={m.topDrain}
                      compact
                    />
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>

      {/* Interactive Selected-Month Breakdown Ledger */}
      <div className="mm-inspector">
        <div className="mm-inspector-head">
          <div>
            <div className="mm-month-pills" role="tablist" aria-label="Select month in tank chain">
              {MULTI_MONTHS.map((m) => (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={m.id === activeId}
                  className={m.id === activeId ? "is-active" : ""}
                  onClick={() => setActiveId(m.id)}
                >
                  {m.short}
                  <span>{m.keptShare.toFixed(1)}%</span>
                </button>
              ))}
            </div>
            <h3>{active.label}</h3>
            <p className="mm-quip">{active.quip}</p>
          </div>
          <div className="mm-avg-note">
            <span>4-month avg kept</span>
            <strong>{avgKept}%</strong>
          </div>
        </div>

        <div className="mm-arithmetic">
          <span>
            Opening <b>{exact ? active.openingText : `${((active.openingKobo / active.poolKobo) * 100).toFixed(1)}%`}</b>
          </span>
          <i>+</i>
          <span>
            Came in <b>{exact ? active.inflowText : `${((active.inflowKobo / active.poolKobo) * 100).toFixed(1)}%`}</b>
          </span>
          <i>−</i>
          <span>
            Outflow <b>{exact ? active.outflowText : `${(100 - active.keptShare).toFixed(1)}%`}</b>
          </span>
          <i>=</i>
          <span className="is-kept">
            Carried forward <b>{exact ? active.closingText : `${active.keptShare.toFixed(1)}%`}</b>
          </span>
        </div>

        <div className="mm-top-drains">
          {active.drains.map((drain) => (
            <div className="mm-drain-row" key={drain.label}>
              <span className="mm-drain-dot" style={{ background: drain.color }} />
              <b>{drain.label}</b>
              <div className="mm-drain-bar">
                <i style={{ width: `${Math.min(100, drain.share * 2.4)}%`, background: drain.color }} />
              </div>
              <strong>{exact ? drain.text : `${drain.share.toFixed(1)}%`}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function MoneyRoute({
  items,
  exact,
  lens,
  onSelect,
}: {
  items: RiverItem[];
  exact: boolean;
  lens: Lens;
  onSelect: (item: RiverItem) => void;
}) {
  const month = useMonth();
  const compact = useIsCompact(680);
  const [hovered, setHovered] = useState<string | null>(null);

  const hoveredItem = items.find((item) => item.label === hovered) ?? null;

  const cols = compact ? 2 : 4;
  const rows: RiverItem[][] = [];
  for (let i = 0; i < items.length; i += cols) {
    rows.push(items.slice(i, i + cols));
  }

  // Panoramic desktop (1120px) vs crisp 2-col mobile (440px) coordinate system
  const viewW = compact ? 440 : 1120;
  const centerX = viewW / 2;

  const topTankW = compact ? 246 : 380;
  const topTankH = compact ? 112 : 144;
  const topDx = compact ? 34 : 52;
  const topDy = compact ? 22 : 34;
  const topTankY = compact ? 64 : 84;
  const topSectionEnd = topTankY + topTankH + (compact ? 38 : 48);

  const rowH = compact ? 236 : 272;
  const bottomStartY = topSectionEnd + rows.length * rowH;
  const botTankH = compact ? 108 : 132;
  const botTankY = bottomStartY + (compact ? 52 : 66);
  const totalH = botTankY + botTankH + (compact ? 26 : 34);

  const riserWidth = (pct: number) =>
    compact ? 9 + (pct / 100) * 34 : 13 + (pct / 100) * 48;
  const pipeWidth = (share: number) =>
    Math.max(compact ? 4.5 : 5.5, Math.min(compact ? 18 : 26, 4 + Math.sqrt(share) * (compact ? 2.4 : 3.6)));

  const getSlots = (count: number) => {
    if (compact) {
      return count === 1 ? [98] : [98, 342];
    }
    if (count === 4) return [134, 354, 766, 986];
    if (count === 3) return [186, 386, 804];
    if (count === 2) return [308, 812];
    return [308];
  };

  // Compute remaining pool percentage entering and exiting each tier
  const rowMetas = rows.reduce<
    Array<{
      rowItems: RiverItem[];
      startIndex: number;
      startPct: number;
      endPct: number;
      rowTop: number;
      baseY: number;
      slots: number[];
    }>
  >((acc, rowItems, rowIndex) => {
    const prevEnd = rowIndex === 0 ? 100 : acc[rowIndex - 1].endPct;
    const rowKobo = rowItems.reduce((sum, item) => sum + item.kobo, 0);
    const rowPctDrop = (rowKobo / month.totals.pool.kobo) * 100;
    const endPct = Math.max(month.totals.remainingShare, prevEnd - rowPctDrop);
    const startIndex = rowIndex === 0 ? 0 : acc[rowIndex - 1].startIndex + acc[rowIndex - 1].rowItems.length;
    const rowTop = topSectionEnd + rowIndex * rowH;
    const baseY = rowTop + (compact ? 174 : 204);
    acc.push({
      rowItems,
      startIndex,
      startPct: prevEnd,
      endPct,
      rowTop,
      baseY,
      slots: getSlots(rowItems.length),
    });
    return acc;
  }, []);

  const openingShare = (month.totals.opening.kobo / month.totals.pool.kobo) * 100;
  const inflowShare = (month.totals.inflow.kobo / month.totals.pool.kobo) * 100;
  const topRoofMidY = topTankY - topDy / 2;
  const openPipeX = centerX - (compact ? 44 : 88);
  const inPipeX = centerX + (compact ? 40 : 76);
  const openPipeW = compact ? 9 : 13;
  const inPipeW = compact ? 22 : 34;

  return (
    <section className="money-current" aria-label={`Full waterworks money movement by ${lens}`}>
      <div className="current-heading">
        <div>
          <p className="eyebrow">Now follow the route</p>
          <h2>Where each coin actually walked off to.</h2>
        </div>
        <p>
          One overhead waterworks tank. Every single outflow piped into its own 3D Storex tank.
        </p>
      </div>

      <div className="ww-bar" aria-live="polite">
        {hoveredItem ? (
          <div className="ww-bar-focus">
            <i style={{ background: hoveredItem.color }} />
            <b>{hoveredItem.label}</b>
            <em>{flowQuip(hoveredItem.label)}</em>
            <span>
              {exact ? hoveredItem.text : `${hoveredItem.share.toFixed(1)}%`} · {hoveredItem.note}
            </span>
          </div>
        ) : (
          <div className="ww-bar-idle">
            <span>
              <strong>{items.length} Storex tanks</strong> · Full {lens} map + {month.totals.remainingShare.toFixed(1)}% reserve
            </span>
            <small>Hover any tank to trace its pipe · click for receipt evidence</small>
          </div>
        )}
        <div className="ww-bar-totals">
          <span>
            IN <b>{exact ? month.totals.pool.text : "100%"}</b>
          </span>
          <span>
            OUT <b>{exact ? month.totals.outflow.text : "91.0%"}</b>
          </span>
          <span className="is-kept">
            KEPT <b>{exact ? month.totals.remaining.text : `${month.totals.remainingShare.toFixed(1)}%`}</b>
          </span>
        </div>
      </div>

      <div className="ww-canvas-wrap">
        <svg
          className={`ww-schematic ${hovered ? "has-focus" : ""}`}
          viewBox={`0 0 ${viewW} ${totalH}`}
          role="region"
          aria-label="Complete 3D waterworks tank and Storex branch distribution diagram"
        >
          <defs>
            {/* 3D Cuboid water fills */}
            <linearGradient id="water-front-source" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d6b80" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#2c5568" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id="water-top-source" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#eaf3f6" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#bdd5de" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="water-side-source" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2c5669" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#1e4050" stopOpacity="0.5" />
            </linearGradient>
            <linearGradient id="water-front-retained" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c6b43" stopOpacity="0.74" />
              <stop offset="100%" stopColor="#145132" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="water-top-retained" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9cd3b5" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#5aa67d" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="water-side-retained" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#165636" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#0f3e26" stopOpacity="0.94" />
            </linearGradient>
            <linearGradient id="tank-sheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="tank-stream-retained" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c6b43" stopOpacity="0.62" />
              <stop offset="28%" stopColor="#1c6b43" stopOpacity="0.1" />
              <stop offset="72%" stopColor="#1c6b43" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#1c6b43" stopOpacity="0.68" />
            </linearGradient>

            {/* 3D Cylindrical Central Riser Shading */}
            <linearGradient id="riser-cyl" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9bb0b9" />
              <stop offset="22%" stopColor="#e5eff2" />
              <stop offset="42%" stopColor="#c7d6dc" />
              <stop offset="78%" stopColor="#94a8b1" />
              <stop offset="100%" stopColor="#7b8f99" />
            </linearGradient>
            <linearGradient id="riser-cyl-green" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1c6b43" />
              <stop offset="28%" stopColor="#6eb48f" />
              <stop offset="56%" stopColor="#2c8456" />
              <stop offset="100%" stopColor="#144c2f" />
            </linearGradient>
            <linearGradient id="intake-cyl-open" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8a8273" />
              <stop offset="28%" stopColor="#e0d8c8" />
              <stop offset="58%" stopColor="#b9b09f" />
              <stop offset="100%" stopColor="#777063" />
            </linearGradient>

            {/* 3D Ribbed Storex Cylindrical Lighting Overlays */}
            <linearGradient id="storex-cyl-shade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#14130f" stopOpacity="0.34" />
              <stop offset="22%" stopColor="#ffffff" stopOpacity="0.3" />
              <stop offset="38%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="72%" stopColor="#14130f" stopOpacity="0.16" />
              <stop offset="92%" stopColor="#14130f" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="storex-shoulder-shade" x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#14130f" stopOpacity="0.22" />
              <stop offset="26%" stopColor="#ffffff" stopOpacity="0.36" />
              <stop offset="56%" stopColor="#ffffff" stopOpacity="0.08" />
              <stop offset="90%" stopColor="#14130f" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#14130f" stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id="storex-top-shade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#14130f" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {/* Subtle architectural blueprint background grid lines */}
          <g className="ww-grid-lines" aria-hidden="true">
            <line x1={centerX} y1={topSectionEnd} x2={centerX} y2={botTankY} />
            {rowMetas.map((row, rIdx) => (
              <line key={rIdx} x1={20} y1={row.baseY + 2} x2={viewW - 20} y2={row.baseY + 2} />
            ))}
          </g>

          {/* BIG Overhead 3D Cuboid Braithwaite Supply Tank */}
          <CuboidTankSvg
            variant="source"
            centerX={centerX}
            yT={topTankY}
            W={topTankW}
            H={topTankH}
            dx={topDx}
            dy={topDy}
            level={0.85}
            eyebrow="AVAILABLE THIS MONTH"
            value={exact ? month.totals.pool.text : "100.0%"}
            caption="OPENING + MONEY IN"
            gaugeLabel="100%"
            compact={compact}
            outletWidth={riserWidth(100)}
            outletEndY={topSectionEnd}
          />

          {/* Top Intake Feeder Pipes seated directly onto the overhead tank's roof */}
          <g className="ww-intake-pipes">
            {/* Opening balance feeder */}
            <ellipse cx={openPipeX} cy={topRoofMidY} rx={openPipeW * 0.88} ry={3.6} className="tank-flange" />
            <rect
              x={openPipeX - openPipeW / 2}
              y={8}
              width={openPipeW}
              height={topRoofMidY - 8}
              fill="url(#intake-cyl-open)"
            />
            <line x1={openPipeX - openPipeW / 2} y1={8} x2={openPipeX - openPipeW / 2} y2={topRoofMidY} className="tank-pipe-edge" />
            <line x1={openPipeX + openPipeW / 2} y1={8} x2={openPipeX + openPipeW / 2} y2={topRoofMidY} className="tank-pipe-edge" />
            <line x1={openPipeX} y1={10} x2={openPipeX} y2={topRoofMidY - 4} className="intake-flow-glint" />
            <text
              x={openPipeX - openPipeW / 2 - 10}
              y={compact ? 20 : 26}
              textAnchor="end"
              className="intake-label"
            >
              OPENING
            </text>
            <text
              x={openPipeX - openPipeW / 2 - 10}
              y={compact ? 34 : 42}
              textAnchor="end"
              className="intake-value"
            >
              {exact ? month.totals.opening.text : `${openingShare.toFixed(1)}%`}
            </text>

            {/* Came in main feeder */}
            <ellipse cx={inPipeX} cy={topRoofMidY} rx={inPipeW * 0.68} ry={4.4} className="tank-flange" />
            <rect
              x={inPipeX - inPipeW / 2}
              y={8}
              width={inPipeW}
              height={topRoofMidY - 8}
              fill="url(#riser-cyl)"
            />
            <line x1={inPipeX - inPipeW / 2} y1={8} x2={inPipeX - inPipeW / 2} y2={topRoofMidY} className="tank-pipe-edge" />
            <line x1={inPipeX + inPipeW / 2} y1={8} x2={inPipeX + inPipeW / 2} y2={topRoofMidY} className="tank-pipe-edge" />
            <line x1={inPipeX} y1={10} x2={inPipeX} y2={topRoofMidY - 4} className="intake-flow-glint" />
            <text
              x={inPipeX + inPipeW / 2 + 10}
              y={compact ? 20 : 26}
              textAnchor="start"
              className="intake-label"
            >
              CAME IN
            </text>
            <text
              x={inPipeX + inPipeW / 2 + 10}
              y={compact ? 34 : 42}
              textAnchor="start"
              className="intake-value"
            >
              {exact ? month.totals.inflow.text : `${inflowShare.toFixed(1)}%`}
            </text>
          </g>

          {/* Layer 1 of Distribution Yard: 3D Cylindrical Branch Pipes (drawn under riser collars & Storex inlets) */}
          <g className="ww-pipes">
            {rowMetas.map((row) =>
              row.rowItems.map((item, colIdx) => {
                const cx = row.slots[colIdx];
                const isLeft = cx < centerX;
                const isOuter = !compact && row.rowItems.length >= 3 && (colIdx === 0 || colIdx === row.rowItems.length - 1);
                const scale = 0.74 + Math.min(1, Math.sqrt(item.share / 38)) * (compact ? 0.24 : 0.34);
                const bw = (compact ? 84 : 104) * scale;
                const rx = bw / 2;
                const ry = rx * 0.25;
                const bh = (compact ? 68 : 84) * scale;
                const sh = bh * 0.19;
                const neckY = row.baseY - ry - bh - sh;
                const inletX = cx + (isLeft ? rx * 0.48 : -rx * 0.48);
                const inletY = neckY + sh * 0.48;

                const tapY = row.rowTop + (isOuter ? 24 : compact ? 36 : 62);
                const midRiserW = riserWidth((row.startPct + row.endPct) / 2);
                const startX = centerX + (isLeft ? -midRiserW * 0.38 : midRiserW * 0.38);
                const pW = pipeWidth(item.share);

                // Nested smooth 3D hydraulic elbow path: horizontal run then crisp vertical drop into Storex shoulder
                const turnX = inletX;
                const bendSpan = Math.min(Math.abs(turnX - startX) * 0.48, compact ? 52 : 96);
                const c1x = isLeft ? startX - bendSpan : startX + bendSpan;
                const c2x = turnX;
                const c2y = tapY;
                const elbowDropY = Math.min(inletY - 12, tapY + (isOuter ? 44 : 34));
                const d = `M ${startX} ${tapY} C ${c1x} ${tapY}, ${c2x} ${c2y}, ${turnX} ${elbowDropY} L ${inletX} ${inletY}`;

                const isHovered = hovered === item.label;
                const isDimmed = hovered !== null && !isHovered;

                return (
                  <g
                    key={`pipe-${lens}-${item.label}`}
                    className={`pipe-branch ${isHovered ? "is-hovered" : ""} ${isDimmed ? "is-dimmed" : ""}`}
                  >
                    {/* Outer dark casing giving 3D depth */}
                    <path d={d} className="pipe-casing" style={{ strokeWidth: pW + 2.6 }} />
                    {/* Colored 3D cylindrical pipe body */}
                    <path d={d} className="pipe-body" style={{ stroke: item.color, strokeWidth: pW }} />
                    {/* Tubular specular sheen along top-left ridge */}
                    <path
                      d={d}
                      className="pipe-sheen"
                      style={{ strokeWidth: Math.max(1.4, pW * 0.28) }}
                    />
                    {/* Animated water current traveling from overhead tank into Storex tank */}
                    <path
                      d={d}
                      className="pipe-glint"
                      style={{ strokeWidth: Math.max(1, pW * 0.14) }}
                    />
                    {/* Bolted valve tap collar where pipe exits central riser */}
                    <rect
                      x={startX - 3}
                      y={tapY - pW / 2 - 2.5}
                      width={6}
                      height={pW + 5}
                      rx={1.5}
                      className="pipe-tap-collar"
                    />
                  </g>
                );
              }),
            )}
          </g>

          {/* Layer 2: Central 3D Shaded Main Riser Pipe stepping down row-by-row */}
          <g className="ww-riser">
            {rowMetas.map((row, rIdx) => {
              const wTop = riserWidth(row.startPct);
              const wBot = riserWidth(row.endPct);
              const y0 = row.rowTop;
              const y1 = row.rowTop + rowH;
              const isLastRow = rIdx === rowMetas.length - 1;

              return (
                <g key={`riser-${rIdx}`}>
                  <polygon
                    points={`${centerX - wTop / 2},${y0} ${centerX + wTop / 2},${y0} ${centerX + wBot / 2},${y1} ${centerX - wBot / 2},${y1}`}
                    fill={isLastRow && row.endPct <= 12 ? "url(#riser-cyl)" : "url(#riser-cyl)"}
                  />
                  <line x1={centerX - wTop / 2} y1={y0} x2={centerX - wBot / 2} y2={y1} className="tank-pipe-edge" />
                  <line x1={centerX + wTop / 2} y1={y0} x2={centerX + wBot / 2} y2={y1} className="tank-pipe-edge" />
                  <line x1={centerX} y1={y0 + 6} x2={centerX} y2={y1 - 6} className="tank-pipe-spine" />

                  {/* Bolted pipe reducer flange & remaining volume stamp between tiers */}
                  <rect
                    x={centerX - wBot / 2 - 6}
                    y={y1 - 4}
                    width={wBot + 12}
                    height={7}
                    rx={1.5}
                    className="tank-flange"
                  />
                  <text
                    x={centerX + wBot / 2 + 12}
                    y={y1 - 8}
                    className="riser-level-tag"
                  >
                    {row.endPct.toFixed(0)}% LEFT
                  </text>
                </g>
              );
            })}
          </g>

          {/* Layer 3: Fleet of Interactive 3D Ribbed Storex Tanks */}
          <g className="ww-storex-fleet">
            {rowMetas.map((row) =>
              row.rowItems.map((item, colIdx) => {
                const cx = row.slots[colIdx];
                const scale = 0.74 + Math.min(1, Math.sqrt(item.share / 38)) * (compact ? 0.24 : 0.34);
                const globalIdx = row.startIndex + colIdx;
                return (
                  <StorexTankSvg
                    key={`storex-${lens}-${item.label}`}
                    item={item}
                    index={globalIdx}
                    cx={cx}
                    baseY={row.baseY}
                    scale={scale}
                    isLeft={cx < centerX}
                    exact={exact}
                    compact={compact}
                    isHovered={hovered === item.label}
                    isDimmed={hovered !== null && hovered !== item.label}
                    onHover={setHovered}
                    onSelect={onSelect}
                  />
                );
              }),
            )}
          </g>

          {/* Bottom 3D Cuboid Reserve Tank ("Still yours") catching the final 9% green trickle */}
          <CuboidTankSvg
            variant="retained"
            centerX={centerX}
            yT={botTankY}
            W={topTankW}
            H={botTankH}
            dx={topDx}
            dy={topDy}
            level={month.totals.remainingShare / 100}
            eyebrow="STILL YOURS"
            value={exact ? month.totals.remaining.text : `${month.totals.remainingShare.toFixed(1)}%`}
            caption={`${month.totals.remainingShare.toFixed(1)}% REACHED THE OTHER SIDE`}
            gaugeLabel={`${month.totals.remainingShare.toFixed(0)}%`}
            compact={compact}
            inletWidth={riserWidth(month.totals.remainingShare)}
            inletStartY={bottomStartY}
          />
        </svg>
      </div>
    </section>
  );
}

function Report({
  onBack,
  session,
}: {
  onBack: () => void;
  session: OwomidaSession;
}) {
  const month = useMonth();
  const isParsed = useIsParsed();
  const [lens, setLens] = useState<Lens>("category");
  const [mode, setMode] = useState<ReportMode>("moneymap");
  const [exact, setExact] = useState(true);
  const [selected, setSelected] = useState<RiverItem | null>(null);

  const items = useMemo<RiverItem[]>(() => {
    if (lens === "hour") {
      return month.time.map((item) => ({
        ...item,
        note: `${item.count} payments · ${item.window}`,
      }));
    }
    if (lens === "person") {
      const personColors = [
        "#3D6B80",
        "#5B4B8A",
        "#6E6656",
        "#A9701F",
        "#B4341F",
        "#1F7A6B",
        "#4E7A2E",
        "#4A6FA5",
      ];
      return [
        ...month.people.map((item, index) => ({
          ...item,
          color: personColors[index % personColors.length],
          note: `${item.count} ${item.count === 1 ? "payment" : "payments"}`,
        })),
        {
          label: month.peopleTail.label,
          text: month.peopleTail.text,
          share: month.peopleTail.share,
          count: month.peopleTail.count,
          kobo: month.peopleTail.kobo,
          color: "#55606E",
          note: `${month.peopleTail.count} smaller recipients`,
        },
      ];
    }
    return month.categories;
  }, [lens, month]);

  return (
    <main className="report-page paper-grain">
      <section className="report-shell">
        <div className="report-toolbar">
          <button className="back-link" onClick={onBack}>← Overview</button>
          <div className="privacy-toggle">
            <span>Show</span>
            <button onClick={() => setExact(!exact)} aria-pressed={!exact}>
              <i className={!exact ? "shifted" : ""} />
              <b>{exact ? "₦ exact" : "% share"}</b>
            </button>
          </div>
        </div>

        <nav className="fl-mode-tabs" aria-label="Workspace view">
          <button
            className={mode === "moneymap" ? "active" : ""}
            onClick={() => setMode("moneymap")}
          >
            Money-Map
          </button>
          <button
            className={mode === "tracker" ? "active" : ""}
            onClick={() => setMode("tracker")}
          >
            Tracker &amp; budgets
          </button>
        </nav>

        <div className="source-row">
          {month.meta.sources.map((source) => (
            <span key={source.bank}><i /> {source.bank} {source.rows} {source.rows === 1 ? "row" : "rows"}</span>
          ))}
          <span>{month.meta.period}</span>
        </div>

        {mode === "moneymap" ? (
          <>
            <div className="stamp rise">
              <span>{month.verdict.label}</span>
              <h1>{month.verdict.sentence}</h1>
            </div>

            <StatTrio report />

            <SpendingMindMapLedger
              key={lens}
              analysis={session.analysis}
              lens={lens}
              onLensChange={setLens}
              exact={exact}
              onSelectSlice={(slice) =>
                setSelected({
                  label: slice.label,
                  text: exact ? fmtN(slice.total) : `${slice.pct.toFixed(1)}%`,
                  count: slice.count,
                  share: Math.round(slice.pct * 10) / 10,
                  color: slice.color,
                  note: `${slice.count} ${slice.count === 1 ? "transaction" : "transactions"}`,
                  kobo: slice.total,
                })
              }
            />

            <HundredStory items={items} onSelect={setSelected} />

            {lens === "category" && <LeakCompare />}

            {!isParsed && <MultiMonthCascade exact={exact} />}

            <section className="remaining">
              <div>
                <p className="eyebrow">Still yours</p>
                <strong>{exact ? month.totals.remaining.text : `${month.totals.remainingShare.toFixed(1)}%`}</strong>
                <span>{month.totals.remainingShare.toFixed(1)}% of the pool</span>
              </div>
              <div className="residual-list">
                {month.residual.map((item) => (
                  <p key={item.label}><span>{item.label}</span><b>{item.text}</b></p>
                ))}
              </div>
            </section>

            <section className="insights report-section">
              <div className="section-title">
                <p className="eyebrow">What the numbers say</p>
                <span>Behaviour, not blame</span>
              </div>
              <div className="insight-grid">
                <article>
                  <span>01 / FREQUENCY</span>
                  <h3><mark>{month.behaviour.micro.count} purchases under ₦5,000</mark></h3>
                  <p>Quietly took {month.behaviour.micro.pct}% of everything you spent.</p>
                </article>
                <article>
                  <span>02 / AFTER DARK</span>
                  <h3>{month.behaviour.lateNight.count} late-night payments</h3>
                  <p>{month.behaviour.lateNight.text} left between 9pm and 5am.</p>
                </article>
                <article>
                  <span>03 / FALSE INCOME</span>
                  <h3>
                    {month.behaviour.selfTransfer.count === 1
                      ? "One loop, removed"
                      : `${month.behaviour.selfTransfer.count} loops, removed`}
                  </h3>
                  <p>{month.behaviour.selfTransfer.text} of self-transfer was cancelled.</p>
                </article>
                <article>
                  <span>04 / FRICTION</span>
                  <h3>{month.behaviour.charges.count} bank charges</h3>
                  <p>{month.behaviour.charges.text} left without buying anything.</p>
                </article>
              </div>
            </section>

            <section className="people report-section">
              <div className="section-title">
                <p className="eyebrow">Where your money lives</p>
                <span>Top counterparties</span>
              </div>
              <div className="ledger-list">
                {month.people.slice(0, 4).map((person) => (
                  <button
                    key={person.rank}
                    onClick={() =>
                      setSelected({
                        label: person.label,
                        text: exact ? person.text : `${person.share}%`,
                        count: person.count,
                        share: person.share,
                        color: "#3D6B80",
                        note: `${person.count} ${person.count === 1 ? "payment" : "payments"}`,
                        kobo: person.kobo,
                      })
                    }
                  >
                    <span className="rank">{String(person.rank).padStart(2, "0")}</span>
                    <span className="person-name">
                      <b>{person.label}</b>
                      <small>{person.count} {person.count === 1 ? "payment" : "payments"} · {person.share}% of spend</small>
                    </span>
                    <strong>{person.text}</strong>
                  </button>
                ))}
                <button
                  onClick={() =>
                    setSelected({
                      label: month.peopleTail.label,
                      text: exact ? month.peopleTail.text : `${month.peopleTail.share}%`,
                      count: month.peopleTail.count,
                      share: month.peopleTail.share,
                      color: "#55606E",
                      note: `${month.peopleTail.count} smaller recipients`,
                      kobo: month.peopleTail.kobo,
                    })
                  }
                >
                  <span className="rank">+</span>
                  <span className="person-name">
                    <b>{month.peopleTail.label}</b>
                    <small>{month.peopleTail.share}% of spend</small>
                  </span>
                  <strong>{month.peopleTail.text}</strong>
                </button>
              </div>
            </section>
          </>
        ) : (
          <FinanceTrackerLedger
            analysis={session.analysis}
            exact={exact}
            budgets={session.budgets}
            manualTxns={session.manualTxns}
            onAddManual={session.addManual}
            onDeleteManual={session.deleteManual}
            onSetBudget={session.setBudget}
          />
        )}

        <section className="checks report-section">
          <div className="section-title">
            <p className="eyebrow">Trust checks</p>
            <span>Every line reconciles</span>
          </div>
          {month.checks.map((check) => (
            <div className="check-row" key={check.label}>
              <span>✓</span>
              <div><b>{check.label}</b><p>{check.detail}</p></div>
            </div>
          ))}
        </section>

        <footer className="report-footer">
          <ReceiptLogo />
          <p>Your statements never leave this device.</p>
          <span>OWOMIDA / {new Date().getFullYear()}</span>
        </footer>
      </section>

      {selected && (
        <div className="sheet-backdrop" onClick={() => setSelected(null)}>
          <section className="sheet detail-sheet" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-handle" />
            <button className="sheet-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
            <p className="eyebrow">Slice evidence</p>
            <h2>{selected.label}</h2>
            <p className="sheet-summary">{selected.text} · {selected.share}% of spend · {selected.note}</p>
            <div className="sheet-metric">
              <span>Share of everything that left</span>
              <div><i style={{ width: `${selected.share}%` }} /></div>
              <strong>{selected.share}%</strong>
            </div>
            <p className="sheet-note">This slice is assembled from the matching statement rows. No category estimate is added.</p>
          </section>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [view, setView] = useState<View>("landing");
  const session = useOwomida();

  const openReport = () => {
    setView("report");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // A successful parse (including one that waited for a PDF password) moves the
  // reader straight to the report. The demo month only moves on an explicit click.
  useEffect(() => {
    if (session.ingestCount > 0) openReport();
  }, [session.ingestCount]);

  return (
    <MonthContext.Provider value={session.month}>
      <ParsedContext.Provider value={session.isParsed}>
      <Header
        view={view}
        setView={setView}
        onExport={() => downloadShareCard(session.analysis, false)}
        onAi={() => session.setAiOpen(true)}
      />
      {view === "landing" ? (
        <Landing
          onEnter={openReport}
          onFiles={session.ingestFiles}
          ingest={session.ingest}
          error={session.error}
          onDismissError={session.dismissError}
        />
      ) : (
        <Report
          session={session}
          onBack={() => {
            setView("landing");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
      <AiPanel
        open={session.aiOpen}
        onClose={() => {
          if (session.aiRunning) session.cancelAi();
          session.setAiOpen(false);
        }}
        config={session.aiConfig}
        onConfig={session.setAiConfig}
        ready={session.aiReady}
        running={session.aiRunning}
        progress={session.aiProgress}
        result={session.aiResult}
        error={session.aiError}
        entityCount={session.entityCount}
        onRun={session.runAi}
        onCancel={session.cancelAi}
        onApply={session.applyAi}
        onDiscard={session.discardAi}
      />
      <PasswordPrompt
        request={session.password}
        onSubmit={session.submitPassword}
        onSkip={session.skipLockedFile}
        onCancel={session.cancelIngest}
      />
      </ParsedContext.Provider>
    </MonthContext.Provider>
  );
}
