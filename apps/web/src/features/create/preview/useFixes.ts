import type { CheckReport } from "@quiet-render/check";
import { fixActions } from "../../../design/fixActions";
import { useT } from "../../../i18n/locale";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";

export interface OneTapFix {
  readonly key: string;
  readonly label: string;
  readonly run: () => void;
}

export function useFixes(report: CheckReport): readonly OneTapFix[] {
  const t = useT();
  const { apply, output, design } = useEditor();
  const { qr } = useSession();
  return fixActions(t, report.verdict, { design, output }, qr.info).map(
    ({ key, label, recipe }) => ({
      key,
      label,
      run: () => apply(recipe),
    }),
  );
}
