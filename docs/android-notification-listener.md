# Owomida Android Alert Listener — Architecture Spec

Goal: Passively capture real-time Nigerian bank push & SMS alerts on Android **without `READ_SMS`**, **without BVN/bank APIs**, and **without any alert or OTP ever leaving the device** — then reconcile them into the exact same integer-kobo timeline as Owomida's PDF parser.

## Architecture Diagram

```mermaid
flowchart TD
    A["Incoming Android Notification\n(OPay, PalmPay, Moniepoint, Kuda,\nGTWorld, Zenith, Access, UBA, SMS)"] --> B["NotificationListenerService\n(reuses Tazun listener pattern)"]
    B --> C{"Package Allowlist Gate\nKnown bank/fintech or SMS app?"}
    C -->|No| DROP1["Ignore immediately\n(zero read, zero log)"]
    C -->|Yes| D{"OTP / Security Pre-Drop Gate\nContains OTP, PIN, code, BVN,\nverification, password?"}
    D -->|Yes| DROP2["Drop in memory\n(never parsed, never stored)"]
    D -->|No| E["On-Device Alert Parser\nExtract direction (DR/CR),\namountKobo, bank, NIP ref,\ncounterparty, timestamp"]
    E --> F{"Parsed valid debit/credit?"}
    F -->|No| G["Optional zero-PII scrubber\n(same scrub.ts rules -> user opt-in)"]
    F -->|Yes| H[("Local SQLite (WAL)\nNormalized txn rows\n(same schema as Owomida Web)")]
    I["PDF Statement Backfill\n(Owomida Web / Mobile)"] --> H
    H --> J["Reconciler Engine\n1. Dedupe PDF vs live alert\n2. Cancel self-transfers (NIP ref)\n3. Sum bank charges & micro-spend"]
    J --> K["Local Owomida Timeline\n+ Export JSON/QR (no server)"]
```

## Privacy & OS Hard Constraints

1. **Zero `READ_SMS`:** Uses `NotificationListenerService` instead, which captures both fintech push alerts (OPay, PalmPay, Moniepoint, Kuda) and incoming SMS alerts while staying compatible with Google Play policy.
2. **Hard OTP/2FA drop in memory:** Any notification matching `/\b(otp|one[- ]?time|pin|cvv|verification|passcode|login code|do not share)\b/i` is discarded before extraction or storage.
3. **Allowlist only:** Non-banking apps (WhatsApp, Gmail, Instagram, etc.) are ignored immediately by `StatusBarNotification.packageName`.
4. **Integer-kobo storage (SQLite WAL):** Stores normalized `amountKobo`, `direction`, `bank`, `nipRef`, `entity`, `occurredAt` locally.
5. **Deduplication with PDF backfill:** When a user drops a monthly PDF statement later, matching `(amountKobo, direction, date)` or `nipRef` merges live alerts with PDF rows instead of double-counting.
6. **Budget OEM survival (Tecno / Infinix / Xiaomi / Itel):** Guide users to disable battery optimization for the listener and expose a simple *"Last alert received"* heartbeat so silent OS kills are obvious.
7. **Platform reality:** Android-only for live capture. Web and iOS stay on the zero-permission PDF drop (plus optional iOS Shortcuts text forwarding later).
