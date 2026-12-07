/** A filled 24 × 24 picture of a shape, from `glyphs.ts`. */
export function ShapeGlyph({ d }: { readonly d: string }) {
  return (
    <svg
      width={28}
      height={28}
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  );
}
