import type { ComponentType } from "react";
import { AdvancedTab } from "./AdvancedTab";
import { ColorsTab } from "./ColorsTab";
import { EyesTab } from "./EyesTab";
import { FrameTab } from "./FrameTab";
import { LogoTab } from "./LogoTab";
import { LookTab } from "./LookTab";
import type { StylePart } from "./parts";

const PANELS: Readonly<Record<StylePart, ComponentType>> = {
  look: LookTab,
  color: ColorsTab,
  eyes: EyesTab,
  logo: LogoTab,
  frame: FrameTab,
  advanced: AdvancedTab,
};

export function PartPanel({ part }: { readonly part: StylePart }) {
  const Panel = PANELS[part];
  return <Panel />;
}
