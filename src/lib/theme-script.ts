export const THEME_KEY = "nexpulse.theme";

/**
 * Runs in <head> before the page paints, so there is no flash of the wrong theme.
 * A saved choice wins; otherwise the operating system's setting decides.
 */
export const themeScript = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";d.dataset.theme=t}catch(e){d.dataset.theme="dark"}})()`;
