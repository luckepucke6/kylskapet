export const GUIDE_SEEN_KEY = 'skafferi-guide-seen';

export function shouldAutoStartGuide(readSeen: () => string | null = () => window.localStorage.getItem(GUIDE_SEEN_KEY)): boolean {
  try {
    return readSeen() !== 'true';
  } catch {
    return false;
  }
}

export function markGuideSeen(): void {
  try {
    window.localStorage.setItem(GUIDE_SEEN_KEY, 'true');
  } catch {
    // Guiden ska fungera även när webbläsaren blockerar lagring.
  }
}
