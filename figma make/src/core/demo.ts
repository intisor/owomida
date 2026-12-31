import { analyze } from "./analyze"
import { entityFromNarration, toTs } from "./parsers/shared"
import type { Analysis, Statement, Txn } from "./types"

type Row = [date: string, time: string, desc: string, debit: number, credit: number, ref?: string]

/**
 * A real month of statements (OPay + GTBank, Nov 2026) baked in so the demo
 * shows the same numbers the parsers produce: ₦237,394.09 in, ₦215,972.25 out.
 */
const OPAY_ROWS: Row[] = [
  ["2026-11-03", "20:22:32", "Transfer from GODKNOWS BARIYIRMA PAALA | OPay | 904****567", 0, 300],
  ["2026-11-06", "17:47:37", "Transfer from SKYBRICK HOMES AND REALTORS LIMITED | MONIE POINT | Wesco Refund", 0, 200000],
  ["2026-11-08", "15:05:00", "Transfer from UMAR AYOMIDE SALAUDEEN | OPay | 708****842", 0, 250],
  ["2026-11-15", "09:38:09", "Transfer from ABDULSAMAD ABDULLATEEF | OPay | 912****534 | Miscellaneous", 0, 400],
  ["2026-11-17", "16:27:34", "Transfer from EMMANUEL ADEKUNLE AYANLOLA | PalmPay | 916****645", 0, 10000],
  ["2026-12-08", "12:15:13", "Transfer from ISRAEL ADEBAYO FASASI | OPay | 913****501", 0, 100],
  ["2026-11-03", "20:10:03", "Airtime | 9119320371 | Airtel", 186, 0],
  ["2026-11-04", "17:26:02", "Airtime | 9119320371 | Airtel", 493, 0],
  ["2026-11-06", "17:57:45", "USSD Charge", 10, 0],
  ["2026-11-06", "18:05:22", "Transfer to ABDULAWWAL INTISOR MAWUPEGO | Guaranty Trust Bank | 0895729427", 35000, 0, "100004261106170536176645747810"],
  ["2026-11-06", "18:05:37", "Stamp Duty", 50, 0],
  ["2026-11-07", "19:56:44", "Transfer to MOJISOLA YETUNDE OSUNKOYA | PalmPay | 9033325860 | sorry it's late", 4000, 0],
  ["2026-11-08", "17:19:09", "Airtime | 9119320371 | Airtel", 980, 0],
  ["2026-11-08", "17:28:05", "Airtime | 7036379115 | MTN", 1990, 0],
  ["2026-11-09", "13:06:30", "Transfer to Remita Checkout | CashConnect Microfinance Bank | remita", 73461.25, 0],
  ["2026-11-09", "13:06:39", "Stamp Duty", 50, 0],
  ["2026-11-09", "17:36:21", "Airtime | 7036379115 | MTN", 60, 0],
  ["2026-11-11", "14:33:08", "Transfer to ADEWUYI ABDULWAJEED ADELAJA | Guaranty Trust Bank | house commitment fee", 40000, 0],
  ["2026-11-11", "14:34:07", "Stamp Duty", 50, 0],
  ["2026-11-11", "17:44:50", "Transfer to MOSES OLASUNKANMI EJIDE | OPay | packing", 4000, 0],
  ["2026-11-12", "18:00:39", "Transfer to POS Transfer - JOHN AFOLAYAN | MONIE POINT | gas", 1800, 0],
  ["2026-11-12", "18:04:26", "Transfer to HAMZAT YIDIAT OMOTUNDE | FCMB", 5000, 0],
  ["2026-11-12", "18:08:31", "Transfer to POS Transfer-ADIJAT OHUNENE OLAOYE | MONIE POINT", 2150, 0],
  ["2026-11-13", "14:59:55", "Transfer to ELIZABETH AINA KAYODE | OPay | beans", 850, 0],
  ["2026-11-13", "15:06:25", "Transfer to ELIZABETH AINA KAYODE | OPay", 200, 0],
  ["2026-11-13", "21:07:50", "Transfer to KIKELOMO OMOBONI OWOYEMI | OPay | akara", 1000, 0],
  ["2026-11-14", "14:13:45", "Transfer to ABDULROSHEED FOLAHAN ODUOLA | OPay", 2500, 0],
  ["2026-11-16", "15:22:51", "Transfer to OLUWATOYIN ANTHONIA FAPARUSI | OPay", 1250, 0],
  ["2026-11-16", "20:15:05", "Transfer to KIKELOMO OMOBONI OWOYEMI | OPay | akara", 1000, 0],
  ["2026-11-16", "20:21:55", "Transfer to POS Transfer - RONKE BOBOLA | MONIE POINT | pepsi", 500, 0],
  ["2026-11-17", "08:21:07", "Airtime | 9119320371 | Airtel", 1000, 0],
  ["2026-11-17", "11:46:13", "Transfer to ISAAC OLUWASEGUNFUNMI JESUKOLADE | PalmPay", 350, 0],
  ["2026-11-17", "16:09:45", "Transfer to OLUWASEUN OLALEKAN KOLAWOLE | MONIE POINT | electronics", 3000, 0],
  ["2026-11-17", "16:46:24", "Transfer to POS Transfer - RONKE BOBOLA | MONIE POINT | pepsi", 500, 0],
  ["2026-11-18", "11:10:29", "Transfer to PEACE RESTAURANTS. - | MONIE POINT | food", 1100, 0],
  ["2026-11-18", "18:18:52", "Transfer to POS Transfer - RONKE BOBOLA | MONIE POINT | onions", 500, 0],
  ["2026-11-18", "18:21:16", "Transfer to POS Transfer-MUHAMMAD DANMALIKI | MONIE POINT | pepper", 1000, 0],
  ["2026-11-19", "20:44:11", "Transfer to KIKELOMO OMOBONI OWOYEMI | OPay", 1000, 0],
  ["2026-11-20", "02:14:23", "Airtime | 9119320371 | Airtel", 990, 0],
  ["2026-11-20", "02:26:17", "Transfer to PRAISE KEHINDE AFOLABI | OPay | JCI", 1500, 0],
  ["2026-11-21", "13:21:46", "Transfer to PEACE RESTAURANTS. - | MONIE POINT | semo", 1000, 0],
  ["2026-11-22", "07:29:47", "Airtime | 9119320371 | Airtel", 1000, 0],
  ["2026-11-22", "14:54:48", "Transfer to POS Transfer - RONKE BOBOLA | MONIE POINT | biscuits", 1000, 0],
  ["2026-11-22", "20:00:27", "Transfer to KIKELOMO OMOBONI OWOYEMI | OPay | bread and akara", 1000, 0],
  ["2026-11-22", "20:07:59", "Transfer to POS Transfer - RONKE BOBOLA | MONIE POINT | pureater and bnurri milk", 1300, 0],
  ["2026-11-23", "10:14:43", "Transfer to ALABA AINA KAYODE | OPay | pepsi eggroll", 1000, 0],
  ["2026-11-23", "15:59:43", "Transfer to BOLUS BEANS - BOLUS BEANS | MONIE POINT | beans", 900, 0],
  ["2026-11-23", "20:26:37", "Transfer to POS Transfer - RONKE BOBOLA | MONIE POINT", 500, 0],
  ["2026-11-23", "21:33:29", "Transfer to CHRISTIANAH OLUWASEUN ADEYEMI | OPay | eggs", 1020, 0],
  ["2026-11-23", "21:37:27", "Transfer to MOYINOLUWA-HOME OF APPETITE | MONIE POINT | macaroni", 1020, 0],
  ["2026-11-23", "21:39:32", "VAT on Transfer Fee", 0.7, 0],
  ["2026-11-23", "21:39:32", "Transfer to MOYINOLUWA-HOME OF APPETITE | MONIE POINT", 100, 0],
  ["2026-11-24", "19:58:56", "Transfer to HURMOT ADEYINKA DAWOOD | OPay | two of you", 2000, 0],
  ["2026-11-25", "09:47:00", "Spotify AB | Spotify", 800, 0],
  ["2026-11-25", "18:59:36", "Transfer to POS Transfer-MUHAMMAD DANMALIKI | MONIE POINT | pepper", 1000, 0],
  ["2026-11-26", "15:34:36", "Transfer to BE FRESH FOOD COMMERCIAL KITCHEN | MONIE POINT | beef pie", 500, 0],
  ["2026-11-27", "09:26:08", "Airtime | 9119320371 | Airtel", 991.3, 0],
  ["2026-11-27", "10:41:55", "Transfer to ISRAEL ADEBAYO FASASI | OPay", 1000, 0],
  ["2026-11-27", "15:25:00", "Transfer to ABDULMUJEEB ADEWALE MUDATHIR | OPay", 1000, 0],
  ["2026-11-28", "14:10:52", "Transfer to BOSEDE OLAYINKA ADEPETU | OPay | round neck", 3500, 0],
  ["2026-11-29", "14:27:56", "Airtime | 9119320371 | Airtel", 1000, 0],
  ["2026-11-30", "19:30:39", "Transfer to OLAMIDE DAVID SANNI | OPay | 4x4 box", 1200, 0],
  ["2026-12-01", "15:31:17", "Transfer to AYUBA ADEWALE OSENI | OPay", 500, 0],
  ["2026-12-01", "15:32:21", "Transfer to SIMIAT BOLAJI ADEMOLA | OPay | coconut", 500, 0],
  ["2026-12-02", "15:38:54", "Transfer to DAVID EHIREMEN OKOUGBO | MONIE POINT | manual and class dues", 4000, 0],
  ["2026-12-04", "09:17:29", "Airtime | 7036379115 | MTN", 100, 0],
  ["2026-12-07", "20:41:17", "Transfer to MUIZ ONIMISI DAMISA | OPay", 1600, 0],
]

