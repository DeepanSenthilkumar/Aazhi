/**
 * Brand mark — the official Aazhi logo (Tamil "ஆழி" with wave, moon and boat).
 * Assets are derived from the supplied artwork by scripts/make-logo-assets.mjs:
 *   mark = lettering + wave crop (pairs with the HTML wordmark in header/footer)
 *   full = complete lockup incl. "AAZHI EXPORT AND IMPORTS" (dark surfaces)
 */
export default function Logo({ size = 44, variant = 'mark', ...rest }) {
  const full = variant === 'full';
  return (
    <img
      className={`brand-mark ${full ? 'brand-mark--full' : ''}`}
      src={full ? '/images/brand/aazhi-logo-transparent.png' : '/images/brand/aazhi-mark-transparent.png'}
      alt="Aazhi Export and Imports"
      style={{ height: size }}
      loading="eager"
      decoding="async"
      {...rest}
    />
  );
}