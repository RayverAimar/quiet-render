import type { Design } from "@quiet-render/render";
import type { ComponentProps } from "react";
import { ColorField } from "../../../ui";
import { usePreviewOptions } from "../preview/peek";

type PreviewColorFieldProps = Omit<ComponentProps<typeof ColorField>, "onPreview"> & {
  /** The design with `color` applied, tried on the stage while a swatch is pointed at. */
  readonly previewOf: (color: string) => Design;
};

const NONE: readonly string[] = [];

/** A colour field whose swatches preview on the stage like every other visual option. */
export function PreviewColorField({ previewOf, ...field }: PreviewColorFieldProps) {
  const onPreview = usePreviewOptions(field.swatches?.colors ?? NONE, previewOf);
  return <ColorField {...field} onPreview={onPreview} />;
}
