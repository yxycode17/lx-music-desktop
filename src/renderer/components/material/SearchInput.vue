<template>
  <div :class="$style.container">
    <div :class="[$style.search, {[$style.active]: focus}, {[$style.big]: big}, {[$style.small]: small}]">
      <div role="search" :aria-label="$t('search')" :class="$style.form">
        <input
          ref="dom_input"
          v-model.trim="text"
          role="combobox" aria-autocomplete="list" aria-controls="search-tips"
          :aria-label="$t('search')" :aria-expanded="expanded"
          :aria-activedescendant="expanded && selectIndex >= 0 ? 'search-tip-' + selectIndex : undefined"
          :placeholder="placeholder || $t('search')"
          @focus="handleFocus"
          @blur="handleBlur"
          @input="$emit('update:modelValue', text)"
          @change="sendEvent('change')"
          @keydown="onKey"
          @contextmenu="handleContextMenu"
        >
        <transition enter-active-class="animated zoomIn" leave-active-class="animated zoomOut">
          <button v-show="text" type="button" :aria-label="$t('search_clear')" @click="handleClearList">
            <svg aria-hidden="true" version="1.1" xmlns="http://www.w3.org/2000/svg" xlink="http://www.w3.org/1999/xlink" height="100%" viewBox="0 0 24 24" space="preserve">
              <use xlink:href="#icon-window-close" />
            </svg>
          </button>
        </transition>
        <button type="button" :aria-label="$t('search')" @click="handleSearch">
          <slot>
            <svg aria-hidden="true" version="1.1" xmlns="http://www.w3.org/2000/svg" xlink="http://www.w3.org/1999/xlink" height="100%" viewBox="0 0 30.239 30.239" space="preserve">
              <use xlink:href="#icon-search" />
            </svg>
          </slot>
        </button>
      </div>
      <div v-show="expanded" :class="$style.list">
        <ul id="search-tips" ref="dom_list" role="listbox" :aria-label="$t('search_tips')" @mousedown.prevent>
          <li
            v-for="(item, index) in list"
            :id="'search-tip-' + index" :key="index" role="option" :aria-selected="selectIndex === index"
            :class="{[$style.select]: selectIndex === index }"
            @click="sendEvent('listClick', index)"
          >
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script>
import { clipboardReadText } from '@common/utils/electron'
import { HOTKEY_COMMON } from '@common/hotKey'
import { appSetting } from '@renderer/store/setting'

