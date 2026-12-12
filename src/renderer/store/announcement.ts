import { nextTick, ref } from 'vue'

export const importantError = ref('')
let revision = 0

// 同一错误再次发生时，也让读屏软件收到内容变更。
export const announceError = (message: string) => {
  const current = ++revision
  importantError.value = ''
  void nextTick(() => {
    if (revision == current) importantError.value = message
  })
}

export const announceMusicFailure = (operation: 'playback_failed' | 'download_failed', name: string, reason?: string) => {
  const label = window.i18n.t(operation)
  announceError([label, name, reason?.startsWith(label) ? reason.slice(label.length).replace(/^[：: ]+/, '') : reason].filter(Boolean).join(' — '))
}
