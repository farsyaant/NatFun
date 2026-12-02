interface IconProps {
  className?: string;
}

export function BrandMark({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 24C6 13.8 13.2 6.8 24.2 6.8C24.2 17.8 17.2 24.5 6 24Z"
        className="fill-coastal-100 stroke-coastal-600"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M6 24C11.2 18.8 15.8 14.5 21.2 9.8"
        className="stroke-coastal-600"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle
        cx="22.5"
        cy="22"
        r="4"
        className="fill-blossom-300 stroke-bark-700"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function FloraIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 13C3 7.5 6.8 3.2 13 3C13 9.2 8.7 13 3 13Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M3 13L10 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function FaunaIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.2 12.8C4.3 12.8 3.8 11.9 4.3 11.1C4.9 10.1 6.2 8.8 8 8.8C9.8 8.8 11.1 10.1 11.7 11.1C12.2 11.9 11.7 12.8 10.8 12.8H5.2Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="4.2" cy="6.8" r="1.15" fill="currentColor" />
      <circle cx="6.7" cy="4.8" r="1.15" fill="currentColor" />
      <circle cx="9.3" cy="4.8" r="1.15" fill="currentColor" />
      <circle cx="11.8" cy="6.8" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function HeartIcon({
  filled = false,
  className = "h-4 w-4",
}: IconProps & { filled?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill={filled ? "currentColor" : "none"} className={className} aria-hidden="true">
      <path
        d="M10 16.5S3.5 12.2 3.5 7.4C3.5 5.2 5.2 3.6 7.2 3.6C8.5 3.6 9.5 4.3 10 5.3C10.5 4.3 11.5 3.6 12.8 3.6C14.8 3.6 16.5 5.2 16.5 7.4C16.5 12.2 10 16.5 10 16.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UserIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <circle cx="10" cy="6.5" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4.2 16.2C4.8 13.5 7.1 12 10 12C12.9 12 15.2 13.5 15.8 16.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChatIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 5.5C4 4.7 4.7 4 5.5 4H14.5C15.3 4 16 4.7 16 5.5V12C16 12.8 15.3 13.5 14.5 13.5H8.2L5 16.2V13.5H5.5C4.7 13.5 4 12.8 4 12V5.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PaperclipIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M11.5 7.2L6.8 11.9C5.8 12.9 4.2 12.9 3.2 11.9C2.2 10.9 2.2 9.3 3.2 8.3L8.4 3.1C9.1 2.4 10.2 2.4 10.9 3.1C11.6 3.8 11.6 4.9 10.9 5.6L5.8 10.7C5.4 11.1 4.8 11.1 4.4 10.7C4 10.3 4 9.7 4.4 9.3L8.9 4.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MenuIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.5 5.5H16.5M3.5 10H16.5M3.5 14.5H16.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CloseIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 5L15 15M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FilterIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.5 5H16.5L11.5 11V15.5L8.5 14V11L3.5 5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronDownIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 6L8 10L12 6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ImageOffIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4 16L8.5 11.5L12 15L15 12L20 17"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
