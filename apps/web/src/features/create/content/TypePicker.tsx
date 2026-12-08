import { type KeyboardEvent, useMemo, useRef } from "react";
import { content as messages } from "../../../content/messages";
import { CONTENT_SPECS } from "../../../content/registry";
import type { ContentType } from "../../../content/spec";
import { useT } from "../../../i18n/locale";
import { Icon, ListboxButton, revealOnFocus, rove } from "../../../ui";
import "./content.css";

// Links make most codes; WiFi and contacts follow. The rest wait behind "More".
const FIRST: readonly ContentType[] = ["url", "wifi", "vcard"];

interface TypePickerProps {
  readonly value: ContentType;
  readonly onValueChange: (type: ContentType) => void;
}

/**
 * Arrow keys move along the chips and "More" without choosing, so a keyboard user can look before
 * the form changes; Space or Enter chooses. The row never reorders: a type from "More" names it.
 */
export function TypePicker({ value, onValueChange }: TypePickerProps) {
  const t = useT();
  const [first, rest] = useMemo(() => {
    const options = CONTENT_SPECS.map((spec) => ({ value: spec.type, label: t(spec.label) }));
    return [
      options.filter((option) => FIRST.includes(option.value)),
      options.filter((option) => !FIRST.includes(option.value)),
    ];
  }, [t]);
  const other = rest.find((option) => option.value === value);
  const stop = Math.max(
    0,
    first.findIndex((option) => option.value === value),
  );
  const row = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent<HTMLFieldSetElement>): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const stops = [...(row.current?.querySelectorAll<HTMLElement>("[data-rove]") ?? [])];
    const at = stops.findIndex(
      (element) => element === event.target && element.ariaExpanded !== "true",
    );
    const next = at === -1 ? undefined : stops[rove(stops.length, at, event.key) ?? -1];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  return (
    <fieldset className="create-types" onKeyDown={onKeyDown}>
      <legend className="create-question">{t(messages.keys.whatOpens)}</legend>
      <div ref={row} className="create-types__row content-types__row">
        <div
          role="radiogroup"
          aria-label={t(messages.keys.typesLabel)}
          className="create-types__chips"
        >
          {first.map((option, index) => {
            const checked = option.value === value;
            return (
              // biome-ignore lint/a11y/useSemanticElements: a native radio chooses on every arrow key
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                data-selected={checked}
                tabIndex={index === stop ? 0 : -1}
                data-rove
                className="ui-chip"
                onClick={() => {
                  if (!checked) onValueChange(option.value);
                }}
                onFocus={revealOnFocus}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <ListboxButton
          className="ui-chip create-types__more"
          data-selected={other !== undefined}
          data-rove
          aria-label={t(messages.keys.moreTypes)}
          listLabel={t(messages.keys.moreTypes)}
          options={rest}
          value={other?.value}
          onValueChange={onValueChange}
          onFocus={revealOnFocus}
        >
          <span className="create-types__more-label">{other?.label ?? t(messages.keys.more)}</span>
          <Icon name="chevron-down" size={16} className="create-types__chevron" />
        </ListboxButton>
      </div>
    </fieldset>
  );
}
