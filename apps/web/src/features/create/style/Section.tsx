import type { ReactNode } from "react";

interface SectionProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** A titled group of controls inside a style tab. */
export function Section({ title, children }: SectionProps) {
  return (
    <section className="style-section">
      <h3 className="style-section__title">{title}</h3>
      {children}
    </section>
  );
}
