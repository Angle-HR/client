type ThemePreference = 'light' | 'dark' | 'system'

const THEME_STORAGE_KEY = 'theme'

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

/** Reads the saved choice. Storage can be blocked or throw, so default to system. */
function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

function writeThemePreference(preference: ThemePreference): void {
  try {
    if (preference === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Not persisted; the choice still applies for this page view.
  }
}

/** Light/dark choices set `data-theme`; "system" removes it so the OS decides. */
function applyThemePreference(preference: ThemePreference): void {
  const root = document.documentElement
  if (preference === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', preference)
}

/** Turns every CSS transition off while the palette changes. */
const NO_TRANSITIONS_CSS = '*,*::before,*::after{transition:none!important}'

/**
 * Changes the palette with all transitions stopped, so every colour flips in
 * the same frame instead of fading at its own speed. Transitions that are
 * already running jump to their end. They come back after the next frame,
 * once the new palette has been painted.
 */
function withoutTransitions(change: () => void): void {
  const style = document.createElement('style')
  style.textContent = NO_TRANSITIONS_CSS
  document.head.appendChild(style)
  change()
  // getAnimations() styles the page now, with transitions off. When the OS
  // changes the palette, the browser restyles before telling us, so some
  // transitions have already started: finish them.
  for (const animation of document.getAnimations?.() ?? []) {
    if ('transitionProperty' in animation) animation.finish()
  }
  requestAnimationFrame(() => requestAnimationFrame(() => style.remove()))
}

/**
 * Runs inline in <head> before first paint so a saved choice does not flash the
 * wrong palette. Keep it self-contained and in step with the helpers above.
 */
const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`

export {
  NO_TRANSITIONS_CSS,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  applyThemePreference,
  isThemePreference,
  readThemePreference,
  withoutTransitions,
  writeThemePreference,
}
export type { ThemePreference }
