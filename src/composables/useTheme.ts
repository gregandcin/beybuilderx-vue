import { ref, watchEffect } from "vue";

export type ThemeName = "default" | "grey" | "wbo" | "none";

const THEME_KEY = "beybuilderx.theme";

// Resolve CSS asset URLs via Vite
const themeUrls: Record<ThemeName, string> = {
  default: new URL("../css/theme-default.css", import.meta.url).href,
  grey: new URL("../css/theme-grey.css", import.meta.url).href,
  wbo: new URL("../css/theme-wbo.css", import.meta.url).href,
  none: new URL("../css/theme-none.css", import.meta.url).href,
};

function ensureLinkEl(): HTMLLinkElement {
  const id = "theme-css";
  let link = document.getElementById(id) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  return link;
}

export function useTheme() {
  const theme = ref<ThemeName>((localStorage.getItem(THEME_KEY) as ThemeName) || "default");

  function setTheme(next: ThemeName): void {
    theme.value = next;
    localStorage.setItem(THEME_KEY, next);
  }

  // Apply theme whenever it changes
  watchEffect(() => {
    const link = ensureLinkEl();
    const href = themeUrls[theme.value];
    link.href = href;
  });

  return { theme, setTheme };
}
