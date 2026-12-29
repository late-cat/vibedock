import { Check, Copy } from 'lucide-react';
import { useState, type ButtonHTMLAttributes } from 'react';

/** Copies `text`. The text itself should be on the page too, in case the browser refuses. */
export function CopyButton({ text, children, ...rest }: { text: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the text can still be selected */ }
  };
  return <button type="button" onClick={copy} {...rest}>{copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}{copied ? 'Copied' : children}</button>;
}