const GTB_ROWS: Row[] = [
  ["2026-11-06", "18:05:36", "TRANSFER BETWEEN CUSTOMERS 100004261106170536176645747810-TRANSFER FROM INTISOR MAWUPEGO ABDULAWWAL-OPAY-IN TISOR MAWU PEGO ABDULAWWAL", 0, 35000, "100004261106170536176645747810"],
  ["2026-11-14", "18:02:11", "Cash withdrawal by Self via POS POS WD OJO AKEJU LAGOS LANG 886121", 3100, 0],
  ["2026-11-15", "09:38:20", "TRANSFER BETWEEN CUSTOMERS MULIKAT OLUWATOYIN MUSA-OPAY-MULIKA T OLUWATOY IN MUSA", 0, 10000],
  ["2026-11-15", "09:14:02", "Cash withdrawal by Self via POS POS WD GBADAMOSI TITILAYO RAMALAGOS LANG 228996", 3100, 0],
  ["2026-11-18", "12:05:41", "POSWEB PURCHASE TRANSACTION POS PUR OPAY OLUWAREMILEKUN PREAkure Capit ONNG 005173", 900, 0],
  ["2026-11-18", "17:43:09", "POSWEB PURCHASE TRANSACTION POS PUR T KELECHI GLORY NWA PIOwIp 2214VTCW LANG 389708", 1000, 0],
  ["2026-11-19", "10:22:36", "Cash withdrawal by Self via POS POS PUR BOBOLA RONKE ELIZABETH LAGOS LANG 683646", 220, 0],
  ["2026-11-20", "14:41:55", "POSWEB PURCHASE TRANSACTION POS PUR OPAY OMOLADE OLUWABUSOLAkure Capit ONNG 010225", 3100, 0],
  ["2026-11-24", "20:25:29", "Instant Payment Outward OUTWARD TRANSFER TO OPAY - AKPAN VICTOR HARRISON", 250, 0],
  ["2026-11-24", "20:28:40", "Instant Payment Outward AKARA TO OPAY - KIKELOMO OMOBONI OWOYEMI", 1000, 0],
  ["2026-11-24", "20:35:26", "Instant Payment Outward OUTWARD TRANSFER TO MONIEMFB - POS TRANSFER - RON KE BOBOLA", 700, 0],
  ["2026-11-26", "10:56:11", "Instant Payment Outward OUTWARD TRANSFER TO OPAY - OPEYEMI EMMANUEL FADOD UN", 1000, 0],
  ["2026-11-26", "18:31:55", "Instant Payment Outward TROUSER TO OPAY - SUNADY OJIOFO FELIX", 8000, 0],
  ["2026-11-27", "19:06:15", "Cash withdrawal by Self via POS POS PUR OLUKEM FOODS CHEMIST NLAGOS LANG 573960", 2100, 0],
  ["2026-11-28", "18:43:10", "POSWEB PURCHASE TRANSACTION POS PUR OPAY OMOLADE OLUWABUSOLAkure Capit ONNG 011027", 2500, 0],
  ["2026-11-29", "21:05:33", "Cash withdrawal by Self via POS POS PUR BOBOLA RONKE ELIZABETH LAGOS LANG 915940", 1950, 0],
  ["2026-11-30", "18:33:01", "Instant Payment Outward OUTWARD TRANSFER TO MONIEMFB - POS TRANSFER-ADIJA T OHUNENE OLAOYE", 2000, 0],
  ["2026-11-30", "18:37:35", "Instant Payment Outward OUTWARD TRANSFER TO MONIEMFB - POS TRANSFER-ADIJA T OHUNENE OLAOYE", 2380, 0],
  ["2026-11-30", "21:43:24", "Cash withdrawal by Self via POS POS PUR BOBOLA RONKE ELIZABETH LAGOS LANG 092434", 620, 0],
]

