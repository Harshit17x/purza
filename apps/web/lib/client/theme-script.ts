/** Shared by the server layout (pre-paint script) and the client theme hook. */
export const THEME_KEY = "purza-theme";

/**
 * Runs in <head> before paint, so a saved dark theme never flashes light first.
 * Light (the paper look) is the default; dark only when the visitor picked it.
 */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
