/**
 * Lucide icon with the design-system defaults (size 18, stroke 1.75).
 * Decorative by default (`aria-hidden`); pass `label` to make it meaningful.
 *
 * @param {{ as: import('react').ComponentType<any>, size?: number, label?: string, className?: string }} props
 */
export default function Icon({ as: Component, size = 18, label, className, ...rest }) {
  if (!Component) return null;
  return (
    <Component
      size={size}
      strokeWidth={1.75}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable="false"
      {...rest}
    />
  );
}
