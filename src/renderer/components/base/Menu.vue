<template>
  <teleport to="#root">
    <ul ref="dom_menu" v-bind="$attrs" :class="$style.list" :style="menuStyles" role="menu" :aria-hidden="!modelValue" @keydown="onKey">
      <li
        v-for="item in menus"
        v-show="!item.hide && (item.action == 'download' ? appSetting['download.enable'] : true)"
        :key="item.action"
        :class="$style.listItem"
        role="menuitem"
        tabindex="-1" :aria-disabled="!!item.disabled"
        :aria-label="item[itemName]"
        ignore-tip
        :disabled="item.disabled ? true : null"
        @click="menuClick(item)"
      >
        {{ item[itemName] }}
      </li>
    </ul>
  </teleport>
</template>

<script>
import { computed, watch, nextTick } from '@common/utils/vueTools'
import useMenuLocation from '@renderer/utils/compositions/useMenuLocation'

import { appSetting } from '@renderer/store/setting'


export default {
  name: 'MenuToolBar',
  props: {
    modelValue: {
      type: Boolean,
      required: true,
    },
    xy: {
      type: Object,
      required: true,
    },
    menus: {
      type: Array,
      default() {
        return []
      },
    },
    itemName: {
      type: String,
      default: 'name',
    },
  },
  emits: ['update:modelValue', 'menu-click'],
  setup(props, { emit }) {
    const visible = computed(() => props.modelValue)
    const location = computed(() => props.xy)

    const onHide = () => {
      emit('update:modelValue', false)
      menuClick(null)
    }

    const { dom_menu, menuStyles } = useMenuLocation({
      visible,
      location,
      onHide,
    })

    const items = () => Array.from(dom_menu.value.children).filter(el => el.style.display != 'none')
    let trigger
    watch(visible, open => {
      if (open) {
        trigger = document.activeElement
        void nextTick(() => {
          const options = items()
          const first = options.find(el => !el.hasAttribute('disabled')) ?? options[0]
          first?.focus({ preventScroll: true })
        })
      } else if (dom_menu.value.contains(document.activeElement)) trigger?.focus()
    })
    const onKey = event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const options = items()
      const i = options.indexOf(event.target)
      event.stopPropagation()
      switch (event.key) {
        case 'ArrowUp': options[(i + options.length - 1) % options.length]?.focus(); break
        case 'ArrowDown': options[(i + 1) % options.length]?.focus(); break
        case 'Home': options[0]?.focus(); break
        case 'End': options.at(-1)?.focus(); break
        case 'Enter':
        case ' ': event.target.click(); break
        case 'Escape': onHide(); break
        case 'Tab': onHide(); return
        default: return
      }
      event.preventDefault()
    }
    const menuClick = (item) => {
      if (item?.disabled) return
      emit('menu-click', item)
    }

    return {
      dom_menu,
      menuStyles,
      menuClick,
      onKey,
      appSetting,
    }
  },
}
</script>


<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.list {
  font-size: 12px;
  position: absolute;
  opacity: 0;
  transform: scale(0);
  transform-origin: 0 0 0;
  transition: .14s ease;
  transition-property: transform, opacity;
  border-radius: @radius-border;
  background-color: var(--color-content-background);
  box-shadow: 0 1px 8px 0 rgba(0,0,0,.2);
  z-index: 10;
  overflow: hidden;
  // will-change: transform;
}
.listItem {
  cursor: pointer;
  min-width: 96px;
  line-height: 34px;
  // color: var(--color-button-font);
  padding: 0 10px;
  text-align: center;
  outline: none;
  transition: @transition-normal;
  transition-property: background-color, opacity;
  box-sizing: border-box;
  .mixin-ellipsis-1();
  // background-color: var(--color-primary-light-600-alpha-800);

  &:hover {
    background-color: var(--color-primary-background-hover);
  }
  &:active {
    background-color: var(--color-primary-background-active);
  }

  &[disabled] {
    cursor: default;
    opacity: .4;
    &:hover {
      background: none !important;
    }
  }
}

</style>
