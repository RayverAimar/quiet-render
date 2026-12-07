import { RadioOptions, type RadioOptionsProps } from "./RadioOptions";
import "./TileGroup.css";

/** One choice among several that are easier to recognize than to read: each shows its `visual`. */
export function TileGroup<T extends string>(props: RadioOptionsProps<T>) {
  return <RadioOptions {...props} block="ui-tiles" />;
}
