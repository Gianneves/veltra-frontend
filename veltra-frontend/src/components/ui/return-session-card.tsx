import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReturnSessionFollowUp {
  question: string;
  conversationId: string;
}

export function ReturnSessionCard({
  question,
  conversationId,
  className,
}: ReturnSessionFollowUp & { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-primary/20 bg-primary/5 px-4 py-3",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <MessageCircleQuestion
          size={16}
          className="mt-0.5 shrink-0 text-primary"
        />
        <div className="min-w-0">
          <p className="font-geist text-xs leading-relaxed text-on-surface">
            {question}
          </p>
          <Link
            href={`/coach/chat?conversationId=${encodeURIComponent(conversationId)}`}
            className="mt-3 inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-bold tracking-[0.05em] text-on-primary shadow-sm transition-all duration-200 hover:brightness-110"
          >
            Responder ao coach
          </Link>
        </div>
      </div>
    </div>
  );
}
