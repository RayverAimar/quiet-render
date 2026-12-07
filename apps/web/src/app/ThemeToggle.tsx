import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { Icon } from "../ui/Icon";
import { Tooltip } from "../ui/Tooltip";
import { useTheme } from "./theme";
import "./ThemeToggle.css";

export function ThemeToggle() {
  const t = useT();
  const { theme, toggle } = useTheme();
  const label = t(theme === "dark" ? app.keys.useLightTheme : app.keys.useDarkTheme);
  return (
    <Tooltip label={label} align="end">
      <button
        type="button"
        className="ui-icon-button theme-toggle"
        data-theme-now={theme}
        aria-label={label}
        onClick={toggle}
      >
        <Icon name="sun" className="theme-toggle__icon theme-toggle__icon--sun" />
        <Icon name="moon" className="theme-toggle__icon theme-toggle__icon--moon" />
      </button>
    </Tooltip>
  );
}
