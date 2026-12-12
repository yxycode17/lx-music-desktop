<template>
  <dt id="hot_key">{{ $t('setting__hot_key') }}</dt>
  <dd>
    <base-checkbox id="manual-hotkey" v-model="manual" :label="$t('hot_manual')" />
    <p id="hotkey-help">{{ $t(manual ? 'hot_manual_help' : 'hot_help') }}</p>
    <p class="sr-only" role="status" aria-atomic="true">{{ message }}</p>
    <p role="alert" aria-atomic="true">{{ editorOpen ? '' : error }}</p>
  </dd>
  <dd v-for="(items, type) in visibleHotKeys" :key="type">
    <h3 :id="'hot_key_' + type + '_title'">{{ scope(type) }}</h3>
    <div>
      <base-checkbox
        :id="'enable-' + type" :model-value="config[type].enable" :label="$t('setting__is_enable')"
        :aria-label="$t('setting__is_enable') + ' ' + scope(type)" @change="toggle(type, $event)"
      />
    </div>
    <div :class="$style.keys" :style="{ opacity: config[type].enable ? 1 : 0.75 }">
      <button
        v-for="item in items" :key="item.name" type="button" class="plain-button"
        :class="$style.key" :aria-label="[scope(type), title(item), display(type, item)].join(' ')"
        :aria-describedby="recording === item ? 'hotkey-help' : undefined"
        @click="start(type, item, $event)" @keydown.stop="capture($event, type, item)" @keyup.stop
        @blur="cancelRecording"
      >
        <span>{{ title(item) }}</span>
        <span>{{ display(type, item) }}</span>
      </button>
    </div>
  </dd>
  <dd>
    <dialog ref="dialog" :class="$style.editor" aria-labelledby="hotkey-title" aria-describedby="pending-hotkey hotkey-conflict" @keydown.stop @keyup.stop @cancel.prevent="cancelEdit">
      <template v-if="edit">
        <h3 id="hotkey-title">{{ scope(edit.type) }} · {{ title(edit.item) }}</h3>
        <p id="pending-hotkey">{{ $t('hot_pending') }} {{ format(draft) }}</p>
        <label v-for="key in modifiers" :key="key"><input v-model="checked" type="checkbox" :value="key"> {{ keyName(key) }}</label>
        <label>
          {{ $t('hot_key') }}
          <select v-model="mainKey">
            <option value="">{{ $t('setting__hot_key_unset_input') }}</option>
            <option v-for="key in options" :key="key" :value="key">{{ keyName(key) }}</option>
          </select>
        </label>
        <p id="hotkey-conflict" role="alert" aria-atomic="true">{{ editorOpen ? conflict || error : '' }}</p>
        <base-btn :disabled="saving || !!conflict" @click="save(edit.type, edit.item, draft)">{{ $t('btn_save') }}</base-btn>
        <base-btn :disabled="saving" @click="mainKey = ''">{{ $t('hot_clear') }}</base-btn>
        <base-btn :disabled="saving" @click="cancelEdit">{{ $t('btn_cancel') }}</base-btn>
      </template>
    </dialog>
  </dd>
</template>

<script setup>
import { ref, shallowRef, computed, watch, onBeforeUnmount, nextTick, toRaw } from 'vue'
import { allHotKeys, hotKeySetEnable, hotKeySetConfig, hotKeyGetStatus } from '@renderer/utils/ipc'
import { isMac, isWin } from '@common/utils'
import { useI18n } from '@renderer/plugins/i18n'
import { mainKeyName } from '@renderer/utils/keyBind'

const t = useI18n()
const scope = type => t('setting__hot_key_' + type + '_title')
const title = item => t('setting__hot_key_' + item.name)
const modifiers = isMac ? ['ctrl', 'shift', 'alt', 'mod'] : ['mod', 'shift', 'alt', 'meta']
const names = {
  mod: isMac ? 'Command' : 'Ctrl',
  ctrl: isMac ? 'Control' : 'Ctrl',
  alt: isMac ? 'Option' : 'Alt',
  meta: isMac ? 'Command' : isWin ? 'Windows' : 'Super',
  enter: isMac ? 'Return' : 'Enter',
  arrowup: 'Arrow Up',
  arrowdown: 'Arrow Down',
  arrowleft: 'Arrow Left',
  arrowright: 'Arrow Right',
}
const keyName = key => names[key] ?? key.charAt(0).toUpperCase() + key.slice(1)
// 旧配置可能把 Command 写在 Option 前，比较时忽略修饰键顺序。
const canonical = key => key.split('+').sort().join('+')
const format = key => key ? key.split('+').map(keyName).join(' + ') : t('setting__hot_key_unset_input')
const config = ref(structuredClone(window.lx.appHotKeyConfig))
const status = shallowRef(new Map())
const manual = ref(false)
const recording = shallowRef(null)
const dialog = ref(null)
const editorOpen = ref(false)
const edit = shallowRef(null)
const checked = ref([])
const mainKey = ref('')
const saving = ref(false)
const message = ref('')
const error = ref('')
const draft = computed(() => mainKey.value ? [...modifiers.filter(k => checked.value.includes(k)), mainKey.value].join('+') : '')
const options = computed(() => [...new Set([
  ...'abcdefghijklmnopqrstuvwxyz0123456789-=[];,./',
  ...Array.from({ length: 24 }, (_, i) => 'f' + (i + 1)),
  'space', 'enter', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'home', 'end', 'pageup', 'pagedown',
  ...(mainKey.value ? [mainKey.value] : []),
])])
const visibleHotKeys = computed(() => {
  if (!isMac) return allHotKeys
  return Object.fromEntries(Object.entries(allHotKeys).map(([type, items]) => [
    type, items.filter(item => !['common_min', 'common_toggle_min'].includes(item.name) || binding(type, item)),
  ]))
})
const binding = (type, item) => Object.keys(config.value[type].keys).find(key => config.value[type].keys[key].name == item.name)
const display = (type, item) => {
  if (recording.value === item) return t('hot_recording')
  const key = binding(type, item)
  return type == 'global' && config.value.global.enable && status.value.get(key)?.status === false
    ? format(key) + ' ' + t('hot_failed')
    : format(key)
}
const refresh = async() => {
  status.value = await hotKeyGetStatus()
}
void refresh()