export default {
  props: {
    placeholder: {
      type: String,
      default: '',
    },
    list: {
      type: Array,
      default() {
        return []
      },
    },
    visibleList: {
      type: Boolean,
      default: false,
    },
    modelValue: {
      type: String,
      default: '',
    },
    big: {
      type: Boolean,
      default: false,
    },
    small: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue', 'event'],
  data() {
    return {
      text: this.modelValue,
      selectIndex: -1,
      focus: false,
    }
  },
  computed: {
    expanded() {
      return this.visibleList && this.list.length > 0
    },
  },
  watch: {
    list() {
      this.selectIndex = -1
    },
    modelValue(n) {
      this.text = n
    },
    visibleList(open) {
      if (!open) this.selectIndex = -1
    },
  },
  mounted() {
    if (appSetting['search.isFocusSearchBox']) this.handleFocusInput()
    this.handleRegisterEvent('on')
  },
  beforeUnmount() {
    this.handleRegisterEvent('off')
  },
  methods: {
    handleRegisterEvent(action) {
      let eventHub = window.key_event
      let name = action == 'on' ? 'on' : 'off'
      // eslint-disable-next-line @typescript-eslint/unbound-method
      eventHub[name](HOTKEY_COMMON.focusSearchInput.action, this.handleFocusInput)
    },
    handleFocusInput() {
      this.$refs.dom_input.focus()
    },
    handleFocus() {
      this.focus = true
      this.sendEvent('focus')
    },
    handleBlur() {
      this.focus = false
      this.sendEvent('blur')
    },
    handleSearch() {
      if (this.expanded && this.selectIndex >= 0) this.sendEvent('listClick', this.selectIndex)
      else this.sendEvent('submit')
    },
    onKey(event) {
      if (event.isComposing || event.keyCode == 229 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      switch (event.key) {
        case 'Escape':
          if (!this.expanded) return
          this.sendEvent('dismiss')
          break
        case 'Enter':
          this.handleSearch()
          break
        case 'ArrowUp':
        case 'ArrowDown': {
          if (!this.list.length) return
          if (!this.visibleList) this.sendEvent('open')
          const count = this.list.length
          this.selectIndex = event.key == 'ArrowDown'
            ? (this.selectIndex + 1) % count
            : (this.selectIndex <= 0 ? count : this.selectIndex) - 1
          void this.$nextTick(() => this.$refs.dom_list.children[this.selectIndex]?.scrollIntoView({ block: 'nearest' }))
          break
        }
        default: return
      }
      event.preventDefault()
      event.stopPropagation()
    },
    sendEvent(action, data) {
      this.$emit('event', {
        action,
        data,
      })
    },
    handleContextMenu() {
      let str = clipboardReadText()
      str = str.trim()
      str = str.replace(/\t|\r\n|\n|\r/g, ' ')
      str = str.replace(/\s+/g, ' ')
      let dom_input = this.$refs.dom_input
      this.text = this.text.substring(0, dom_input.selectionStart) + str + this.text.substring(dom_input.selectionEnd, this.text.length)
      this.$emit('update:modelValue', this.text)
    },
    handleClearList() {
      this.handleFocusInput()
      this.text = ''
      this.$emit('update:modelValue', this.text)
      this.sendEvent('submit')
    },
  },
}
</script>


<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.container {
  position: relative;
  width: 35%;
  height: @height-toolbar * 0.52;
  -webkit-app-region: no-drag;
}

.search {
  position: absolute;
  width: 100%;
  border-radius: @form-radius;
  transition: box-shadow .4s ease, background-color @transition-normal;
  display: flex;
  flex-flow: column nowrap;
  background-color: var(--color-primary-light-300-alpha-700);

  &.active {
    background-color: var(--color-primary-light-600-alpha-100);
    box-shadow: 0 1px 5px 0 rgba(0,0,0,.2);
    .form {
      input {
        border-bottom-left-radius: 0;

      }
      button {
        border-bottom-right-radius: 0;
      }
    }
  }
  .form {
    display: flex;
    height: @height-toolbar * 0.52;
    position: relative;
    input {
      flex: auto;
      // border: 1px solid;
      border-top-left-radius: 3px;
      border-bottom-left-radius: 3px;
      background-color: transparent;
      // border-bottom: 2px solid var(--color-primary);
      // border-color: var(--color-primary);
      border: none;
      min-width: 0;

      outline: none;
      // height: @height-toolbar * .7;
      padding: 0 5px;
      overflow: hidden;
      font-size: 13.5px;
      line-height: @height-toolbar * 0.52 + 5px;
      &::placeholder {
        color: var(--color-button-font);
        font-size: .98em;
      }
    }
    button {
      flex: none;
      border: none;
      // background-color: @color-search-form-background;
      background-color: transparent;
      outline: none;
      cursor: pointer;
      height: 100%;
      padding: 6px 7px;
      color: var(--color-button-font);
      transition: background-color .2s ease;

      &:last-child {
        border-top-right-radius: 3px;
        border-bottom-right-radius: 3px;
      }

      &:hover {
        background-color: var(--color-button-background-hover);
      }
      &:active {
        background-color: var(--color-button-background-active);
      }
    }
  }
  .list {
    position: absolute;
    top: 100%;
    width: 100%;
    z-index: 10;
    border-radius: 0 0 @form-radius @form-radius;
    background: var(--color-content-background);
    box-shadow: 0 3px 5px rgba(0,0,0,.2);
    // background-color: @color-search-form-background;
    font-size: 13px;
    max-height: 50vh;
    overflow-y: auto;
    li {
      cursor: pointer;
      padding: 8px 5px;
      transition: background-color .2s ease;
      line-height: 1.3;
      span {
        .mixin-ellipsis-2();
      }

      &:hover, &.select {
        background-color: var(--color-primary-dark-100-alpha-700);
      }
      &:last-child {
        border-bottom-left-radius: 3px;
        border-bottom-right-radius: 3px;
      }
    }
  }
}

.big {
  width: 100%;
  // input {
  //   line-height: 30px;
  // }
  .form {
    height: 30px;
    button {
      padding: 6px 10px;
    }
  }
}


</style>
