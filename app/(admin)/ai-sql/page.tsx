"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import api from "@/lib/axios";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { useSubscription } from "@/hooks/use-subscription";
import { FeatureModule } from "@/lib/enums/feature-module";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";
import { ResultChart } from "@/components/ai-sql/result-chart";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import { Sparkles, Clock, Zap, Brain } from "lucide-react";

// ─── Coming Soon ─────────────────────────────────────────────────────────────

function ComingSoon() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4">
      {/* Glow ring behind icon */}
      <div className="relative mb-8">
        <div className="absolute inset-0 rounded-full bg-indigo-500/20 dark:bg-indigo-500/10 blur-2xl scale-150" />
        <div className="relative flex items-center justify-center w-24 h-24 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30">
          <Brain className="w-12 h-12 text-indigo-600 dark:text-indigo-400" />
        </div>
      </div>

      {/* Badge */}
      <div className="flex items-center gap-1.5 px-3 py-1 mb-5 rounded-full bg-indigo-100 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30">
        <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tracking-wide uppercase">
          AI Feature
        </span>
      </div>

      {/* Heading */}
      <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-foreground text-center mb-3">
        Coming Soon
      </h1>
      <p className="text-base text-gray-500 dark:text-muted-foreground text-center max-w-md mb-10">
        AI Assistant
      </p>

      {/* Feature highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-xl mb-10">
        {[
          {
            icon: (
              <Brain className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
            ),
            title: "Natural Language",
            desc: "Ask questions in plain English",
          },
          {
            icon: (
              <Zap className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            ),
            title: "Instant Insights",
            desc: "Get answers in seconds",
          },
          {
            icon: (
              <Clock className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
            ),
            title: "Save Time",
            desc: "No SQL expertise needed",
          },
        ].map((item) => (
          <div
            key={item.title}
            className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border bg-card text-center"
          >
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-muted/50">
              {item.icon}
            </div>
            <p className="text-sm font-semibold text-foreground">
              {item.title}
            </p>
            <p className="text-xs text-muted-foreground">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* Footer note */}
      <p className="text-xs text-muted-foreground text-center">
        This feature is currently under development. Stay tuned for updates!
      </p>
    </div>
  );
}

// ─── Full AI Assistant UI ─────────────────────────────────────────────────────

