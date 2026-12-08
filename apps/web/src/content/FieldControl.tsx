import { COUNTRY_PLANS } from "@quiet-render/payloads";
import { type ReactNode, useMemo, useState } from "react";
import type { Translate } from "../i18n/catalog";
import type { Locale } from "../i18n/define";
import { phoneCountryName } from "../i18n/describe";
import { type Option, Select, Switch, TextArea, TextField } from "../ui";
import { content as messages } from "./messages";
import { type FieldKind, type FieldSpec, FLOATING_ZONE } from "./spec";
import "./FieldControl.css";

type InputKind = Exclude<FieldKind, "area" | "switch" | "select" | "timezone" | "country">;

const INPUTS: Readonly<
  Record<InputKind, { type: string; inputMode?: "url" | "tel" | "email" | "text"; mono?: true }>
> = {
  text: { type: "text" },
  url: { type: "url", inputMode: "url", mono: true },
  tel: { type: "tel", inputMode: "tel", mono: true },
  email: { type: "email", inputMode: "email" },
  password: { type: "password", mono: true },
  // Negative coordinates need a minus sign, which the numeric keypads leave out.
  decimal: { type: "text", inputMode: "text", mono: true },
  date: { type: "date" },
  time: { type: "time" },
};

function countryOptions(locale: Locale): Option<string>[] {
  return Object.keys(COUNTRY_PLANS)
    .map((code) => ({ value: code, label: phoneCountryName(locale, code) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

function zoneOptions(current: string, floating: string): Option<string>[] {
  const zones = Intl.supportedValuesOf("timeZone");
  const ids = zones.includes(current) || current === FLOATING_ZONE ? zones : [current, ...zones];
  return [
    { value: FLOATING_ZONE, label: floating },
    ...ids.map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") })),
  ];
}

export interface FieldControlProps {
  readonly field: FieldSpec;
  readonly value: string | boolean;
  /** The requirement tag: "Required", an either/or rule, or nothing. */
  readonly need: string | undefined;
  readonly note: string | undefined;
  readonly error: string | undefined;
  /** Replaces the field's own placeholder, as one in the chosen country's format. */
  readonly placeholder?: string | undefined;
  readonly onChange: (value: string | boolean) => void;
  /** The person is done with the field for now: left it, or pasted into it. */
  readonly onTouch: () => void;
  readonly t: Translate;
}

function PasswordToggle({
  shown,
  onToggle,
  t,
}: {
  readonly shown: boolean;
  readonly onToggle: () => void;
  readonly t: Translate;
}) {
  return (
    <button
      type="button"
      className="content-form__reveal"
      aria-pressed={shown}
      aria-label={t(messages.keys.showPasswordLabel)}
      onClick={onToggle}
    >
      {t(shown ? messages.keys.hidePassword : messages.keys.showPassword)}
    </button>
  );
}

export function FieldControl({
  field,
  value,
  need,
  note,
  error,
  placeholder,
  onChange,
  onTouch,
  t,
}: FieldControlProps) {
  const countries = useMemo(() => countryOptions(t.locale), [t.locale]);
  const [revealed, setRevealed] = useState(false);
  const label = t(field.label);
  if (field.kind === "switch") {
    return <Switch label={label} hint={note} checked={value === true} onCheckedChange={onChange} />;
  }
  const text = typeof value === "string" ? value : "";
  if (field.kind === "select" || field.kind === "country" || field.kind === "timezone") {
    const options =
      field.kind === "country"
        ? countries
        : field.kind === "timezone"
          ? zoneOptions(text, t(messages.keys.eventZoneFloating))
          : (field.options ?? []).map((option) => ({
              value: option.value,
              label: t(option.label),
            }));
    const search =
      field.kind === "country"
        ? { label: t(messages.keys.countrySearch), empty: t(messages.keys.countryNone) }
        : field.kind === "timezone"
          ? { label: t(messages.keys.zoneSearch), empty: t(messages.keys.zoneNone) }
          : undefined;
    return (
      <Select
        label={label}
        hint={note}
        options={options}
        value={text}
        onValueChange={onChange}
        search={search}
      />
    );
  }
  const password = field.kind === "password";
  const aside: ReactNode = (
    <span className="content-form__aside">
      {need && <span className="content-form__need">{need}</span>}
      {password && (
        <PasswordToggle shown={revealed} onToggle={() => setRevealed(!revealed)} t={t} />
      )}
    </span>
  );
  const shared = {
    label,
    hint: note,
    error,
    aside,
    placeholder: placeholder ?? (field.placeholder && t(field.placeholder)),
    value: text,
    onValueChange: onChange,
    onBlur: onTouch,
    onPaste: onTouch,
  };
  if (field.kind === "area") return <TextArea {...shared} />;
  const input = INPUTS[field.kind];
  return (
    <TextField
      {...shared}
      type={password && revealed ? "text" : input.type}
      inputMode={input.inputMode}
      mono={input.mono ?? false}
      autoComplete={field.autoComplete ?? "off"}
      autoCapitalize={input.mono ? "off" : undefined}
      autoCorrect={input.mono ? "off" : undefined}
      spellCheck={input.mono ? false : undefined}
    />
  );
}
