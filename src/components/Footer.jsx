export const GITHUB_URL = 'https://github.com/Stole-9/ai-use-case-tracker';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 py-4 text-center text-sm text-slate-500">
      <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:underline">
        View the project on GitHub
      </a>
    </footer>
  );
}
