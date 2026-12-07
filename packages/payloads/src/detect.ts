import { detectPaymentPayload, type PaymentDetection } from "./safety/payment";
import { type EmailInput, email } from "./types/email";
import { type EventInput, event } from "./types/event";
import { type GeoInput, geo } from "./types/geo";
import { type PhoneInput, phone } from "./types/phone";
import { type SmsInput, sms } from "./types/sms";
import type { TextInput } from "./types/text";
import { type UrlInput, url } from "./types/url";
import { type VCardInput, vcard } from "./types/vcard";
import { type WhatsappInput, whatsapp } from "./types/whatsapp";
import { type WifiInput, wifi } from "./types/wifi";

export type DetectedContent =
  | { readonly type: "payment"; readonly detection: PaymentDetection }
  | { readonly type: "wifi"; readonly input: WifiInput }
  | { readonly type: "vcard"; readonly input: VCardInput }
  | { readonly type: "event"; readonly input: EventInput }
  | { readonly type: "email"; readonly input: EmailInput }
  | { readonly type: "sms"; readonly input: SmsInput }
  | { readonly type: "phone"; readonly input: PhoneInput }
  | { readonly type: "geo"; readonly input: GeoInput }
  | { readonly type: "whatsapp"; readonly input: WhatsappInput }
  | { readonly type: "url"; readonly input: UrlInput }
  | { readonly type: "text"; readonly input: TextInput };

// WhatsApp links are URLs too, so they are tried before the generic URL codec.
const ORDER = [wifi, vcard, event, email, sms, phone, geo, whatsapp, url] as const;

export function detectContentType(payload: string): DetectedContent {
  const detection = detectPaymentPayload(payload);
  if (detection.isPayment) return { type: "payment", detection };
  for (const codec of ORDER) {
    const input = codec.parse(payload);
    if (input) return { type: codec.type, input } as DetectedContent;
  }
  return { type: "text", input: { text: payload } };
}
