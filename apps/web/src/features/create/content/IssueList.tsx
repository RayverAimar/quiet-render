import type { Issue } from "@quiet-render/payloads";
import { describeIssue } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { Notice, NoticeList } from "../../../ui";

export function IssueList({ issues }: { readonly issues: readonly Issue[] }) {
  const t = useT();
  if (issues.length === 0) return null;
  return (
    <NoticeList>
      {issues.map((issue) => (
        <li key={`${issue.field}:${issue.code}`}>
          <Notice tone="danger">{describeIssue(t, issue)}</Notice>
        </li>
      ))}
    </NoticeList>
  );
}
