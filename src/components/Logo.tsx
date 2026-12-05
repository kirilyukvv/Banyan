import { useId } from "react";

/**
 * The Banyan mark: a domed canopy split by branches, a trunk on the ground
 * and two aerial roots, the sign of a banyan. It takes the text color.
 */
export function Logo({ className }: { className?: string }) {
  const mask = useId();
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <mask id={mask}>
        <rect width="32" height="32" fill="white" />
        <path
          d="M16 15.5 8 4m8 11.5L24 4m-8 11.5L1 9m15 6.5L31 9"
          stroke="black"
          strokeWidth="1.5"
        />
      </mask>
      <path d="M3 15a13 13 0 0 1 26 0z" mask={`url(#${mask})`} />
      <path d="M14 14h4v11.5h5a1 1 0 0 1 0 2H9a1 1 0 0 1 0-2h5zM6.5 14H8v9H6.5zM24 14h1.5v9H24z" />
    </svg>
  );
}
