import { useT } from "../../i18n/locale";
import { type Option, SegmentedControl, Select, TextField } from "../../ui";
import type { Table } from "./csv/parse";
import type { MappingEditor } from "./hooks/useMapping";
import messages from "./messages";
import type { ContentKind } from "./rows/analyze";
import { unknownPlaceholders } from "./rows/template";
import { Step } from "./ui/Step";

const NONE = "none";

function columnOptions(table: Table, none?: string): Option<string>[] {
  const columns = table.columns.map((label, n) => ({ value: String(n), label }));
  return none ? [{ value: NONE, label: none }, ...columns] : columns;
}

const toColumn = (value: string): number | null => (value === NONE ? null : Number(value));
const fromColumn = (column: number | null): string => (column === null ? NONE : String(column));

export function MappingStep({
  table,
  editor,
}: {
  readonly table: Table;
  readonly editor: MappingEditor;
}) {
  const t = useT();
  const { mapping } = editor;
  const { source } = mapping;
  const example = t(messages.keys.templateExample, {
    placeholder: `{{${table.columns[0] ?? ""}}}`,
  });
  const unknown =
    source.mode === "template" ? unknownPlaceholders(source.template, table.columns) : [];
  return (
    <Step title={t(messages.keys.mapTitle)} area="map">
      <div className="batch-map">
        <SegmentedControl<ContentKind>
          label={t(messages.keys.kind)}
          size="sm"
          options={[
            { value: "url", label: t(messages.keys.kindUrl), icon: "link" },
            { value: "text", label: t(messages.keys.kindText) },
          ]}
          value={mapping.kind}
          onValueChange={editor.setKind}
        />
        <SegmentedControl<"column" | "template">
          label={t(messages.keys.contentFrom)}
          size="sm"
          options={[
            { value: "column", label: t(messages.keys.fromColumn) },
            { value: "template", label: t(messages.keys.fromTemplate) },
          ]}
          value={source.mode}
          onValueChange={(mode) => {
            if (mode === "column") return editor.setSource({ mode, column: 0 });
            editor.setSource({ mode, template: "" });
            // Templates are nearly always links, as the example shows.
            editor.setKind("url");
          }}
        />
        {source.mode === "column" ? (
          <Select
            label={t(messages.keys.contentColumn)}
            options={columnOptions(table)}
            value={String(source.column)}
            onValueChange={(value) => editor.setSource({ mode: "column", column: Number(value) })}
          />
        ) : (
          <TextField
            label={t(messages.keys.template)}
            mono
            spellCheck={false}
            autoCapitalize="off"
            value={source.template}
            placeholder={example}
            onValueChange={(template) => editor.setSource({ mode: "template", template })}
            hint={t(messages.keys.templateHint, { example })}
            error={
              unknown.length > 0
                ? t(messages.keys.templateUnknown, {
                    names: unknown.map((name) => `{{${name}}}`).join(", "),
                  })
                : undefined
            }
          />
        )}
        <div className="batch-map__pair">
          <Select
            label={t(messages.keys.nameColumn)}
            options={columnOptions(table, t(messages.keys.byRowNumber))}
            value={fromColumn(mapping.nameColumn)}
            onValueChange={(value) => editor.setNameColumn(toColumn(value))}
          />
          <Select
            label={t(messages.keys.captionColumn)}
            options={columnOptions(table, t(messages.keys.noCaption))}
            value={fromColumn(mapping.captionColumn)}
            onValueChange={(value) => editor.setCaptionColumn(toColumn(value))}
          />
        </div>
      </div>
    </Step>
  );
}
