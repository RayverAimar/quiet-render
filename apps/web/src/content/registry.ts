import { CONTENT_TYPES, type ContentSpec, type ContentType } from "./spec";
import email from "./types/email";
import event from "./types/event";
import geo from "./types/geo";
import phone from "./types/phone";
import sms from "./types/sms";
import text from "./types/text";
import url from "./types/url";
import vcard from "./types/vcard";
import whatsapp from "./types/whatsapp";
import wifi from "./types/wifi";

export const CONTENT: Readonly<Record<ContentType, ContentSpec>> = {
  url,
  text,
  wifi,
  whatsapp,
  vcard,
  email,
  sms,
  phone,
  geo,
  event,
};

export const CONTENT_SPECS: readonly ContentSpec[] = CONTENT_TYPES.map((type) => CONTENT[type]);
