import { ref, watch } from 'vue'
import { searchText } from '@renderer/store/search/state'

export const useResults = (list: () => unknown[], search: () => void, props: { page: number, sourceId: string }) => {
  const results = ref<HTMLElement>()
  watch([searchText, () => props.page, () => props.sourceId], () => {
    search()
  }, { immediate: true })

  watch(list, () => {
    const field = document.querySelector<HTMLInputElement>('[role="search"] input')
    if (field?.value.trim() != searchText.value || !document.activeElement?.closest('[role="search"]')) return
    results.value?.querySelector<HTMLElement>('tbody :is(button, a)')?.focus()
  }, { flush: 'post' })
  return results
}

export const navigateResults = (event: KeyboardEvent) => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
  const row = (event.target as HTMLElement).closest('tr')
  if (!row) return
  let target
  switch (event.key) {
    case 'ArrowUp': target = row.previousElementSibling; break
    case 'ArrowDown': target = row.nextElementSibling; break
    case 'Home': target = row.parentElement?.firstElementChild; break
    case 'End': target = row.parentElement?.lastElementChild; break
    default: return
  }
  event.stopPropagation()
  event.preventDefault()
  target?.querySelector<HTMLElement>('button, a')?.focus()
}
