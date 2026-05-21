import clsx from 'clsx';

export default function Spinner({ size = 24, className }) {
  return (
    <svg
      className={clsx('animate-spin text-primary-600', className)}
      style={{ width: size, height: size }}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        cx="12" cy="12" r="10"
        stroke="currentColor" strokeOpacity="0.25" strokeWidth="4"
      />
      <path
        d="M22 12a10 10 0 0 1-10 10"
        stroke="currentColor" strokeWidth="4" strokeLinecap="round"
      />
    </svg>
  );
}

export function FullPageSpinner() {
  return (
    <div className="w-full py-20 grid place-items-center">
      <Spinner size={32} />
    </div>
  );
}

export function InlineSpinner({ size = 14, className }) {
  return <Spinner size={size} className={className} />;
}
