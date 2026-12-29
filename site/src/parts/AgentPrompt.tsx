import { CopyButton } from './CopyButton';

export function AgentPrompt({ task = 'publish this game on Playsplit' }: { task?: string }) {
  const text = `Read ${location.origin}/agent.md and ${task}.`;
  return (
    <div className="self-center rounded-3xl border-2 border-white/80 bg-black/30 p-6">
      <p className="font-mono text-lg leading-relaxed text-mint [overflow-wrap:anywhere]">{text}</p>
      <CopyButton text={text} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-heading font-bold text-ink hover:bg-amber">Copy for your agent</CopyButton>
    </div>
  );
}
