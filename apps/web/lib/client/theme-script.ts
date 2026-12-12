/** Shared by the server layout (pre-paint script) and the client theme hook. */
export const THEME_KEY = "purza-theme";

/**
 * Runs in <head> before paint, so a saved light theme never flashes dark first.
 * Dark ("Orange City Night") is the default; light only when the visitor picked it.
 */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;
