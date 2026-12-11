import { getCurrentInstance, onUnmounted, ref } from 'vue'

/** Copy text, falling back to a hidden textarea where the Clipboard API isn't available. */
export const writeClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

/**
 * Copy buttons with a short "Copied" state:
 *   const { copied, copy } = useClipboard()
 *   <button @click="copy(cmd, 'cmd')">{{ copied === 'cmd' ? 'Copied' : 'Copy' }}</button>
 */
export const useClipboard = (resetMs = 1800) => {
  const copied = ref<string | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined

  const copy = async (text: string, key = 'default') => {
    const ok = await writeClipboard(text)
    if (ok) {
      copied.value = key
      clearTimeout(timer)
      timer = setTimeout(() => { copied.value = null }, resetMs)
    }
    return ok
  }

  if (getCurrentInstance()) onUnmounted(() => clearTimeout(timer))
  return { copied, copy }
}
