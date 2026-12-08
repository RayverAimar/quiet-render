# @quiet-render/payloads

Builds, parses and validates QR content, and analyzes it for safety. DOM-free, no runtime
dependencies; runs in browsers, workers and Node.

## API

Every content type is a codec with the same shape:

```ts
codec.validate(input): Issue[]                       // blocking problems, [] when valid
codec.build(input): { payload: string; warnings: Warning[] }   // throws PayloadInputError
codec.parse(payload): input | null
```

Codecs: `url`, `text`, `wifi`, `whatsapp`, `phone`, `sms`, `email`, `vcard`, `geo`, `event`.

Other exports:

- `detectContentType(payload)`: the first codec that parses the payload, as `{ type, input }`, or
  `{ type: "payment", detection }`, or `{ type: "text" }`. Use it for import and for "what will this
  QR do?".
- `detectPaymentPayload(payload)`: `{ isPayment, confidence, reason }`.
- `analyzeUrl(raw)`: `{ normalized, findings }`.
- `checkText(field, value, multiline)`: control, bidi and invisible character checks for any text
  field (frame captions, file names). `splitInvisible(text)` splits every character it flags out of
  the text as `{ at, codePoint }`, so a reader can draw a marker in its place (tab and line breaks
  stay text); `removeInvisible(value, multiline)` drops them.
- `actionFindings(field, text)`: what a phone does with the whole text instead of showing it
  (dials a service code, joins an open network, opens a script or `scheme://` address).
  `QUIET_URL_CODES` are the URL findings that only describe how a link was written.
- `wifiPasswordSpan(payload)`: where the password sits in a `WIFI:` payload, to mask it.
- `normalizePhoneNumber(raw, defaultCountry?)`, `COUNTRY_PLANS` (with an `example` number per
  country), `smsSegments`, `crc16CcittFalse`, `parseEmvTlv`, `registrableDomain`.
- `ISSUE_CODES`, `WARNING_CODES`, `WARNING_SEVERITY` for the translation catalog. `CAUTION_ORDER`
  and `cautionRank(code)` rank the `warn` codes, the one most worth a look first.
  `HIDDEN_CHARACTER_KINDS` (`hiddenKindOf(code)`) and `HIDDEN_CHARACTER_CODES` name the codes that
  report hidden characters.

An `Issue` is `{ field, code, params? }`; a `Warning` adds `severity` (`info`, `warn`, `danger`).
Fields are input paths (`ssid`, `phones.0.number`, `start.time`); `payload` means the whole result.
Codes never carry prose; `params` hold values for the translated message.

Every `build` refuses a payload that `detectPaymentPayload` flags (`payment_payload_refused`).

## Formats

| Type     | Payload                                               | Notes                                                                                                                                                                                                                                                                                                                                 |
| -------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| url      | the URL                                               | Trimmed; `https://` added to a bare domain. Spaces or non-ASCII are percent-encoded and IDN hosts written as `xn--` (WHATWG serialization). `javascript:`, `data:`, `file:`, `vbscript:`, `intent:` are refused; other non-web schemes warn. `campaign` adds `utm_*` parameters (one the link has is kept) before the link is judged. |
| text     | the text                                              | Unchanged. Warns when a scanner would act on it (starts with `https://`, `WIFI:`, `tel:`…).                                                                                                                                                                                                                                           |
| wifi     | `WIFI:T:WPA;S:<ssid>;P:<password>;H:true;;`           | ZXing format. `\ ; , : "` escaped with `\`.                                                                                                                                                                                                                                                                                           |
| whatsapp | `https://wa.me/<digits>?text=<utf-8 percent-encoded>` | Needs a full international number.                                                                                                                                                                                                                                                                                                    |
| phone    | `tel:+51987654321`                                    | E.164 when the country is known, otherwise local digits with a warning. Only digits, `+` and separators; `*` and `#` (USSD codes) are refused.                                                                                                                                                                                        |
| sms      | `SMSTO:<number>:<message>`                            | See below.                                                                                                                                                                                                                                                                                                                            |
| email    | `mailto:<to>?cc=…&bcc=…&subject=…&body=…`             | RFC 6068: UTF-8 percent-encoding, space as `%20`, body line breaks as `%0D%0A`.                                                                                                                                                                                                                                                       |
| vcard    | vCard 3.0                                             | `N`, `FN`, `ORG`, `TITLE`, `TEL;TYPE=`, `EMAIL;TYPE=INTERNET`, `URL`, `ADR`, `NOTE`.                                                                                                                                                                                                                                                  |
| geo      | `geo:<lat>,<lon>[,<alt>][;u=<m>]`                     | RFC 5870, WGS 84, up to 7 decimals (about 1 cm), no exponents.                                                                                                                                                                                                                                                                        |
| event    | `BEGIN:VCALENDAR` … `VEVENT`                          | RFC 5545.                                                                                                                                                                                                                                                                                                                             |

