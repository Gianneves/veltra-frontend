import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";

export function OrientationAlert({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-primary/20 bg-primary/5 px-4 py-3",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <HeartPulse size={16} className="mt-0.5 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="font-sora text-sm font-semibold text-on-surface">
            Dor ou desconforto?
          </p>
          <p className="mt-1 font-geist text-xs text-on-surface-variant">
            Se sentir dor ou desconforto, pare e não force. Avise o coach antes
            de continuar o treino.
          </p>
          <Link
            href="/coach/chat?report=discomfort"
            className="mt-3 inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-bold tracking-[0.05em] text-on-primary shadow-sm transition-all duration-200 hover:brightness-110"
          >
            Relatar ao coach
          </Link>
        </div>
      </div>
    </div>
  );
}
