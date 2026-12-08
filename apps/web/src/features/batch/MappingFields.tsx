import type { Campaign } from "@quiet-render/payloads";
import { useState } from "react";
import { visibleFields } from "../../content/build";
import { FieldControl } from "../../content/FieldControl";
import { content } from "../../content/messages";
import { useT } from "../../i18n/locale";
import { Disclosure, type Option, Select, TextField } from "../../ui";
import type { Table } from "./csv/parse";
import type { MappingEditor } from "./hooks/useMapping";
import messages from "./messages";
import { columnFields, FORM_SPECS, type FormKind, isChoice, rowDraft } from "./rows/forms";

const NONE = "none";

function columnOptions(table: Table, none: string): Option<string>[] {
  return [
    { value: NONE, label: none },
    ...table.columns.map((label, n) => ({ value: String(n), label })),
  ];
}

const noop = () => undefined;

/** One column per field of Create's form, and the choices that stay the same on every row. */
export function FormFields({
  kind,
  table,
  editor,
}: {
  readonly kind: FormKind;
  readonly table: Table;
  readonly editor: MappingEditor;
}) {
  const t = useT();
  const { form } = editor.mapping;
  const spec = FORM_SPECS[kind];
  const options = columnOptions(table, t(messages.keys.noColumn));
  const shown = new Set(visibleFields(spec, rowDraft(kind, form, [])).map((field) => field.key));
  const fixed = spec.fields.filter((field) => isChoice(field) && shown.has(field.key));
  const mapped = columnFields(kind).filter((field) => shown.has(field.key));
  return (
    <>
      <div className="batch-map__fields">
        {fixed.map((field) => (
          <FieldControl
            key={field.key}
            field={field}
            value={form.fixed[field.key] ?? ""}
            need={undefined}
            note={undefined}
            error={undefined}
            onChange={(value) => editor.setFixed(field.key, value)}
            onTouch={noop}
            t={t}
          />
        ))}
      </div>
      <p className="batch-muted">{t(messages.keys.columnsFor)}</p>
      <div className="batch-map__fields">
        {mapped.map((field) => (
          <Select
            key={field.key}
            label={t(field.label)}
            options={options}
            value={String(form.columns[field.key] ?? NONE)}
            onValueChange={(value) =>
              editor.setColumn(field.key, value === NONE ? null : Number(value))
            }
          />
        ))}
      </div>
    </>
  );
}

const CAMPAIGN_FIELDS = [
  ["source", content.keys.campaignSource],
  ["medium", content.keys.campaignMedium],
  ["campaign", content.keys.campaignName],
  ["term", content.keys.campaignTerm],
  ["content", content.keys.campaignContent],
] as const satisfies readonly (readonly [keyof Campaign, unknown])[];

/** Campaign parameters for every link row, folded until one is filled. */
export function CampaignFields({ editor }: { readonly editor: MappingEditor }) {
  const t = useT();
  const { campaign } = editor.mapping;
  const [open, setOpen] = useState(false);
  return (
    <Disclosure
      variant="pill"
      label={t(content.keys.campaignMore)}
      open={open || Object.values(campaign).some((value) => value.trim() !== "")}
      onOpenChange={setOpen}
    >
      <div className="batch-map__fields">
        {CAMPAIGN_FIELDS.map(([key, label], n) => (
          <TextField
            key={key}
            label={t(label)}
            mono
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            value={campaign[key]}
            onValueChange={(value) => editor.setCampaign({ ...campaign, [key]: value })}
            {...(n === 0 && { hint: t(content.keys.campaignHint) })}
          />
        ))}
      </div>
    </Disclosure>
  );
}
