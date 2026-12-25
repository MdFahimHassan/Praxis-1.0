/* Small helpers shared by the account pages. */
import { auth } from '../lib/auth';
import { go } from './gust';

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

/** Show exactly one `[data-view]` block and hide the rest. */
export function showView(name: string) {
  $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
}

/** Move the scene's art to a stage (plant 0 seed ... 4 bloom, nest 0 to 4 eggs/hatch, gate 0 closed / 1 open) and change the handwritten caption. */
export function setPlant(stage: number, caption?: string) {
  $('.scene [data-stage]')?.setAttribute('data-stage', String(Math.max(0, Math.min(4, stage))));
  const c = $('[data-caption]');
  if (c && caption !== undefined && c.textContent !== caption) c.textContent = caption;
}

/** For scenes with several pictures (waiting): show one layer, set its stage and the caption. */
export function setArt(kind: string, stage: number, caption?: string) {
  $$('.scene [data-art]').forEach((l) => { l.hidden = l.dataset.art !== kind; });
  $(`.scene [data-art="${kind}"] [data-stage]`)?.setAttribute('data-stage', String(stage));
  const c = $('[data-caption]');
  if (c && caption !== undefined && c.textContent !== caption) c.textContent = caption;
}

/** Fill {tokens} in a copy string. */
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Wire every Google button on the page. Disables itself while the sign-in is in flight. */
export function wireGoogle(onStart?: () => void, onFail?: () => void) {
  $$<HTMLButtonElement>('[data-google]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (b.getAttribute('aria-busy') === 'true') return;
      const label = $('[data-label]', b)!;
      const before = label.textContent;
      b.setAttribute('aria-busy', 'true');
      label.textContent = 'Opening Google';
      onStart?.();
      try {
        // in preview mode keep ?preview=... so a reviewer lands back on the same screen
        await auth.signInWithGoogle((b.dataset.next || '/login') + (import.meta.env.DEV && auth.mode === 'mock' ? location.search : ''));
      } catch {
        b.removeAttribute('aria-busy');
        label.textContent = before;
        onFail?.();
        const err = $('[data-google-error]');
        if (err) { err.hidden = false; err.textContent = 'Google sign-in did not open. Check your connection and try again.'; }
      }
    }),
  );
}

/** Show the "preview mode" note on every page that has a [data-preview] slot, but only while the mock is active. */
export function showPreviewNote(text: string) {
  if (auth.mode !== 'mock') return;
  $$('[data-preview]').forEach((n) => { n.hidden = false; n.textContent = text; });
}

export async function signOutAndGo(path = '/login') {
  await auth.signOut();
  go(path, 'See you soon', { force: true }); // sign-out always gets the gust, even from waiting to login
}

/** Where each status goes, and the word shown on the cover while it loads. */
export const gustTitle = (path: string) => (path === '/mentor' ? 'Mentor' : path === '/dashboard' ? 'Your garden' : path === '/register' ? 'Join Praxis' : path === '/waiting' ? 'Almost there' : 'Welcome back');
/** The Messenger group button. The data layer only hands the link to approved members and mentors. */
export function groupButton(url?: string) {
  return url && /^https:\/\//.test(url)
    ? `<a class="btn-quiet" href="${url.replace(/"/g, '%22')}" target="_blank" rel="noopener noreferrer">Messenger group<span class="vh"> (opens in a new tab)</span></a>`
    : '<p class="sub">Messenger group: the link is coming soon.</p>';
}