import { detectPaymentPayload } from "../safety/payment";
import { type Issue, issue, type Warning } from "./codes";
import type { Findings } from "./text";

export interface BuildResult {
  readonly payload: string;
  readonly warnings: Warning[];
}

export interface ContentCodec<T extends string, I> {
  readonly type: T;
  validate(input: I): Issue[];
  build(input: I): BuildResult;
  parse(payload: string): I | null;
}

interface Compiled extends Findings {
  payload: string;
}

export class PayloadInputError extends Error {
  readonly issues: readonly Issue[];

  constructor(issues: readonly Issue[]) {
    super(`Invalid payload input: ${issues.map((i) => `${i.field}:${i.code}`).join(", ")}`);
    this.name = "PayloadInputError";
    this.issues = issues;
  }
}

function guarded(compiled: Compiled): Compiled {
  if (compiled.issues.length === 0 && detectPaymentPayload(compiled.payload).isPayment) {
    compiled.issues.push(issue("payload", "payment_payload_refused"));
  }
  return compiled;
}

export function defineCodec<T extends string, I>(
  type: T,
  compile: (input: I) => Compiled,
  parse: (payload: string) => I | null,
): ContentCodec<T, I> {
  return {
    type,
    validate: (input) => guarded(compile(input)).issues,
    build(input) {
      const { payload, issues, warnings } = guarded(compile(input));
      if (issues.length > 0) throw new PayloadInputError(issues);
      return { payload, warnings };
    },
    parse,
  };
}
