import { type ComponentType, useMemo } from "react";
import { useT } from "../../../i18n/locale";
import { Tabs } from "../../../ui";
import { style as messages } from "../messages/style";
import { AdvancedTab } from "./AdvancedTab";
import { ColorsTab } from "./ColorsTab";
import { FrameTab } from "./FrameTab";
import { LogoTab } from "./LogoTab";
import { ShapesTab } from "./ShapesTab";
import { TemplatesTab } from "./TemplatesTab";

const STYLE_TABS = ["templates", "colors", "shapes", "logo", "frame", "advanced"] as const;
export type StyleTab = (typeof STYLE_TABS)[number];

const PANELS: Readonly<Record<StyleTab, ComponentType>> = {
  templates: TemplatesTab,
  colors: ColorsTab,
  shapes: ShapesTab,
  logo: LogoTab,
  frame: FrameTab,
  advanced: AdvancedTab,
};

interface StyleTabsProps {
  readonly value: StyleTab;
  readonly onValueChange: (tab: StyleTab) => void;
}

export function StyleTabs({ value, onValueChange }: StyleTabsProps) {
  const t = useT();
  const tabs = useMemo(() => STYLE_TABS.map((id) => ({ id, label: t(messages.keys[id]) })), [t]);
  return (
    <Tabs label={t(messages.keys.tabs)} tabs={tabs} value={value} onValueChange={onValueChange}>
      {(active) => {
        const Panel = PANELS[active];
        return <Panel />;
      }}
    </Tabs>
  );
}
