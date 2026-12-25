import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, ShieldAlert, MessageSquare } from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { useToast } from '../context/ToastContext';
import { formatShortTime } from '../lib/format';

export function ChatWidget({ heightClass = 'h-[480px]' }: { heightClass?: string }) {
  const { user } = useAuth();
  const { chatMessages, appendChatMessage } = useMatch();
  const { notify } = useToast();

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatMessages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineError(null);

    if (!user) {
      notify('Please sign in to post in fan chat.', 'info');
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      setInlineError('Message cannot be empty.');
      return;
    }
    if (trimmed.length > 300) {
      setInlineError('Maximum 300 characters allowed.');
      return;
    }

    setSending(true);
    try {
      const res = await api.postChat(trimmed, 'demo');
      appendChatMessage(res.message);
      setText('');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 422) {
          setInlineError(`Blocked by moderation: ${err.message}`);
          notify(err.message, 'error');
        } else if (err.status === 429) {
          setInlineError(err.message);
          notify('Slow down — max 5 messages per 10 seconds.', 'error');
        } else {
          setInlineError(err.message);
        }
      } else {
        setInlineError('Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="surface-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#18243b] bg-[#0f182a] px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Live Fan Chat</h2>
        </div>
        <span className="text-[11px] text-slate-400">AI Moderated • 5 msgs / 10s</span>
      </div>

      <div className={`${heightClass} overflow-y-auto px-4 py-3 space-y-3`}>
        {chatMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500">
            <MessageSquare className="mb-2 h-6 w-6 text-slate-600" />
            No messages yet. Start the match discussion!
          </div>
        ) : (
          chatMessages.map((msg) => {
            const isOwn = user?.id === msg.user_id;
            return (
              <div
                key={msg.id}
                className={`animate-slide-in flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-2 text-[11px]">
                  <span className="font-semibold text-slate-200">{msg.username}</span>
                  {msg.role === 'admin' && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                      Admin
                    </span>
                  )}
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {formatShortTime(msg.created_at)}
                  </span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-snug ${
                    isOwn
                      ? 'rounded-tr-sm bg-emerald-500/20 text-emerald-50 ring-1 ring-emerald-500/35'
                      : 'rounded-tl-sm bg-[#141f33] text-slate-100 ring-1 ring-[#20304c]'
                  }`}
                >
                  {msg.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-[#18243b] bg-[#0b1220] p-3">
        {inlineError && (
          <div
            role="alert"
            className="mb-2.5 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{inlineError}</span>
          </div>
        )}

        {user ? (
          <form onSubmit={handleSubmit} className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={320}
                placeholder="Share your thoughts on the match..."
                aria-label="Chat message"
                className="flex-1 rounded-xl border border-[#223250] bg-[#0a101d] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={sending}
                aria-label="Send message"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
            <div className="flex items-center justify-between px-1 text-[10px] text-slate-500">
              <span>Be respectful — abusive content is automatically blocked.</span>
              <span className={`font-mono tabular-nums ${text.length > 300 ? 'text-rose-400' : ''}`}>
                {text.length}/300
              </span>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-1 text-xs text-slate-300">
            <span>Sign in to participate in live fan chat.</span>
            <Link
              to="/login"
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
