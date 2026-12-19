import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, MessageSquare, Send, X } from "lucide-react";
import api, { apiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

const MONTH = "2026-12";

const STARTER_PROMPTS = [
  "Which brands have gaps on 25 Dec Christmas?",
  "What is the status of LV-07 for Pooja Reddy?",
  "Why can this roster not be published?",
  "Who is assigned to Trailmint Outdoors?",
];

function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={index} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function FormattedReply({ content }) {
  return (
    <div className="space-y-1">
      {content.split("\n").map((line, index) => {
        const trimmed = line.trimStart();
        if (trimmed.startsWith("- ")) {
          return (
            <div key={index} className={`flex gap-1.5 ${line.startsWith("  ") ? "pl-3" : ""}`}>
              <span className="text-slate-400">•</span>
              <span>{renderInline(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <div key={index}>{renderInline(line)}</div>;
      })}
    </div>
  );
}

export default function CopilotPanel() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    Promise.all([api.get("/employees"), api.get("/brands")])
      .then(([employeeResponse, brandResponse]) => {
        const employeeRows = employeeResponse.data.data || [];
        const brandRows = brandResponse.data.data || [];
        const podId = user?.role === "POD_LEAD" ? user.podId : null;
        setEmployees(podId ? employeeRows.filter((row) => row.podId === podId) : employeeRows);
        setBrands(podId ? brandRows.filter((row) => row.podId === podId) : brandRows);
      })
      .catch(() => {
        setEmployees([]);
        setBrands([]);
      });
  }, [open, user]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, sending, open]);

  const activeTrigger = useMemo(() => {
    const match = input.match(/(?:^|\s)([@/])([^\s@/]*)$/);
    if (!match) return null;
    return { triggerChar: match[1], query: match[2].toLowerCase(), triggerStart: input.lastIndexOf(match[1]) };
  }, [input]);

  const suggestions = useMemo(() => {
    if (!activeTrigger) return [];
    const rows = activeTrigger.triggerChar === "@" ? employees : brands;
    return rows
      .filter((row) => !activeTrigger.query || row.name.toLowerCase().includes(activeTrigger.query) || row.code.toLowerCase().includes(activeTrigger.query))
      .slice(0, 7)
      .map((row) => ({
        id: row.id,
        label: row.name,
        sublabel: row.code,
        insertText: activeTrigger.triggerChar === "@" ? `@${row.name} (${row.code}) ` : `/${row.name} (${row.code}) `,
      }));
  }, [activeTrigger, employees, brands]);

  function applySuggestion(suggestion) {
    if (!activeTrigger) return;
    setInput(`${input.slice(0, activeTrigger.triggerStart)}${suggestion.insertText}`);
    setSelectedIdx(0);
    inputRef.current?.focus();
  }

  async function send(rawText) {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;
    const history = messages.map((row) => ({ role: row.role, content: row.content }));
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: "user", content: text }]);
    if (!rawText) setInput("");
    setError("");
    setSending(true);
    try {
      const response = await api.post("/copilot/chat", { month: MONTH, message: text, history }, { timeout: 25000 });
      const data = response.data.data;
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          source: data.source,
          citations: data.citations || [],
        },
      ]);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {open && (
        <div className="mb-3 flex max-h-[560px] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line bg-mist px-4 py-3">
            <div className="flex items-center gap-2">
              <Logo compact />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-ink">ShiftPilot Copilot</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">Read-only</span>
                </div>
                <p className="text-xs text-slate-500">Live questions for {MONTH}</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-slate-500 hover:bg-white" aria-label="Close Copilot">
              <X size={16} />
            </button>
          </div>

          <div ref={scrollRef} className="min-h-[260px] max-h-[380px] flex-1 space-y-3 overflow-y-auto bg-mist/60 p-3">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs leading-relaxed text-slate-600">
                  Ask about coverage gaps, leave impact, backups, or publication. Type <code>@</code> for an employee and <code>/</code> for a brand.
                </p>
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => send(prompt)}
                    className="block w-full rounded-md border border-line bg-white px-3 py-2 text-left text-xs font-medium text-ink hover:border-tide"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {messages.map((message) => (
              <div key={message.id} className={`flex flex-col ${message.role === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[92%] rounded-lg px-3 py-2 text-xs leading-relaxed ${message.role === "user" ? "bg-ink text-white" : "border border-line bg-white text-ink"}`}>
                  {message.role === "assistant" ? <FormattedReply content={message.content} /> : message.content}
                </div>
                {message.role === "assistant" && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {message.source === "ai" ? "AI" : "Deterministic"}
                    </span>
                    {(message.citations || []).map((citation) => (
                      <Link key={`${citation.type}-${citation.id}`} to={citation.href} className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] text-tide">
                        {citation.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 size={14} className="animate-spin text-tide" />
                Reading the live {MONTH} roster…
              </div>
            )}
            {error && <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
          </div>

          {activeTrigger && suggestions.length > 0 && (
            <div className="max-h-40 overflow-y-auto border-t border-line bg-white px-2 py-1">
              {suggestions.map((suggestion, index) => (
                <button
                  key={suggestion.id}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    applySuggestion(suggestion);
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs ${index === selectedIdx ? "bg-teal-50 text-ink" : "hover:bg-slate-50"}`}
                >
                  <span>{suggestion.label}</span>
                  <span className="font-mono text-[10px] text-slate-500">{suggestion.sublabel}</span>
                </button>
              ))}
            </div>
          )}

          <form
            className="flex items-center gap-2 border-t border-line bg-white p-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (activeTrigger && suggestions.length) {
                applySuggestion(suggestions[selectedIdx] || suggestions[0]);
                return;
              }
              send();
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setSelectedIdx(0);
              }}
              onKeyDown={(event) => {
                if (!activeTrigger || !suggestions.length) return;
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setSelectedIdx((value) => (value + 1) % suggestions.length);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setSelectedIdx((value) => (value - 1 + suggestions.length) % suggestions.length);
                } else if (event.key === "Tab") {
                  event.preventDefault();
                  applySuggestion(suggestions[selectedIdx] || suggestions[0]);
                }
              }}
              placeholder="Ask about gaps, or type @employee /brand"
              disabled={sending}
              className="flex-1 rounded-md border border-line bg-mist px-3 py-2 text-xs outline-none focus:border-tide"
            />
            <button type="submit" disabled={sending || !input.trim()} className="rounded-md bg-tide p-2 text-white disabled:opacity-50" aria-label="Send Copilot message">
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
      >
        {open ? <X size={16} /> : <MessageSquare size={16} />}
        Copilot
      </button>
    </div>
  );
}
