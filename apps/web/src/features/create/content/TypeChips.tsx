import { useMemo } from "react";
import { useT } from "../../../i18n/locale";
import { ChipGroup } from "../../../ui";
import { content as messages } from "../messages/content";
import { CONTENT_SPECS } from "./registry";
import type { ContentType } from "./spec";

interface TypeChipsProps {
  readonly value: ContentType;
  readonly onValueChange: (type: ContentType) => void;
}

export function TypeChips({ value, onValueChange }: TypeChipsProps) {
  const t = useT();
  const options = useMemo(
    () => CONTENT_SPECS.map((spec) => ({ value: spec.type, label: t(spec.label) })),
    [t],
  );
  return (
    <ChipGroup
      label={t(messages.keys.typesLabel)}
      options={options}
      value={value}
      onValueChange={onValueChange}
    />
  );
}
