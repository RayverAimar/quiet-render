export type PaymentConfidence = "none" | "low" | "medium" | "high";

export type PaymentReason =
  | "emv_mpm_valid_crc"
  | "emv_mpm_invalid_crc"
  | "emv_mpm_missing_crc"
  | "emv_mpm_malformed"
  | "emv_mpm_embedded"
  | "emv_cpm"
  | "payment_link"
  | "payment_link_embedded"
  | "not_payment";

export interface PaymentDetection {
  readonly isPayment: boolean;
  readonly confidence: PaymentConfidence;
  readonly reason: PaymentReason;
}

export interface EmvField {
  readonly id: string;
  readonly value: string;
}

const encoder = new TextEncoder();

export function crc16CcittFalse(data: string): number {
  let crc = 0xffff;
  for (const byte of encoder.encode(data)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

export function parseEmvTlv(payload: string): EmvField[] | null {
  const fields: EmvField[] = [];
  let index = 0;
  while (index < payload.length) {
    const header = payload.slice(index, index + 4);
    if (!/^\d{4}$/.test(header)) return null;
    const length = Number(header.slice(2));
    const value = payload.slice(index + 4, index + 4 + length);
    if (value.length !== length) return null;
    fields.push({ id: header.slice(0, 2), value });
    index += 4 + length;
  }
  return fields;
}

// Tags that only make sense in a merchant QR: merchant account templates (02-51), category,
// currency, country, merchant name and CRC.
function hasMerchantTag(fields: readonly EmvField[]): boolean {
  return fields.some((field) => {
    const id = Number(field.id);
    return (id >= 2 && id <= 51) || [52, 53, 58, 59, 63].includes(id);
  });
}

// Payment-request URIs (BIP 21, EIP 681, NPCI UPI, Solana Pay, wallet apps) and hosted payment
// pages: scanning one proposes sending money, the same harm as a merchant QR.
const PAYMENT_LINKS = [
  /(?:bitcoin|bitcoincash|litecoin|dogecoin|monero|zcash|ethereum|solana|lightning):(?:\/\/)?[\w.?=&%@-]/,
  /(?:upi|phonepe|paytmmp|gpay|tez):\/\/(?:upi\/)?pay\b/,
  /(?:yape|plin|venmo|cashapp|zelle|mercadopago):\/\/\S/,
  /(?:https?:\/\/)?(?:www\.)?(?:paypal\.me\/|paypal\.com\/paypalme\/|venmo\.com\/u\/|cash\.app\/\$|mpago\.la\/|mpago\.li\/)\S/,
].map((pattern) => pattern.source);
const STARTS_WITH_PAYMENT_LINK = new RegExp(`^(?:${PAYMENT_LINKS.join("|")})`, "i");
// Phones turn a link inside a message or a note into a tappable one.
const CARRIES_PAYMENT_LINK = new RegExp(
  `(?:^|[\\s(<"'\u00ab:=])(?:${PAYMENT_LINKS.join("|")})`,
  "i",
);

function result(confidence: PaymentConfidence, reason: PaymentReason): PaymentDetection {
  return { isPayment: confidence !== "none", confidence, reason };
}

export function detectPaymentPayload(payload: string): PaymentDetection {
  const trimmed = payload.trim();

  // EMV consumer-presented mode is base64 BER-TLV starting with tag 85 05 "CPV01".
  if (/^hQVDUFYwM[Q-Za-f]/.test(trimmed)) return result("high", "emv_cpm");

  if (trimmed.startsWith("000201")) {
    const fields = parseEmvTlv(trimmed);
    if (!fields) return result("low", "emv_mpm_malformed");
    if (!hasMerchantTag(fields)) return result("none", "not_payment");
    const last = fields[fields.length - 1];
    if (last?.id !== "63" || !/^[0-9A-Fa-f]{4}$/.test(last.value)) {
      return result("medium", "emv_mpm_missing_crc");
    }
    const expected = crc16CcittFalse(trimmed.slice(0, -4));
    return Number.parseInt(last.value, 16) === expected
      ? result("high", "emv_mpm_valid_crc")
      : result("medium", "emv_mpm_invalid_crc");
  }

  // Tag 00 "01" followed by tag 01 "11" (static) or "12" (dynamic) inside a longer string,
  // e.g. a payment QR pasted into a URL or text.
  if (/00020101021[12]/.test(trimmed)) return result("low", "emv_mpm_embedded");

  if (STARTS_WITH_PAYMENT_LINK.test(trimmed)) return result("high", "payment_link");
  if (CARRIES_PAYMENT_LINK.test(trimmed)) return result("medium", "payment_link_embedded");

  return result("none", "not_payment");
}
