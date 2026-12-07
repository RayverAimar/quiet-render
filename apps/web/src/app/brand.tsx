export const APP_NAME = "Quiet Render";

/** A finder pattern: the one shape every QR code has, with the pupil in the accent. */
export function Mark({ size = 24 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" fillRule="evenodd" d="M2 2h20v20H2zM6 6v12h12V6z" />
      <rect x="9" y="9" width="6" height="6" fill="var(--accent)" />
    </svg>
  );
}
