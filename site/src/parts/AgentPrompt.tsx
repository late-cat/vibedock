import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

export function AgentPrompt() {
  const [copied, setCopied] = useState(false);
  const text = `Read ${location.origin}/agent.md and publish this game on Playsplit.`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the text can still be selected */ }
  };
  return (
    <div className="self-center rounded-3xl border-2 border-white/80 bg-black/30 p-6">
      <p className="font-mono text-lg leading-relaxed text-mint [overflow-wrap:anywhere]">{text}</p>
      <button onClick={copy} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-heading font-bold text-ink hover:bg-amber">
        {copied ? <Check size={18} /> : <Copy size={18} />}{copied ? 'Copied' : 'Copy for your agent'}
      </button>
    </div>
  );
}
