import { type Settings, type Theme, THEMES } from '../common/messages.ts';
import { getDatabase } from './database.ts';

export function getSettings(): Settings {
  const row = getDatabase().prepare('SELECT theme FROM settings').get();
  const theme = THEMES.find((candidate) => candidate === row?.theme);
  if (theme === undefined) {
    throw new Error('The database has no settings with a theme');
  }
  return { theme };
}

export function setTheme(theme: Theme): void {
  getDatabase().prepare('UPDATE settings SET theme = ?').run(theme);
}