function AiAssistantUI() {
  const { formatDate, formatDateTime } = usePreferences();

  const [question, setQuestion] = useState("");
  const [askedQuestion, setAskedQuestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [sql, setSql] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const { subscription, loading: subscriptionLoading } = useSubscription();
  const { getLimit, loading: limitsLoading } = useFeatureLimits();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);
  const [aiAssistantLimit, setAiAssistantLimit] = useState<number | null>(null);
  const [isAiAssistantRestricted, setIsAiAssistantRestricted] = useState(false);

  useEffect(() => {
    const checkAiAssistantAccess = async () => {
      if (subscriptionLoading || limitsLoading) return;
      if (!isSubscriptionActive(subscription)) {
        setIsAiAssistantRestricted(true);
        return;
      }
      const limit = await getLimit(FeatureModule.AI_ASSISTANT);
      setAiAssistantLimit(limit);
      if (limit !== null && limit > 0) {
        setIsAiAssistantRestricted(true);
      } else {
        setIsAiAssistantRestricted(false);
      }
    };
    checkAiAssistantAccess();
  }, [subscription, subscriptionLoading, limitsLoading, getLimit]);

  const convertDecimal = (val: any): string | null => {
    if (
      val &&
      typeof val === "object" &&
      "s" in val &&
      "e" in val &&
      "d" in val
    ) {
      try {
        if (typeof val.toString === "function") return val.toString();
        let digitsStr = "";
        if (Array.isArray(val.d)) {
          digitsStr = val.d.map((digit: any) => String(digit)).join("");
        } else {
          digitsStr = String(val.d || "0");
        }
        const sign = val.s === -1 ? "-" : "";
        const exponent = Number(val.e) || 0;
        if (exponent < 0) {
          const absExp = Math.abs(exponent);
          if (digitsStr.length <= absExp) {
            const zeros = "0".repeat(absExp - digitsStr.length + 1);
            return `${sign}0.${zeros}${digitsStr}`;
          } else {
            const pointPos = digitsStr.length + exponent;
            return `${sign}${digitsStr.slice(0, pointPos)}.${digitsStr.slice(pointPos)}`;
          }
        } else {
          return `${sign}${digitsStr}`;
        }
      } catch (e) {
        return String(val);
      }
    }
    return null;
  };

  const humanizeColumn = (name: string): string => {
    if (!name) return "";
    return name
      .replace(/_/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();
  };

  const asFiniteNumber = (value: any): number | null => {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value === "bigint") return Number(value);
    if (typeof value === "string") {
      const trimmed = value.trim().replace(/n$/, "");
      if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
      const n = Number(trimmed);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  };

  const formatCellValue = (value: any): string => {
    if (value === null || value === undefined) return "";
    const decimalStr = convertDecimal(value);
    if (decimalStr !== null) return decimalStr;
    if (value instanceof Date) {
      const hasTime =
        value.getHours() !== 0 ||
        value.getMinutes() !== 0 ||
        value.getSeconds() !== 0 ||
        value.getMilliseconds() !== 0;
      return hasTime ? formatDateTime(value) : formatDate(value);
    }
    if (typeof value === "string" && value.length > 0) {
      const looksLikeDate =
        /^\d{4}-\d{2}-\d{2}/.test(value) ||
        /^\d{4}\/\d{2}\/\d{2}/.test(value) ||
        /^\d{2}\/\d{2}\/\d{4}/.test(value);
      if (looksLikeDate) {
        try {
          const date = new Date(value);
          if (!isNaN(date.getTime())) {
            const hasTimeComponent =
              value.includes("T") || /\d{2}:\d{2}:\d{2}/.test(value);
            if (hasTimeComponent) {
              const timeMatch = value.match(/T(\d{2}):(\d{2}):(\d{2})/);
              if (timeMatch) {
                const hours = parseInt(timeMatch[1], 10);
                const minutes = parseInt(timeMatch[2], 10);
                const seconds = parseInt(timeMatch[3], 10);
                if (hours === 0 && minutes === 0 && seconds === 0) {
                  const millisMatch = value.match(/\.(\d+)/);
                  if (
                    !millisMatch ||
                    millisMatch[1] === "000" ||
                    millisMatch[1] === "0"
                  )
                    return formatDate(value);
                }
              }
              return formatDateTime(value);
            } else {
              return formatDate(value);
            }
          }
        } catch (e) {}
      }
    }
    if (Array.isArray(value)) {
      if (value.length === 0) return "[]";
      if (
        value.some(
          (item) =>
            typeof item === "object" &&
            item !== null &&
            !(item instanceof Date),
        )
      ) {
        try {
          return JSON.stringify(value, null, 2);
        } catch (e) {
          return value.map((item) => formatCellValue(item)).join(", ");
        }
      }
      return value.map((item) => formatCellValue(item)).join(", ");
    }
    if (typeof value === "object" && value !== null) {
      if (
        value.constructor === Object ||
        Object.getPrototypeOf(value) === null
      ) {
        try {
          const jsonStr = JSON.stringify(value, null, 2);
          if (jsonStr !== "{}" && jsonStr !== "null") return jsonStr;
        } catch (e) {}
      }
      if (value.toString && value.toString() !== "[object Object]")
        return value.toString();
      try {
        return JSON.stringify(value, null, 2);
      } catch (e) {
        return "[Complex Object]";
      }
    }
    return String(value);
  };

  const estimatedColumnWidths: number[] = columns.map((col) => {
    const sample = rows.slice(0, 100);
    const maxLen = Math.max(
      col.length,
      ...sample.map((r) => formatCellValue(r?.[col]).length),
    );
    return Math.max(120, Math.min(420, Math.floor(maxLen * 7.5)));
  });

  const onAsk = async () => {
    if (isAiAssistantRestricted) {
      setIsPlanWarningOpen(true);
      return;
    }
    const submittedQuestion = question.trim();
    setAskedQuestion(submittedQuestion);
    setHasSearched(true);
    setError(null);
    setLoading(true);
    setRows([]);
    setColumns([]);
    setSql(null);
    try {
      const res = await api.post("/api/ai-sql/query", {
        question: submittedQuestion,
      });
      const data = res.data;
      if (data?.success) {
        setRows(data.data.rows || []);
        setColumns(data.data.columns || []);
        setSql(data.data.sql || null);
        setQuestion("");
        setTimeout(() => {
          const textarea = document.querySelector(
            "textarea",
          ) as HTMLTextAreaElement;
          if (textarea) {
            textarea.style.height = "auto";
            textarea.style.height = "48px";
          }
        }, 0);
      } else {
        setError(data?.error || "Failed to get results.");
      }
    } catch (e: any) {
      const apiError = e?.response?.data?.error;
      if (apiError) {
        setError(apiError);
      } else {
        const status = e?.response?.status;
        if (status === 503) {
          setError(
            "The AI assistant is temporarily unavailable. Please try again later.",
          );
        } else if (status === 500 || e?.errorType === "server") {
          setError("Something went wrong. Please try again later.");
        } else {
          setError(
            "I couldn't process your request. Please try again or rephrase your question.",
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const hasResults = rows && rows.length > 0;
  const mascotSrc = loading
    ? "/daai_thinking.gif"
    : hasSearched && hasResults
      ? "/daai_action.png"
      : "/daai.gif";

  return (
    <div className="flex flex-col h-full w-full relative">
      <div className="px-4 py-3 flex-shrink-0 flex flex-col items-center gap-2">
        <img
          src={mascotSrc}
          alt="DuctArchitect AI mascot"
          className="h-32 md:h-40 w-auto select-none pointer-events-none"
          draggable={false}
        />
        <h1 className="text-xl md:text-2xl font-semibold tracking-tight">
          Duct Architect - AI
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 min-h-0">
        <div className="w-full">
          {hasSearched && askedQuestion && (
            <div className="mb-3 rounded-lg border bg-blue-50 border-blue-100 dark:bg-blue-950/30 dark:border-blue-900/60 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300 mb-1">
                You asked
              </div>
              <div className="text-sm md:text-base text-gray-800 dark:text-gray-100 whitespace-pre-wrap">
                {askedQuestion}
              </div>
            </div>
          )}
          {!hasSearched ? (
            <div className="flex items-center justify-center h-full min-h-[400px]">
              <div className="text-center space-y-2">
                <div className="text-sm text-gray-500">
                  Enter your question below and click "Ask" to get started.
                </div>
              </div>
            </div>
          ) : !hasResults ? (
            <div className="flex items-center justify-center h-full min-h-[400px]">
              <div className="text-center">
                <div className="text-lg text-gray-500">
                  {loading ? "Thinking…" : "No results found."}
                </div>
                {error && (
                  <div className="text-red-600 text-sm mt-2">{error}</div>
                )}
              </div>
            </div>
          ) : rows.length === 1 && columns.length === 1 ? (
            (() => {
              const col = columns[0];
              const raw = rows[0]?.[col];
              const num = asFiniteNumber(raw);
              const display =
                num !== null
                  ? num.toLocaleString()
                  : formatCellValue(raw) || "—";
              return (
                <div className="bg-card text-card-foreground border rounded-lg p-8 md:p-10 text-center shadow-sm">
                  <div className="text-xs md:text-sm uppercase tracking-wider text-muted-foreground font-medium">
                    {humanizeColumn(col)}
                  </div>
                  <div className="mt-3 text-5xl md:text-6xl font-bold text-foreground break-words">
                    {display}
                  </div>
                </div>
              );
            })()
          ) : rows.length === 1 ? (
            <div className="bg-card text-card-foreground border rounded-lg p-4 md:p-6 shadow-sm">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                {columns.map((c) => {
                  const formatted = formatCellValue(rows[0]?.[c]);
                  return (
                    <div key={c} className="border-b pb-2">
                      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium">
                        {humanizeColumn(c)}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground break-words whitespace-pre-wrap">
                        {formatted ? (
                          formatted
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          ) : (
            <>
              <ResultChart rows={rows} columns={columns} />
              <div className="bg-card text-card-foreground border rounded-lg p-2 md:p-3">
                <ScrollableTable className="max-h-[60vh] overflow-y-auto">
                  <table className="table-auto w-full sm:w-auto min-w-full md:min-w-max text-xs md:text-sm min-w-[900px]">
                    <thead className="bg-muted text-muted-foreground sticky top-0">
                      <tr>
                        {columns.map((c, idx) => {
                          const w = estimatedColumnWidths[idx] ?? 160;
                          return (
                            <th
                              key={c}
                              className="text-left px-2 md:px-3 py-2 font-medium text-foreground border-b whitespace-nowrap"
                              style={{ minWidth: w }}
                            >
                              {humanizeColumn(c)}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, i) => (
                        <tr key={i} className="odd:bg-card even:bg-muted/40">
                          {columns.map((c, idx) => {
                            const w = estimatedColumnWidths[idx] ?? 160;
                            return (
                              <td
                                key={c}
                                className="px-2 md:px-3 py-1.5 md:py-2 border-b align-top break-words text-foreground"
                                style={{ minWidth: w }}
                              >
                                <span className="whitespace-pre-wrap font-mono text-xs">
                                  {formatCellValue(row?.[c])}
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollableTable>
              </div>
            </>
          )}
          {error && hasSearched && hasResults && (
            <div className="text-red-600 text-sm mt-2 text-center">{error}</div>
          )}
        </div>
      </div>

      <div className="border border-border rounded-lg bg-card px-4 py-4 flex-shrink-0">
        {isAiAssistantRestricted && (
          <div className="mb-4 p-3 bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-200 dark:border-yellow-500/30 rounded-lg">
            <div className="flex items-center gap-2">
              <svg
                className="h-5 w-5 text-yellow-600 dark:text-yellow-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 18.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300">
                  AI Assistant Access Restricted
                </p>
                <p className="text-xs text-yellow-700 dark:text-yellow-400">
                  {aiAssistantLimit !== null && aiAssistantLimit > 0
                    ? `Your current plan has limited AI Assistant access (limit: ${aiAssistantLimit}). Upgrade to unlock full access.`
                    : "Your current plan doesn't include AI Assistant access. Upgrade to unlock this feature."}
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="w-full">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <textarea
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  const textarea = e.target as HTMLTextAreaElement;
                  textarea.style.height = "auto";
                  textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!loading && question.trim() && !isAiAssistantRestricted)
                      onAsk();
                  }
                }}
                placeholder={
                  isAiAssistantRestricted
                    ? "AI Assistant access is restricted for your plan"
                    : "Ask Your Question Here..."
                }
                className={`w-full border border-input rounded-lg p-3 md:p-4 text-sm md:text-base bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none overflow-y-auto ${isAiAssistantRestricted ? "bg-muted cursor-not-allowed" : ""}`}
                rows={1}
                style={{ minHeight: "48px", maxHeight: "200px" }}
                disabled={isAiAssistantRestricted}
              />
            </div>
            <button
              onClick={onAsk}
              disabled={loading || !question.trim() || isAiAssistantRestricted}
              className="px-4 md:px-6 py-3 mb-2 bg-blue-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors text-sm md:text-base font-medium whitespace-nowrap"
            >
              {loading
                ? "Thinking…"
                : isAiAssistantRestricted
                  ? "Restricted"
                  : "Ask"}
            </button>
          </div>
        </div>
      </div>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.AI_ASSISTANT}
        action="use AI Assistant"
      />
    </div>
  );
}

// ─── Router: checks ?launched=true ───────────────────────────────────────────

function AiSqlRouter() {
  const searchParams = useSearchParams();
  const isLaunched = searchParams.get("launched") === "true";
  return isLaunched ? <AiAssistantUI /> : <ComingSoon />;
}

export default function AiSqlPage() {
  return (
    <Suspense fallback={<ComingSoon />}>
      <AiSqlRouter />
    </Suspense>
  );
}
