import {
  HIDDEN_CHARACTER_CODES,
  type Issue,
  removeInvisible,
  type Warning,
} from "@quiet-render/payloads";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { requirement, visibleFields } from "../../../content/build";
import { FieldControl } from "../../../content/FieldControl";
import { content as messages } from "../../../content/messages";
import { CONTENT } from "../../../content/registry";
import type { FieldSpec } from "../../../content/spec";
import { withDraft } from "../../../content/state";
import { WarningList } from "../../../content/WarningList";
import type { Translate } from "../../../i18n/catalog";
import { describeIssue } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { DESKTOP, TOUCH, useMediaQuery } from "../../../lib/useMediaQuery";
import { Button, Disclosure } from "../../../ui";
import type { ContentEditor } from "./useContent";
import { type LengthMeter, useLengthMeter } from "./useLengthMeter";
import "./content.css";

const TEXT_KINDS: ReadonlySet<FieldSpec["kind"]> = new Set(["text", "area", "url"]);

/** An empty field or a half-typed value is only an error once the person has left the field. */
function fieldError(
  t: Translate,
  field: FieldSpec,
  value: string | boolean,
  issue: Issue | undefined,
  touched: boolean,
): string | undefined {
  if (typeof value === "string") {
    const own = field.problem?.(value);
    if (own) return touched || !field.typing?.(value) ? t(own) : undefined;
  }
  if (!issue || (issue.code === "required" && !touched)) return undefined;
  return describeIssue(t, issue);
}

/** The text field that holds most of the code, where its length is counted. */
function longestField(
  fields: readonly FieldSpec[],
  draft: ContentEditor["draft"],
): string | undefined {
  let best: { key: string; length: number } | undefined;
  for (const field of fields) {
    const value = draft[field.key];
    if (!TEXT_KINDS.has(field.kind) || typeof value !== "string") continue;
    if (!best || value.length > best.length) best = { key: field.key, length: value.length };
  }
  return best?.key;
}

function meterText(t: Translate, meter: LengthMeter): string {
  return t(meter.tooLong ? messages.keys.tooLong : messages.keys.counter, {
    used: meter.used,
    max: meter.max,
  });
}

interface CellProps {
  readonly field: FieldSpec;
  readonly editor: ContentEditor;
  readonly meter: LengthMeter | undefined;
  readonly t: Translate;
}

/** The link as the code will hold it, clamped to two lines until tapped. */
function FinalLink({ href, t }: { readonly href: string; readonly t: Translate }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className={cx("content-final", open && "content-final--open")}
      aria-expanded={open}
      title={href}
      onClick={() => setOpen(!open)}
    >
      <span>{t(messages.keys.finalLink)}</span> <code>{href}</code>
    </button>
  );
}

