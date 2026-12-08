import type { ReactNode } from "react";
import "./style.css";

interface SectionProps {
  readonly title: string;
  readonly children: ReactNode;
}

export function Section({ title, children }: SectionProps) {
  return (
    <section className="style-section">
      <h3 className="style-section__title">{title}</h3>
      {children}
    </section>
  );
}