const stop = () => {
  if (!recording.value) return
  recording.value = null
  window.lx.isEditingHotKey = false
  void hotKeySetEnable(true).then(refresh)
}
const cancelRecording = () => {
  if (!recording.value) return
  stop()
  message.value = t('hot_cancelled')
}
const openEditor = async(type, item, key) => {
  stop()
  const parts = key ? key.split('+') : []
  mainKey.value = parts.pop() || ''
  checked.value = parts
  error.value = ''
  edit.value = { type, item }
  await nextTick()
  dialog.value?.showModal()
  editorOpen.value = true
}
const start = async(type, item, event) => {
  if (saving.value) return
  if (recording.value) { cancelRecording(); return }
  error.value = ''
  event.currentTarget.focus()
  if (manual.value) return openEditor(type, item, binding(type, item))
  recording.value = item
  window.lx.isEditingHotKey = true
  message.value = title(item) + ' ' + t('hot_recording')
  void hotKeySetEnable(false).catch(cancelRecording)
}
const capture = (event, type, item) => {
  if (event.key == 'Tab') { cancelRecording(); return }
  if (saving.value || event.repeat || event.isComposing || (isMac && event.altKey && event.ctrlKey)) {
    event.preventDefault()
    return
  }
  const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
  if (plain && ['Backspace', 'Delete'].includes(event.key)) {
    event.preventDefault()
    stop()
    void save(type, item, '')
    return
  }
  if (!recording.value) return
  event.preventDefault()
  if (event.key == 'Escape') { cancelRecording(); return }
  if (['Control', 'Meta', 'Shift', 'Alt', 'CapsLock', 'Fn', 'AltGraph', 'Dead', 'Process', 'Unidentified'].includes(event.key)) return
  const key = mainKeyName(event)
  if (!key || key.includes('+')) return
  const flags = [event.ctrlKey, event.shiftKey, event.altKey, event.metaKey]
  stop()
  void save(type, item, [...modifiers.filter((_, i) => flags[i]), key].join('+'))
}
const cancelEdit = () => {
  if (saving.value) return
  dialog.value.close()
  error.value = ''
  editorOpen.value = false
  edit.value = null
  message.value = t('hot_cancelled')
}
const persist = async next => {
  await hotKeySetConfig({ action: 'config', data: next })
  config.value = next
}
const toggle = async(type, enable) => {
  const next = structuredClone(toRaw(config.value))
  next[type].enable = enable
  await persist(next)
  if (type == 'global') {
    await hotKeySetConfig({ action: 'enable', data: enable })
    await refresh()
  }
}
const getConflict = (type, item, requested) => {
  if (!requested) return ''
  for (const [group, data] of Object.entries(config.value)) {
    for (const [key, owner] of Object.entries(data.keys)) {
      if (group == type && owner.name == item.name) continue
      if (canonical(key) != canonical(requested)) continue
      return t('hot_conflict', { key: format(requested), scope: scope(group), action: title(owner) })
    }
  }
  return ''
}
const conflict = computed(() => edit.value ? getConflict(edit.value.type, edit.value.item, draft.value) : '')
watch(draft, () => { error.value = '' })

const save = async(type, item, requested) => {
  message.value = ''
  error.value = getConflict(type, item, requested)
  if (error.value) return
  const previous = binding(type, item)
  const key = previous && canonical(previous) == canonical(requested) ? previous : requested
  const next = structuredClone(toRaw(config.value))
  if (previous) Reflect.deleteProperty(next[type].keys, previous)
  if (key) next[type].keys[key] = item
  saving.value = true
  try {
    const global = type == 'global' && next.global.enable
    if (global && key && !await hotKeySetConfig({ action: 'register', data: { key, info: item } })) {
      error.value = t('hot_register_failed', { key: format(key) })
      return
    }
    await persist(next)
    if (global && previous && previous != key) await hotKeySetConfig({ action: 'unregister', data: previous })
    await refresh()
    if (dialog.value?.open) dialog.value.close()
    editorOpen.value = false
    edit.value = null
    message.value = [title(item), t('hot_saved'), format(key)].join(' ')
  } catch {
    error.value = t('hot_failed')
  } finally {
    saving.value = false
  }
}
window.addEventListener('blur', cancelRecording)
onBeforeUnmount(() => {
  window.removeEventListener('blur', cancelRecording)
  stop()
})
</script>

<style lang="less" module>
.keys {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 12px;
  margin: 15px 0;
}
.key {
  cursor: pointer;
  font-size: 12px;
  span { display: block; overflow-wrap: anywhere; }
  span + span {
    padding: 6px;
    margin-top: 4px;
    border-radius: 4px;
    background: var(--color-button-background);
  }
}
.editor {
  box-shadow: 0 10px 32px rgba(0, 0, 0, .3);
  &::backdrop { background: rgba(0, 0, 0, .32); }
  border: 0;
  border-radius: 8px;
  background: var(--color-content-background);
  color: var(--color-font);
  padding: 20px;
  label, button { margin-right: 10px; }
  p { margin: 12px 0; }
}
</style>