function FieldCell({ field, editor, meter, t }: CellProps) {
  const { draft, content } = editor;
  const [touched, setTouched] = useState(false);
  const value = draft[field.key] ?? "";
  const issue = content.issues.find((candidate) => candidate.field === field.key);
  const warnings = content.refused
    ? []
    : content.warnings.filter(
        (warning: Warning) =>
          warning.field === field.key && !(meter?.tooLong && warning.code === "url.long"),
      );
  const need = requirement(field, draft);
  const suggestion = typeof value === "string" ? field.suggest?.(value) : undefined;
  // A value that belongs to another type is answered by the suggestion, which still marks the
  // field when that value stops the code.
  const misplaced = suggestion !== undefined && issue !== undefined && issue.code !== "required";
  const typed = suggestion
    ? undefined
    : (fieldError(t, field, value, issue, touched) ??
      (meter?.tooLong ? meterText(t, meter) : undefined));
  const error = misplaced ? t(suggestion.message) : typed;
  const hint = field.hintFor?.(draft) ?? (field.hint ? { key: field.hint } : undefined);
  const note = meter && !meter.tooLong ? meterText(t, meter) : hint && t(hint.key, hint.params);
  const hidden =
    typeof value === "string" &&
    [issue?.code, ...warnings.map((warning) => warning.code)].some(
      (code) => code !== undefined && HIDDEN_CHARACTER_CODES.has(code),
    );
  const final = field.kind === "url" && !content.refused ? content.payload : "";
  return (
    <div className={cx("content-form__cell", field.half && "content-form__cell--half")}>
      <FieldControl
        field={field}
        value={value}
        need={need && t(need === "required" ? messages.keys.required : need)}
        note={note}
        error={error}
        placeholder={field.example?.(draft)}
        onChange={(next) => editor.setField(field.key, next)}
        onTouch={() => setTouched(true)}
        t={t}
      />
      {hidden && (
        <Button
          size="sm"
          variant="soft"
          icon="wand"
          className="content-form__action"
          onClick={() => editor.setField(field.key, removeInvisible(value, field.kind === "area"))}
        >
          {t(messages.keys.removeHidden)}
        </Button>
      )}
      {suggestion && (
        <div className="content-suggest">
          {!misplaced && <span>{t(suggestion.message)}</span>}
          <Button
            size="sm"
            variant="soft"
            onClick={() => {
              const target = CONTENT[suggestion.type];
              editor.replace(
                withDraft(editor.state, suggestion.type, { ...target.empty, ...suggestion.draft }),
              );
            }}
          >
            {t(suggestion.action)}
          </Button>
        </div>
      )}
      {final !== "" && <FinalLink href={final} t={t} />}
      <WarningList warnings={warnings} />
    </div>
  );
}

function isSet(value: string | boolean | undefined): boolean {
  return typeof value === "string" ? value.trim() !== "" : value === true;
}

interface MoreFieldsProps {
  readonly label: string;
  /** Opens on its own when something inside it is filled in or needs fixing. */
  readonly filled: boolean;
  readonly flagged: boolean;
  readonly children: ReactNode;
}

/** The secondary fields of a long form, folded so the form reads short. */
function MoreFields({ label, filled, flagged, children }: MoreFieldsProps) {
  const [open, setOpen] = useState(filled);
  return (
    <Disclosure
      variant="pill"
      label={label}
      open={open || flagged}
      onOpenChange={setOpen}
      className="content-more"
    >
      <div className="content-form content-more__fields">{children}</div>
    </Disclosure>
  );
}

/** Desktop: the first field takes focus on arrival only when it is already in view, so nothing scrolls. */
function useArrivalFocus(form: RefObject<HTMLElement | null>, wanted: boolean): void {
  const once = useRef(wanted);
  useEffect(() => {
    const field = form.current?.querySelector<HTMLElement>("input, textarea");
    if (!once.current || !field || !matchMedia(DESKTOP).matches) return;
    const box = field.getBoundingClientRect();
    if (box.top >= 0 && box.bottom <= innerHeight) field.focus({ preventScroll: true });
  }, [form]);
}

export function ContentForm({ editor }: { readonly editor: ContentEditor }) {
  const t = useT();
  const touch = useMediaQuery(TOUCH);
  const form = useRef<HTMLDivElement>(null);
  const meter = useLengthMeter();
  const { spec, draft, content } = editor;
  const fields = visibleFields(spec, draft);
  const main = fields.filter((field) => !field.more);
  const more = fields.filter((field) => field.more);
  const counted = meter && longestField(fields, draft);
  useArrivalFocus(form, !touch && spec.type === "url");

  const cell = (field: FieldSpec) => (
    <FieldCell
      key={`${spec.type}:${field.key}`}
      field={field}
      editor={editor}
      meter={field.key === counted ? meter : undefined}
      t={t}
    />
  );

  return (
    <div ref={form} className="content-form">
      {main.map(cell)}
      {more.length > 0 && spec.moreLabel && (
        <MoreFields
          key={spec.type}
          label={t(spec.moreLabel)}
          filled={more.some((field) => isSet(draft[field.key]))}
          flagged={content.issues.some((issue) => more.some((field) => field.key === issue.field))}
        >
          {more.map(cell)}
        </MoreFields>
      )}
    </div>
  );
}
