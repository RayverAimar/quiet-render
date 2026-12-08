export const APP_NAME = "Quiet Render";

/** A finder pattern, softened: the one shape every QR code has, with its pupil in the accent tint. */
export function Mark({ size = 24 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="22" height="22" rx="7" fill="currentColor" />
      <rect x="7" y="7" width="10" height="10" rx="3.5" fill="var(--accent-soft)" />
    </svg>
  );
}
