<template>
  <div ref="dom_btn" :class="$style.content" @click="handleShowPopup" @mouseenter="handlMsEnter" @mouseleave="handlMsLeave">
    <slot :expanded="visible" />
    <base-popup ref="popup" v-model:visible="visible" :btn-el="dom_btn" @mouseenter="handlMsEnter" @mouseleave="handlMsLeave">
      <slot name="content" />
    </base-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from '@common/utils/vueTools'

const visible = ref(false)
const dom_btn = ref<HTMLElement | null>(null)

const popup = ref<{ focusFirst: () => void, closePopup: () => void }>()
const handleShowPopup = (evt: MouseEvent) => {
  if (evt.detail == 0) {
    evt.stopPropagation()
    if (timeout) clearTimeout(timeout)
    visible.value = true
    void nextTick(() => popup.value?.focusFirst())
    return
  }
  if (visible.value) {
    evt.stopPropagation()
    handlMsLeave()
  } else handlMsEnter()
  // setTimeout(() => {
  //   // if (!)
  //   visible.value = !visible.value
  // }, 50)
}

let timeout: number | null = null
const handlMsEnter = () => {
  if (timeout) {
    clearTimeout(timeout)
    timeout = null
  }
  if (visible.value) return
  timeout = setTimeout(() => {
    visible.value = true
  }, 100) as unknown as number
}
const handlMsLeave = () => {
  if (timeout) {
    clearTimeout(timeout)
    timeout = null
  }
  if (!visible.value) return
  timeout = setTimeout(() => {
    timeout = null
    visible.value = false
  }, 100) as unknown as number
}

defineExpose({
  hide() {
    popup.value?.closePopup()
  },
})

</script>


<style lang="less" module>
@import '@renderer/assets/styles/layout.less';
.content {
  position: relative;
  display: inline-block;
}

</style>