function makeTxn(bank: string, row: Row, index: number): Txn {
  const [date, time, description, debit, credit, ref] = row
  return {
    id: `demo-${bank}-${index}`,
    bank,
    date,
    time,
    ts: toTs(date, time),
    description,
    debit: Math.round(debit * 100),
    credit: Math.round(credit * 100),
    balance: null,
    ref: ref ?? "",
    channel:
      bank === "OPay" ? (/pos/i.test(description) ? "POS" : "Mobile") : /POS/i.test(description) ? "POS" : "NIP",
    internal: false,
    selfTransfer: false,
    category: "",
    person: entityFromNarration(description),
    hour: Number(time.slice(0, 2)),
  }
}

export function buildDemo(
  overrides?: Record<string, string>,
  extraStatements: Statement[] = [],
): Analysis {
  const opayTxns = OPAY_ROWS.map((r, i) => makeTxn("OPay", r, i))
  const gtbTxns = GTB_ROWS.map((r, i) => makeTxn("GTBank", r, i))

  const opay: Statement = {
    id: "demo-opay",
    bank: "OPay",
    fileName: "OPay statement · Nov–Dec 2026.pdf",
    accountName: "INTISOR MAWUPEGO ABDULAWWAL",
    accountNumber: "7036379115",
    periodStart: "2026-11-01",
    periodEnd: "2026-12-09",
    opening: 0,
    closing: 499646,
    transactions: opayTxns,
    declared: {
      debit: opayTxns.reduce((s, t) => s + t.debit, 0),
      credit: opayTxns.reduce((s, t) => s + t.credit, 0),
      debitCount: opayTxns.filter((t) => t.debit > 0).length,
      creditCount: opayTxns.filter((t) => t.credit > 0).length,
    },
    warnings: [],
  }

  const gtb: Statement = {
    id: "demo-gtb",
    bank: "GTBank",
    fileName: "GTBank statement · November 2026.pdf",
    accountName: "ABDULAWWAL INTISOR MAWUPEGO",
    accountNumber: "0895729427",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-30",
    opening: 4434,
    closing: 1112434,
    transactions: gtbTxns,
    warnings: [],
  }

  return analyze([opay, gtb, ...extraStatements], {
    overrides,
    openingOverride: 1634409,
    residual: [
      { label: "GTBank — closing balance", amount: 1112434 },
      { label: "OPay OWealth — closing balance", amount: 499646 },
      { label: "OPay Spend & Save — net of withdrawals", amount: 530104 },
    ],
  })
}
