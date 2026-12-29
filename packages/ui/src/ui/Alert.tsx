import type { ReactNode } from "react";
import { CircleCheck } from "lucide-react";

/** Tone → colours, icon and live-region role. A new tone = one entry (+ its tokens in both themes). */
const tones = {
  success: {
    className: "border-success/40 bg-success-bg text-success",
    Icon: CircleCheck,
    role: "status",
  },
} as const;

/** A short inline message box (e.g. "Link copied to clipboard"). */
export function Alert({
  tone,
  children,
}: {
  tone: keyof typeof tones;
  children: ReactNode;
}) {
  const { className, Icon, role } = tones[tone];
  return (
    <p
      role={role}
      className={`m-0 flex items-center gap-2 rounded border px-3 py-2 text-sm font-bold ${className}`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </p>
  );
}