Parsers also read the common alternatives: `T:SAE`/`WPA2` Wi-Fi, `api.whatsapp.com/send` and
`whatsapp://send`, `sms:`/`mms:` URIs with `?body=` or `&body=`, `MATMSG:` email, vCard 2.1 bare
types and `itemN.` groups, LF line endings, bare `VEVENT` without a calendar.

### Wi-Fi

- WPA, WPA2 and WPA3 are all written as `T:WPA`. The WPA3 spec defines `WPA` as any WPA-Personal
  network, and it is the only value every scanner understands (`SAE` is Android-only). So `parse`
  returns `WPA` for all three.
- WPA passwords are 8–63 ASCII characters, or exactly 64 hex digits (a raw PSK). WEP keys are 5, 13,
  16 or 29 characters, or 10, 26, 32 or 58 hex digits. Non-ASCII passwords warn: many devices
  reject them.
- Hex-looking values: the legacy ZXing app treats an SSID made only of hex digits as hex bytes. The
  ZXing spec fixes this by quoting (`S:"CAFE";`), but iOS and Android take the quotes literally. We
  do not quote by default and warn instead (`wifi.ssid_hex_like`); `quoteHexSsid: true` restores the
  ZXing behavior. Hex passwords of a raw-key length are always used as raw keys, which is also what
  every OS does.
- SSID is at most 32 bytes of UTF-8.

### SMS

`SMSTO:` is the ZXing format that iOS and Android both open with the body prefilled. The RFC 5724
`sms:` URI needs `?body=` on Android but `&body=` on older iOS, so one payload cannot serve both.
The message is not escaped: the first `:` after the number separates it. `sms.multipart` warns when
the message needs more than one SMS (160 GSM-7 characters, or 70 UCS-2 when it has characters like
`á` or emoji).

### vCard

- Text values escape `\` `,` `;` and line breaks (`\n`); `URL` is a URI and is not escaped.
- Lines end in CRLF and fold at 75 octets with CRLF + space, never inside a UTF-8 sequence.
- `FN` comes from the name parts, or from the organization when there is no name; one of them is
  required. No `CHARSET` parameter: it is not part of 3.0 and current scanners assume UTF-8.

### Event

- Times are **floating** by default (`DTSTART:20261231T200000`): the scanning phone reads them in
  its own time zone, which is right for local events and is what every scanner handles. With
  `utcOffsetMinutes` (Peru is `-300`), the local time is converted and written in UTC
  (`20270101T010000Z`), which is right when people scan from other time zones. `TZID` is not
  written: it needs a `VTIMEZONE` block that adds bytes and that scanners ignore.
- All-day events use `VALUE=DATE`. The input `end` is the last day (inclusive); `DTEND` is the day
  after, as RFC 5545 requires. Without `end`, the event lasts one day.
- `UID` and `DTSTAMP` (required by RFC 5545, ignored by scanners) are written only when `uid` and
  `stamp` are given.

### Phone numbers

`normalizePhoneNumber` accepts `+…`, `00…`, or a national number when the app passes a default
country (`COUNTRY_PLANS`: PE, AR, BO, BR, CL, CO, EC, MX, PY, UY, VE, US, CA, ES, GB). It strips the
trunk prefix (`01 234 5678` in Peru is `+5112345678`) and accepts a number typed with the calling
code but no `+`. There is no default country unless the app passes one.

## Safety

### Payment QR codes

Payment QR codes are never generated. In Peru, BCRP Circular 0028-2026 reserves generating them to
registered entities; elsewhere, re-generated payment QRs are a fraud vector.

| confidence | reason                  | when                                                                                                                                         |
| ---------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| high       | `emv_mpm_valid_crc`     | Starts with `000201`, TLV parses, ends in `6304` + CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) over everything up to and including `6304`. |
| high       | `emv_cpm`               | EMV consumer-presented mode (base64 of tag `85` `CPV01`).                                                                                    |
| high       | `payment_link`          | Starts with a payment request: `bitcoin:`, `ethereum:`, `upi://pay`, `yape://`, `paypal.me/`…                                                |
| medium     | `emv_mpm_invalid_crc`   | As above, wrong CRC.                                                                                                                         |
| medium     | `emv_mpm_missing_crc`   | TLV parses with merchant tags but no final `63`.                                                                                             |
| low        | `emv_mpm_malformed`     | Starts with `000201`, TLV does not parse.                                                                                                    |
| low        | `emv_mpm_embedded`      | Contains `00020101021` + `1`/`2` inside other text (e.g. a URL).                                                                             |
| medium     | `payment_link_embedded` | Carries one of those links inside a message, note or text.                                                                                   |
| none       | `not_payment`           |                                                                                                                                              |

