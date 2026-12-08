import { Field, type FieldProps } from "./Field";
import { Icon } from "./Icon";
import { ListboxButton, type ListSearch, type Option } from "./Listbox";
import "./Select.css";

type SelectProps<T extends string> = FieldProps & {
  readonly options: readonly Option<T>[];
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  readonly disabled?: boolean;
  /** For a long list: a filter field at the top of it. */
  readonly search?: ListSearch | undefined;
};

/** A labelled field that opens our own list of options, never the system's menu. */
export function Select<T extends string>({
  label,
  hint,
  error,
  aside,
  className,
  options,
  value,
  onValueChange,
  disabled,
  search,
}: SelectProps<T>) {
  const current = options.find((option) => option.value === value);
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={className}>
      {(control) => (
        <ListboxButton
          {...control}
          className="ui-input ui-select"
          listLabel={label}
          options={options}
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          search={search}
        >
          <span className="ui-select__value">{current?.label}</span>
          <Icon name="chevron-down" size={18} className="ui-select__chevron" />
        </ListboxButton>
      )}
    </Field>
  );
}
