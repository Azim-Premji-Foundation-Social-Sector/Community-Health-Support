import { ref, watchEffect } from 'vue'

const STORAGE_KEY = 'chw-theme'

export const currentTheme = ref(localStorage.getItem(STORAGE_KEY) || 'light')

watchEffect(() => {
  const isDark = currentTheme.value === 'dark'
  // Two dark-mode conventions need satisfying at once: our own `dark:`
  // Tailwind utility classes key off the `.dark` class (tailwind.config.js
  // darkMode: 'class'), while frappe-ui's own components (Sidebar, Button,
  // Dropdown, ...) key off `[data-theme="dark"]` (its own preset's
  // darkMode). Without both, frappe-ui's built-ins silently never re-theme.
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
  localStorage.setItem(STORAGE_KEY, currentTheme.value)
  // The status bar / browser chrome colour (index.html's #app-theme-color)
  // follows this app's own toggle, not the OS's prefers-color-scheme - a
  // media-query pair would show the wrong one whenever they disagree.
  document.getElementById('app-theme-color')?.setAttribute('content', isDark ? '#031530' : '#eef6f0')
})

export function toggleTheme() {
  currentTheme.value = currentTheme.value === 'dark' ? 'light' : 'dark'
}