`isPayment` is true for every confidence except `none`.

### URL analysis

`analyzeUrl` never makes network requests. The lists in `src/safety/lists.ts` are small on purpose:

- Suspicious TLDs: `tk ml ga cf gq top xyz icu click buzz rest cam` (repeatedly ranked high for
  abuse in Spamhaus and Interisle reports) and `zip mov` (read as file names). A heuristic, not
  proof.
- Shorteners: bit.ly, tinyurl.com, t.co, goo.gl, cutt.ly, acortar.link and similar.
- Brands with their official domains: BCP, Interbank, BBVA, Scotiabank, Yape, Plin, Banco de la
  Nación, SUNAT, Mercado Libre, PayPal, Google, Apple, Microsoft, Facebook, Instagram, WhatsApp,
  Netflix, Amazon, Binance.

Brand lookalikes compare every label and hyphen-separated part of the host, outside the official
domains, after mapping homoglyphs (Cyrillic/Greek lookalikes, `0→o`, `1/i→l`, `3→e`, `4→a`, `5→s`,
`rn→m`, `vv→w`). Names under 6 letters (`bcp`, `yape`, `plin`, `bbva`) match only exactly, because
at edit distance 1 they collide with ordinary words; longer names also match at Damerau distance 1
(2 from 9 letters) or when contained in a part. The brand name as the registrable label on another
domain (`yape.com`) is only a `warn`.

Mixed scripts: a label mixing scripts is `danger`, except Latin with Han/Hiragana/Katakana, Han/
Bopomofo or Han/Hangul. A non-ASCII label made only of letters that look Latin (`урс`) is
`confusable_host`. Registrable domains use a subset of the Public Suffix List (Latin American
`com.pe`-style suffixes and free hosting such as `github.io`).

### Invisible characters

Bidi embeddings, overrides and isolates (U+202A–202E, U+2066–2069) and C0/C1 controls are refused
in every field. Zero-width and other invisible characters (U+200B, U+2060, U+FEFF, U+00AD, Hangul
fillers, tag characters…) and bidi marks (U+200E, U+200F, U+061C) warn. ZWJ inside emoji sequences,
ZWJ/ZWNJ in scripts that need them, and tag characters in subdivision flags are allowed.

## Code catalog

Translate every code; `params` are listed after the code.

### Issues (block building)

| code                          | params        | meaning                                                    |
| ----------------------------- | ------------- | ---------------------------------------------------------- |
| `required`                    |               | Field is empty.                                            |
| `too_long`                    | `max`, `unit` | Over the limit (Wi-Fi SSID: 32 bytes).                     |
| `out_of_range`                | `min`, `max`  | Number outside the range.                                  |
| `not_a_number`                |               | Not a finite number.                                       |
| `text.control_character`      | `codePoint`   | Control character (tab in a single-line field included).   |
| `text.bidi_control`           | `codePoint`   | Bidi override/embedding/isolate; can disguise text.        |
| `text.newline_not_allowed`    |               | Line break in a single-line field.                         |
| `url.invalid`                 |               | Not a URL.                                                 |
| `url.dangerous_scheme`        |               | `javascript:`, `data:`, `file:`, `vbscript:` or `intent:`. |
| `wifi.wpa_password_length`    | `min`, `max`  | WPA password not 8–63 characters (or 64 hex).              |
| `wifi.wep_key_length`         |               | WEP key of an invalid length.                              |
| `phone.invalid_characters`    |               | Letters or symbols other than `+`, digits and separators.  |
| `phone.invalid_length`        |               | Too few or too many digits (E.164 allows at most 15).      |
| `phone.country_code_required` |               | No `+` and no default country.                             |
| `phone.unknown_country`       |               | Default country not in `COUNTRY_PLANS`.                    |
| `email.invalid_address`       |               | Not an email address.                                      |
| `event.invalid_date`          |               | Not a real `YYYY-MM-DD` date.                              |
| `event.invalid_time`          |               | Not a real `HH:MM[:SS]` time.                              |
| `event.end_before_start`      |               | End before start.                                          |
| `vcard.name_required`         |               | No name and no organization.                               |
| `payment_payload_refused`     |               | The result would be a payment QR.                          |

