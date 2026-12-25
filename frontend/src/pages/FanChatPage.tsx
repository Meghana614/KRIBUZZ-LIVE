import { useMatch } from '../context/MatchContext';
import { ChatWidget } from '../components/ChatWidget';
import { OverBallsStrip } from '../components/OverBallsStrip';

export function FanChatPage() {
  const { match, balls } = useMatch();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Fan Chat</h1>
        <p className="mt-1 text-xs text-slate-400">
          Real-time match discussion protected by Groq AI moderation and rate limiting (5 messages per 10 seconds).
        </p>
      </div>

      {match && <OverBallsStrip balls={balls} currentInnings={match.active.innings} />}

      <ChatWidget heightClass="h-[540px]" />
    </div>
  );
}
