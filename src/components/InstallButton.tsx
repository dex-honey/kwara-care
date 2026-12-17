import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** "Install app" button, shown only when the browser offers installation. */
export function InstallButton({ onInstalled }: { onInstalled?: () => void }) {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onDone = () => {
      setPrompt(null);
      onInstalled?.();
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onDone);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onDone);
    };
  }, [onInstalled]);

  if (!prompt) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await prompt.prompt();
        await prompt.userChoice;
        setPrompt(null);
      }}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-brand-soft px-3 text-xs font-bold text-brand transition hover:bg-brand-mid active:scale-95"
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      Install app
    </button>
  );
}