### Warnings

| code                             | severity | params               | meaning                                                  |
| -------------------------------- | -------- | -------------------- | -------------------------------------------------------- |
| `text.invisible_character`       | warn     | `codePoint`          | Zero-width or invisible character.                       |
| `text.bidi_mark`                 | warn     | `codePoint`          | Right-to-left/left-to-right mark.                        |
| `text.interpreted_as_other_type` | info     |                      | Scanners will act on this text, not show it.             |
| `url.scheme_added`               | info     |                      | `https://` was added.                                    |
| `url.reencoded`                  | info     |                      | Spaces, non-ASCII or an IDN host were encoded.           |
| `url.unparseable`                | danger   |                      | Not a URL (`analyzeUrl` only).                           |
| `url.dangerous_scheme`           | danger   | `scheme`             | Script, data, file or Android intent link.               |
| `url.non_web_scheme`             | warn     | `scheme`             | Opens an app, not a web page.                            |
| `url.insecure_http`              | warn     |                      | Plain `http://`.                                         |
| `url.credentials`                | danger   |                      | `user:pass@` before the host, a classic disguise.        |
| `url.ip_host`                    | warn     |                      | Host is an IP address.                                   |
| `url.non_standard_port`          | info     | `port`               | Explicit non-default port.                               |
| `url.idn_host`                   | warn     | `host`               | International characters in the host (shown decoded).    |
| `url.mixed_script`               | danger   | `label`              | One label mixes scripts (Latin + Cyrillic…).             |
| `url.confusable_host`            | danger   | `label`, `looksLike` | Label is made of letters that imitate Latin.             |
| `url.invisible_characters`       | danger   |                      | Invisible characters in the URL.                         |
| `url.bidi_control`               | danger   |                      | Bidi control characters in the URL.                      |
| `url.long`                       | warn     | `length`             | Over 256 characters.                                     |
| `url.shortener`                  | warn     |                      | Link shortener hides the destination.                    |
| `url.suspicious_tld`             | warn     | `tld`                | TLD with a high abuse rate.                              |
| `url.brand_lookalike`            | danger   | `brand`              | Host imitates a bank or brand.                           |
| `url.brand_unofficial_domain`    | warn     | `brand`              | Brand name on a domain that is not the brand's.          |
| `wifi.wep_insecure`              | warn     |                      | WEP is broken.                                           |
| `wifi.open_network`              | info     |                      | No password.                                             |
| `wifi.password_ignored`          | info     |                      | Password given for an open network.                      |
| `wifi.ssid_hex_like`             | warn     |                      | Old scanners may read this SSID as hex.                  |
| `wifi.password_hex_key`          | info     |                      | Password will be used as a raw hex key.                  |
| `wifi.password_non_ascii`        | warn     |                      | Some devices reject non-ASCII passwords.                 |
| `wifi.leading_trailing_space`    | warn     |                      | Spaces at the start or end (hard to type, easy to miss). |
| `phone.no_country_code`          | warn     |                      | Local number; works only in the same country.            |
| `phone.unusual_length`           | warn     |                      | Length unusual for the country code.                     |
| `phone.default_country_applied`  | info     | `country`            | The default country code was added.                      |
| `sms.multipart`                  | info     | `segments`           | Message will be sent as several SMS.                     |
| `geo.null_island`                | warn     |                      | 0,0 is usually an unset location.                        |
| `geo.pole_longitude_ignored`     | info     |                      | Longitude set to 0 at a pole.                            |
| `event.floating_time`            | info     |                      | Time is read in the scanning phone's time zone.          |
| `event.no_end`                   | info     |                      | No end time.                                             |
