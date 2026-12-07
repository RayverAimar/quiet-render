import { COUNTRY_PLANS, type Issue, type Warning } from "@quiet-render/payloads";
import { useMemo, useState } from "react";
import type { Translate } from "../../../i18n/catalog";
import type { Locale } from "../../../i18n/define";
import { describeIssue } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { type Option, Select, Switch, TextArea, TextField } from "../../../ui";
import { content as messages } from "../messages/content";
import { visibleFields } from "./build";
import type { FieldKind, FieldSpec } from "./spec";
import type { ContentEditor } from "./useContent";
import { WarningList } from "./WarningList";

type InputKind = Exclude<FieldKind, "area" | "switch" | "select" | "country">;

const INPUTS: Readonly<
  Record<InputKind, { type: string; inputMode?: "url" | "tel" | "email" | "text"; mono?: true }>
> = {
  text: { type: "text" },
  url: { type: "url", inputMode: "url", mono: true },
  tel: { type: "tel", inputMode: "tel", mono: true },
  email: { type: "email", inputMode: "email" },
  password: { type: "text", mono: true },
  // Negative coordinates need a minus sign, which the numeric keypads leave out.
  decimal: { type: "text", inputMode: "text", mono: true },
  date: { type: "date" },
  time: { type: "time" },
};

function countryOptions(locale: Locale): Option<string>[] {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return Object.entries(COUNTRY_PLANS)
    .map(([code, plan]) => ({
      value: code,
      label: `${names.of(code) ?? code} (+${plan.callingCode})`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

interface FieldControlProps {
  readonly field: FieldSpec;
  readonly value: string | boolean;
  readonly error: string | undefined;
  readonly editor: ContentEditor;
  readonly autoFocus: boolean;
  /** The person is done with the field for now: left it, or pasted into it. */
  readonly onTouch: () => void;
  readonly t: Translate;
}

/** An empty field or a half-typed value is only an error once the person has left the field. */
function fieldError(
  t: Translate,
  field: FieldSpec,
  value: string | boolean,
  issue: Issue | undefined,
  touched: boolean,
): string | undefined {
  const own = typeof value === "string" ? field.problem?.(value) : undefined;
  if (own) return touched ? t(own) : undefined;
  if (!issue || (issue.code === "required" && !touched)) return undefined;
  return describeIssue(t, issue);
}

function FieldControl({ field, value, error, editor, autoFocus, onTouch, t }: FieldControlProps) {
  const countries = useMemo(() => countryOptions(t.locale), [t.locale]);
  const label = t(field.label);
  const notes = [field.optional && t(messages.keys.optional), field.hint && t(field.hint)];
  const hint = notes.filter(Boolean).join(" ") || undefined;
  const set = (next: string | boolean) => editor.setField(field.key, next);
  if (field.kind === "switch") {
    return <Switch label={label} hint={hint} checked={value === true} onCheckedChange={set} />;
  }
  const text = typeof value === "string" ? value : "";
  if (field.kind === "select" || field.kind === "country") {
    const options =
      field.kind === "country"
        ? countries
        : (field.options ?? []).map((option) => ({ value: option.value, label: t(option.label) }));
    return <Select label={label} hint={hint} options={options} value={text} onValueChange={set} />;
  }
  const shared = {
    label,
    hint,
    error,
    placeholder: field.placeholder && t(field.placeholder),
    value: text,
    onValueChange: set,
    onBlur: onTouch,
    onPaste: onTouch,
    autoFocus,
  };
  if (field.kind === "area") return <TextArea {...shared} />;
  const input = INPUTS[field.kind];
  return (
    <TextField
      {...shared}
      type={input.type}
      inputMode={input.inputMode}
      mono={input.mono ?? false}
      autoComplete={field.autoComplete ?? "off"}
      autoCapitalize={input.mono ? "off" : undefined}
      autoCorrect={input.mono ? "off" : undefined}
      spellCheck={input.mono ? false : undefined}
    />
  );
}

function about(warnings: readonly Warning[], key: string): readonly Warning[] {
  return warnings.filter((warning) => warning.field === key);
}

export function ContentForm({ editor }: { readonly editor: ContentEditor }) {
  const t = useT();
  const { spec, draft, content } = editor;
  const fields = visibleFields(spec, draft);
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const touch = (id: string) =>
    setTouched((current) => (current.has(id) ? current : new Set(current).add(id)));
  return (
    <div className="content-form">
      {fields.map((field, index) => {
        const id = `${spec.type}:${field.key}`;
        const value = draft[field.key] ?? "";
        const issue = content.issues.find((candidate) => candidate.field === field.key);
        return (
          <div
            key={id}
            className={cx("content-form__cell", field.half && "content-form__cell--half")}
          >
            <FieldControl
              field={field}
              value={value}
              error={fieldError(t, field, value, issue, touched.has(id))}
              editor={editor}
              autoFocus={index === 0 && spec.type === "url"}
              onTouch={() => touch(id)}
              t={t}
            />
            {!content.refused && <WarningList warnings={about(content.warnings, field.key)} />}
          </div>
        );
      })}
    </div>
  );
}
