// The signed mark: a ring around a check. Used wherever something is signed.
export function Seal({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={className}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M7.5 12.4l3 3 6-6.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// A printed signature block, as on a signed form: the signature over the line, then the printed
// name, role and date underneath.
export function Signature({ name, role, date, write, className }: { name: string; role: string; date: string; write?: boolean; className?: string }) {
  return (
    <div className={`sigblock ${className ?? ""}`}>
      <div className="sigblock-line">
        <span className="sigblock-x" aria-hidden="true">x</span>
        <span aria-hidden="true" key={write ? name : undefined} className={`bw-script sigblock-sig ${write ? "bw-write" : ""}`}>{name}</span>
      </div>
      <dl className="sigblock-print">
        <div><dt>Printed name</dt><dd>{name}</dd></div>
        <div><dt>Role</dt><dd>{role}</dd></div>
        <div className="max-sm:hidden"><dt>Date</dt><dd>{date}</dd></div>
      </dl>
    </div>
  );
}
