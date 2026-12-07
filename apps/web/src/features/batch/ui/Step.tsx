import { type ReactNode, useId } from "react";

interface StepProps {
  readonly title: string;
  readonly area: string;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}

/** One numbered stage of the batch, as a titled card. */
export function Step({ title, area, aside, children }: StepProps) {
  const id = useId();
  return (
    <section className={`batch-step batch-step--${area}`} aria-labelledby={id}>
      <header className="batch-step__head">
        <h2 id={id} className="batch-step__title">
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
