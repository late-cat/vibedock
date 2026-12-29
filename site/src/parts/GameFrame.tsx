import type { Ref } from 'react';

/**
 * Every listed game runs in here, in a test run and in real play alike. It cannot reach this page, move it to another
 * address, or ask for the camera, the microphone, the location or a payment.
 */
export const GameFrame = ({ url, title, className = '', ref }: { url: string; title: string; className?: string; ref: Ref<HTMLIFrameElement> }) => (
  <iframe ref={ref} src={url} title={title} className={`border-0 ${className}`} allow="autoplay; fullscreen; gamepad"
    sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups" referrerPolicy="strict-origin-when-cross-origin" />
);
