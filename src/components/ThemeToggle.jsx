import { useTheme } from '../lib/theme.js';
import { btnSecondary } from '../lib/ui.js';
import { MoonIcon, SunIcon } from './icons.jsx';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={btnSecondary}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
