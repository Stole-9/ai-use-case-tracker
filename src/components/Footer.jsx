export const GITHUB_URL = 'https://github.com/Stole-9/ai-use-case-tracker';

export default function Footer() {
  return (
    <footer className="border-t border-zinc-900/5 py-4 text-center text-sm text-zinc-500 dark:border-white/10 dark:text-zinc-400">
      <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:underline">
        View the project on GitHub
      </a>
    </footer>
  );
}
