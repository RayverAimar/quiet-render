import { type ReactNode, useId } from "react";

export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="about__section" aria-labelledby={id}>
      <h2 id={id} className="about__heading">
        {title}
      </h2>
      <div className="about__body">{children}</div>
    </section>
  );
}
