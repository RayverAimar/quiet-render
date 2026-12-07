import type { Translate } from "../../../i18n/catalog";
import { describeIssue, describeWarning } from "../../../i18n/describe";
import messages from "../messages";
import type { RowProblem } from "./analyze";

export function describeProblem(t: Translate, problem: RowProblem): string {
  switch (problem.code) {
    case "empty":
      return t(messages.keys.problemEmpty);
    case "too_long":
      return t(messages.keys.problemTooLong);
    case "duplicate":
      return t(messages.keys.problemDuplicate, { row: problem.of });
    case "issue":
      return describeIssue(t, problem.issue);
    case "danger":
      return describeWarning(t, problem.warning);
  }
}

/** Row numbers for a sentence, the first `max` of them and "…" when there are more. */
export function rowList(numbers: readonly number[], max: number): string {
  const listed = numbers.slice(0, max).join(", ");
  return numbers.length > max ? `${listed}…` : listed;
}
