/* Resolves when the Latin files of the three site fonts (styles/fonts.css) are ready, so a cover can stay up until then.
   It also resolves if one of them fails to load: callers add their own time limit so a page is never stuck. */
const FACES = ['400 1em "Young Serif"', '400 1em "Figtree Variable"', '500 1em "Shantell Sans Variable"'];
let ready: Promise<boolean> | null = null;
/** true: all three loaded. false: at least one failed. */
export const fontsReady = (): Promise<boolean> =>
  (ready ??= document.fonts
    ? Promise.all(FACES.map((f) => document.fonts.load(f))).then(() => true, () => false)
    : Promise.resolve(true));