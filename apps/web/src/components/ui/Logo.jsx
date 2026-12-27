/**
 * Brand mark — the official Aazhi logo (Tamil "ஆழி" with wave, moon and boat).
 * Assets are derived from the supplied artwork by scripts/make-logo-assets.mjs:
 *   mark = lettering + wave crop (pairs with the HTML wordmark in header/footer)
 *   full = complete lockup incl. "AAZHI EXPORT AND IMPORTS" (dark surfaces)
 */
export default function Logo({ size = 44, variant = 'mark', ...rest }) {
  const full = variant === 'full';
  if (full) {
    return (
      <img
        className="brand-mark brand-mark--full"
        src="/images/brand/aazhi-logo-transparent.png"
        alt="Aazhi Export and Imports"
        style={{ height: size }}
        loading="eager"
        decoding="async"
        {...rest}
      />
    );
  }
  // Mark ships in two finishes: silver for dark headers, ink for the
  // frosted-white scrolled header (swapped purely via CSS, no re-render).
  return (
    <span className="brand-mark-pair" style={{ height: size }} {...rest}>
      <img
        className="brand-mark brand-mark--light"
        src="/images/brand/aazhi-mark-transparent.png"
        alt="Aazhi Export and Imports"
        style={{ height: size }}
        loading="eager"
        decoding="async"
      />
      <img
        className="brand-mark brand-mark--ink"
        src="/images/brand/aazhi-mark-ink.png"
        alt=""
        aria-hidden="true"
        style={{ height: size }}
        loading="eager"
        decoding="async"
      />
    </span>
  );
}