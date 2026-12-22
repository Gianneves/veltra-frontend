"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useSearchParams } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, MessageSquarePlus, Send, TriangleAlert } from "lucide-react";
import { Header } from "@/components/header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import {
  getConversationMessages,
  getConversations,
  deleteAllConversations,
  streamCoachMessage,
} from "@/lib/api/coach";
import { applySessionChange, applySessionsBatch } from "@/lib/api/training";
import {
  decideGuidanceProposal,
  getGuidanceReports,
} from "@/lib/api/health-guidance";
import { cn } from "@/lib/utils";
import {
  ProposalCard,
  type ProposalCardStatus,
} from "@/components/ui/proposal-card";
import type {
  ChatMessage,
  CoachProposal,
  CoachRejection,
  GuidanceDecision,
  GuidanceDecisionValue,
  GuidanceProposal,
  ProposalSessionChanges,
} from "@/lib/api/types";

const WELCOME: ChatMessage = {
  id: "welcome",
  role: "coach",
  content:
    "Olá! Sou seu coach de corrida com IA. Posso analisar seus treinos, tirar dúvidas e negociar ajustes no seu plano. Como posso ajudar hoje?",
  timestamp: "",
};

const DISCOMFORT_DRAFT = "Quero relatar um desconforto: ";
const DISCOMFORT_SUPPORT =
  "Conte onde e quando sentiu, se foi durante ou depois do treino, se passou ou continua e o que você estava fazendo. O coach orienta com segurança, mas não faz diagnóstico nem substitui uma avaliação profissional.";

const markdownComponents: Components = {
  p: ({ children }) => (
    <p className="mb-2 leading-relaxed last:mb-0">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  h1: ({ children }) => (
    <p className="mb-2 font-sora font-semibold">{children}</p>
  ),
  h2: ({ children }) => (
    <p className="mb-2 font-sora font-semibold">{children}</p>
  ),
  h3: ({ children }) => (
    <p className="mb-2 font-sora font-semibold">{children}</p>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      className="text-primary underline"
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="rounded bg-surface-container-high px-1 py-0.5 text-xs">
      {children}
    </code>
  ),
};

function RejectionList({ rejections }: { rejections: CoachRejection[] }) {
  if (rejections.length === 0) return null;

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-error/30 bg-error-container/40 p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-error-container">
        <TriangleAlert size={14} />
        {rejections.length === 1 ? "Mudança não aplicada" : `${rejections.length} mudanças não aplicadas`}
      </p>
      {rejections.map((rejection, index) => (
        <p
          key={`${rejection.session ?? "geral"}-${rejection.code}-${index}`}
          className="font-geist text-sm text-on-surface-variant"
        >
          {rejection.message}
        </p>
      ))}
      <p className="font-geist text-xs text-on-surface-variant">
        Nada foi alterado no seu plano por essas rejeições.
      </p>
    </div>
  );
}

function isGuidanceProposal(
  proposal: CoachProposal,
): proposal is GuidanceProposal {
  return Boolean(proposal.reportId && proposal.key && proposal.kind);
}

function sessionChangesOf(
  changes: CoachProposal["changes"],
): ProposalSessionChanges | null {
  if (changes && typeof changes === "object" && "weeks" in changes) {
    return null;
  }
  return changes as ProposalSessionChanges;
}

function CoachChatContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const reportMode = searchParams.get("report") === "discomfort";
  const conversationParam = searchParams.get("conversationId");
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [input, setInput] = useState(reportMode ? DISCOMFORT_DRAFT : "");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [proposals, setProposals] = useState<Record<string, CoachProposal[]>>({});
  const [rejections, setRejections] = useState<Record<string, CoachRejection[]>>({});
  const [proposalStatus, setProposalStatus] = useState<
    Record<string, ProposalCardStatus>
  >({});
  const [guidanceDecisions, setGuidanceDecisions] = useState<
    Record<string, GuidanceDecision>
  >({});
  const [proposalErrors, setProposalErrors] = useState<Record<string, string>>({});
  const [applyingKeys, setApplyingKeys] = useState<Record<string, boolean>>({});
  const [rejectingKeys, setRejectingKeys] = useState<Record<string, boolean>>({});
  const [applyingAllId, setApplyingAllId] = useState<string | null>(null);
  const [confirmingNew, setConfirmingNew] = useState(false);
  const [clearingChat, setClearingChat] = useState(false);
  const [clearError, setClearError] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const proposalKey = (messageId: string, proposal: CoachProposal) =>
    `${messageId}:${proposal.key ?? proposal.sessionId ?? proposal.session}`;

  const decisionStatus = (
    proposal: CoachProposal,
  ): ProposalCardStatus | undefined => {
    if (!proposal.key) return undefined;
    return guidanceDecisions[proposal.key]?.decision;
  };

  const mergeDecisions = (decisions: GuidanceDecision[]) => {
    if (decisions.length === 0) return;
    setGuidanceDecisions((current) => {
      const next = { ...current };
      for (const decision of decisions) {
        next[decision.proposalKey] = decision;
      }
      return next;
    });
  };

  const loadGuidanceDecisions = async (
    id: string,
  ): Promise<GuidanceDecision[] | null> => {
    try {
      const reports = await getGuidanceReports(id);
      return reports.flatMap((report) => report.decisions ?? []);
    } catch {
      // Sem as decisões persistidas, o cartão segue com o estado local.
      return null;
    }
  };

  const refreshDecisions = async (id: string) => {
    if (!id) return;
    const decisions = await loadGuidanceDecisions(id);
    if (decisions) mergeDecisions(decisions);
  };

  const setFlag = (
    setter: Dispatch<SetStateAction<Record<string, boolean>>>,
    key: string,
    active: boolean,
  ) =>
    setter((current) => {
      const next = { ...current };
      if (active) next[key] = true;
      else delete next[key];
      return next;
    });

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const conversations = await getConversations();
        if (!active || conversations.length === 0) return;

        const selected =
          (conversationParam &&
            conversations.find((item) => item.id === conversationParam)) ||
          conversations[0];

        // Lê os relatos antes das mensagens: a primeira leitura grava a
        // pergunta do follow-up, que já vem no histórico, e hidrata as
        // decisões. Falha desta leitura não apaga as mensagens.
        const decisions = await loadGuidanceDecisions(selected.id);
        if (!active) return;
        if (decisions) mergeDecisions(decisions);

        const history = await getConversationMessages(selected.id);
        if (!active) return;

        setConversationId(selected.id);
        if (history.length > 0) {
          setMessages(history);
          const hydratedProposals: Record<string, CoachProposal[]> = {};
          const hydratedRejections: Record<string, CoachRejection[]> = {};
          for (const item of history) {
            if (item.proposals && item.proposals.length > 0) {
              hydratedProposals[item.id] = item.proposals;
            }
            if (item.rejections && item.rejections.length > 0) {
              hydratedRejections[item.id] = item.rejections;
            }
          }
          setProposals(hydratedProposals);
          setRejections(hydratedRejections);
        }
      } catch {
        // keep the welcome message
      } finally {
        if (active) setLoadingHistory(false);
      }
    }

    void loadHistory();

    return () => {
      active = false;
    };
  }, [conversationParam]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };
    const placeholderId = `coach-${Date.now()}`;

    setMessages((current) => [
      ...current.filter((message) => message.id !== "welcome"),
      userMessage,
      {
        id: placeholderId,
        role: "coach",
        content: "",
        timestamp: "",
      },
    ]);
    setInput("");
    setSending(true);

    const updatePlaceholder = (update: (message: ChatMessage) => ChatMessage) =>
      setMessages((current) =>
        current.map((message) =>
          message.id === placeholderId ? update(message) : message,
        ),
      );

    const failPlaceholder = () =>
      updatePlaceholder(() => ({
        id: placeholderId,
        role: "coach",
        content:
          "Desculpe, não consegui processar sua mensagem. Tente novamente.",
        timestamp: new Date().toISOString(),
      }));

    try {
      await streamCoachMessage(text, conversationId, {
        onToken: (token) =>
          updatePlaceholder((message) => ({
            ...message,
            content: message.content + token,
          })),
        onDone: (result) => {
          setConversationId(result.conversationId);
          updatePlaceholder(() => result.message);
          if (result.proposals.length > 0) {
            setProposals((current) => ({
              ...current,
              [result.message.id]: result.proposals,
            }));
          }
          if (result.rejections.length > 0) {
            setRejections((current) => ({
              ...current,
              [result.message.id]: result.rejections,
            }));
          }
        },
        onError: failPlaceholder,
      });
    } catch {
      failPlaceholder();
    } finally {
      setSending(false);
    }
  };

  const handleGuidanceDecision = async (
    messageId: string,
    proposal: GuidanceProposal,
    decision: GuidanceDecisionValue,
    reason?: string,
  ) => {
    const key = proposalKey(messageId, proposal);
    const flagSetter = decision === "rejected" ? setRejectingKeys : setApplyingKeys;
    setFlag(flagSetter, key, true);

    const result = await decideGuidanceProposal(
      proposal.reportId,
      proposal.key,
      decision,
      reason,
    );

    if ("decisions" in result) {
      mergeDecisions(result.decisions);
      setProposalErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    } else {
      setProposalStatus((current) => ({ ...current, [key]: "error" }));
      setProposalErrors((current) => ({
        ...current,
        [key]:
          result.message ??
          "Não foi possível registrar a decisão. Tente novamente.",
      }));
      // A chave já decidida em outra aba ou sessão: relê as decisões para o
      // card mostrar o estado persistido em vez de oferecer a ação de novo.
      if (result.code === "PROPOSAL_DECIDED") {
        await refreshDecisions(conversationId ?? "");
      }
    }

    setFlag(flagSetter, key, false);
  };

  const handleApply = async (messageId: string, proposal: CoachProposal) => {
    const key = proposalKey(messageId, proposal);
    const changes = sessionChangesOf(proposal.changes);
    if (!proposal.planId || !proposal.sessionId || !changes) return;
    setApplyingKeys((current) => ({ ...current, [key]: true }));

    const result = await applySessionChange(
      proposal.planId,
      proposal.sessionId,
      changes,
    );

    setProposalStatus((current) => ({
      ...current,
      [key]: result.ok ? "applied" : "error",
    }));
    if (!result.ok && result.message) {
      setProposalErrors((current) => ({ ...current, [key]: result.message as string }));
    }
    setApplyingKeys((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleApplyAll = async (messageId: string) => {
    const items = (proposals[messageId] ?? []).filter(
      (proposal) =>
        !isGuidanceProposal(proposal) &&
        Boolean(proposal.planId) &&
        Boolean(proposal.sessionId) &&
        sessionChangesOf(proposal.changes) !== null &&
        proposalStatus[proposalKey(messageId, proposal)] !== "applied" &&
        proposalStatus[proposalKey(messageId, proposal)] !== "discarded",
    );
    if (items.length === 0) return;

    // Um único item: aplica direto (PUT individual).
    if (items.length === 1) {
      setApplyingAllId(messageId);
      await handleApply(messageId, items[0]);
      setApplyingAllId(null);
      return;
    }

    setApplyingAllId(messageId);
    // Lote atômico por plano: aplica tudo de uma vez ou rejeita tudo,
    // evitando dias duplicados por aplicação parcial.
    const byPlan = new Map<string, CoachProposal[]>();
    for (const proposal of items) {
      const planId = proposal.planId as string;
      const list = byPlan.get(planId) ?? [];
      list.push(proposal);
      byPlan.set(planId, list);
    }

    for (const [planId, group] of byPlan) {
      const result = await applySessionsBatch(
        planId,
        group.map((proposal) => ({
          sessionId: proposal.sessionId as string,
          ...(sessionChangesOf(proposal.changes) as ProposalSessionChanges),
        })),
      );
      setProposalStatus((current) => {
        const next = { ...current };
        for (const proposal of group) {
          next[proposalKey(messageId, proposal)] = result.ok
            ? "applied"
            : "error";
        }
        return next;
      });
      if (!result.ok && result.message) {
        setProposalErrors((current) => {
          const next = { ...current };
          for (const proposal of group) {
            next[proposalKey(messageId, proposal)] =
              result.message as string;
          }
          return next;
        });
      }
    }
    setApplyingAllId(null);
  };

  const handleDiscard = (messageId: string, proposal: CoachProposal) => {
    setProposalStatus((current) => ({
      ...current,
      [proposalKey(messageId, proposal)]: "discarded",
    }));
  };

  const resetChat = () => {
    setConversationId(undefined);
    setMessages([WELCOME]);
    setProposals({});
    setRejections({});
    setProposalStatus({});
    setGuidanceDecisions({});
    setProposalErrors({});
    setInput("");
  };

  const hasHistory =
    conversationId !== undefined ||
    messages.some((message) => message.id !== "welcome");

  const handleNewConversation = () => {
    // Nada para apagar: só garante o estado zerado, sem confirmação.
    if (!hasHistory || sending || clearingChat) {
      if (!hasHistory) resetChat();
      return;
    }
    setClearError(false);
    setConfirmingNew(true);
  };

  const handleConfirmNewConversation = async () => {
    setClearingChat(true);
    setClearError(false);
    const ok = await deleteAllConversations();
    setClearingChat(false);
    if (!ok) {
      setClearError(true);
      return;
    }
    resetChat();
    setConfirmingNew(false);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4">
        <Header
          title="Coach de Corrida"
          subtitle="Converse com sua inteligência artificial"
        />
        <AlertDialog open={confirmingNew} onOpenChange={setConfirmingNew}>
          <Button
            size="sm"
            variant="outline"
            onClick={handleNewConversation}
            disabled={sending || clearingChat}
            className="mt-1 shrink-0"
          >
            <MessageSquarePlus size={14} />
            Nova conversa
          </Button>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Começar nova conversa?</AlertDialogTitle>
              <AlertDialogDescription>
                Isso apaga todo o histórico do chat com o coach e a tela
                volta zerada. As mudanças já aplicadas ao seu plano de
                treino são mantidas — só a conversa é excluída. Essa ação
                não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {clearError && (
              <p className="font-geist text-sm text-error">
                Não foi possível apagar o histórico. Tente novamente.
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={clearingChat}>
                Manter conversa
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={clearingChat}
                onClick={(event) => {
                  event.preventDefault();
                  void handleConfirmNewConversation();
                }}
              >
                {clearingChat ? "Apagando..." : "Apagar e começar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div className="mb-4 flex-1 space-y-4 overflow-y-auto px-1">
        {loadingHistory && (
          <div className="flex justify-center py-4">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex gap-3",
              message.role === "user" && "flex-row-reverse",
            )}
          >
            <img
              src={
                message.role === "coach"
                  ? "/images/avatar-coach.svg"
                  : (user?.avatarUrl ?? "/images/veltra-icon-light-bg.svg")
              }
              alt={message.role === "coach" ? "Coach" : "Você"}
              className={cn(
                "h-8 w-8 shrink-0 rounded-full",
                message.role === "user" &&
                  !user?.avatarUrl &&
                  "bg-surface-container-highest p-1",
                message.role === "user" && user?.avatarUrl && "object-cover",
              )}
            />

            <div
              className={cn(
                "max-w-[70%] rounded-lg px-4 py-3",
                message.role === "user"
                  ? "rounded-br-sm bg-primary text-on-primary"
                  : "rounded-bl-sm bg-surface-container text-on-surface",
              )}
            >
              {message.role === "coach" && !message.content && sending ? (
                <span className="flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0.1s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0.2s]" />
                </span>
              ) : message.role === "coach" ? (
                <div className="font-geist text-sm">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={markdownComponents}
                  >
                    {message.content}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="whitespace-pre-wrap font-geist text-sm leading-relaxed">
                  {message.content}
                </p>
              )}

              {rejections[message.id] && (
                <RejectionList rejections={rejections[message.id]} />
              )}

              {proposals[message.id] && proposals[message.id].length > 0 && (
                <div className="mt-3 space-y-3">
                  {proposals[message.id].map((proposal) => {
                    const key = proposalKey(message.id, proposal);
                    const guidance = isGuidanceProposal(proposal)
                      ? proposal
                      : null;
                    const persisted = proposal.key
                      ? guidanceDecisions[proposal.key]
                      : undefined;
                    const status =
                      decisionStatus(proposal) ?? proposalStatus[key];
                    const rejectedReason =
                      persisted?.decision === "rejected"
                        ? persisted.reason.athlete ||
                          persisted.reason.proposal
                        : proposal.reason;
                    return (
                      <ProposalCard
                        key={proposal.key ?? proposal.sessionId ?? proposal.session}
                        kind={proposal.kind}
                        before={proposal.before}
                        changes={proposal.changes}
                        reason={rejectedReason}
                        status={status}
                        errorMessage={proposalErrors[key]}
                        applying={applyingKeys[key] === true}
                        rejecting={rejectingKeys[key] === true}
                        onApply={() =>
                          void (guidance
                            ? handleGuidanceDecision(
                                message.id,
                                guidance,
                                "applied",
                              )
                            : handleApply(message.id, proposal))
                        }
                        onDiscard={
                          guidance
                            ? undefined
                            : () => handleDiscard(message.id, proposal)
                        }
                        onReject={
                          guidance
                            ? (reason) =>
                                void handleGuidanceDecision(
                                  message.id,
                                  guidance,
                                  "rejected",
                                  reason,
                                )
                            : undefined
                        }
                      />
                    );
                  })}
                  {(() => {
                    const items = proposals[message.id];
                    if (items.some(isGuidanceProposal)) return null;
                    const applied = items.filter(
                      (proposal) =>
                        proposalStatus[proposalKey(message.id, proposal)] ===
                        "applied",
                    ).length;
                    const pending = items.some(
                      (proposal) =>
                        !proposalStatus[proposalKey(message.id, proposal)],
                    );
                    if (items.length > 1 && !pending) {
                      const failed = items.length - applied;
                      return (
                        <p className="font-geist text-xs text-on-surface-variant">
                          {failed === 0
                            ? `Todas as ${items.length} mudanças foram aplicadas ao seu plano de uma vez. Recarregue a página do plano para ver a semana atualizada.`
                            : `${applied} de ${items.length} mudanças aplicadas${failed > 0 ? `, ${failed} falharam` : ""}. Nada foi alterado pelas que falharam.`}
                        </p>
                      );
                    }
                    if (items.length > 1 && pending) {
                      return (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleApplyAll(message.id)}
                          loading={applyingAllId === message.id}
                        >
                          <Check size={14} />
                          Aplicar todas
                        </Button>
                      );
                    }
                    return null;
                  })()}
                </div>
              )}

              {message.timestamp && (
                <p
                  className={cn(
                    "mt-1.5 text-xs",
                    message.role === "user"
                      ? "text-on-primary/70"
                      : "text-on-surface-variant",
                  )}
                >
                  {new Date(message.timestamp).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      <div className="space-y-2">
        {reportMode && (
          <p className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 font-geist text-xs leading-relaxed text-on-surface-variant">
            {DISCOMFORT_SUPPORT}
          </p>
        )}
        <div className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Pergunte sobre seus treinos..."
            disabled={sending}
            autoFocus={reportMode}
            className="flex-1 rounded-md border border-surface-container-highest bg-surface-container-lowest px-4 py-2.5 font-geist text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          />
          <Button
            size="md"
            onClick={() => void handleSend()}
            disabled={!input.trim()}
            loading={sending}
          >
            <Send size={16} />
            Enviar
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function CoachChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      }
    >
      <CoachChatContent />
    </Suspense>
  );
}
