<template>
  <select :class="$style.native" :value="modelValue" @change="handleClick(list[$event.target.selectedIndex])">
    <option v-for="(item, index) in list" :key="index" :value="itemKey ? item[itemKey] : item">{{ itemName ? item[itemName] : item }}</option>
  </select>
</template>

<script>
export default {
  props: {
    list: {
      type: Array,
      default() {
        return []
      },
    },
    modelValue: {
      type: [String, Number],
      required: true,
    },
    itemName: {
      type: String,
      default: '',
    },
    itemKey: {
      type: String,
      default: '',
    },
  },
  emits: ['update:modelValue', 'change'],
  methods: {
    handleClick(item) {
      if (item == null) return
      this.$emit('update:modelValue', this.itemKey ? item[this.itemKey] : item)
      this.$emit('change', item)
    },
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

@selection-height: 28px;

.native {
  width: var(--selection-width, 300px);
  height: @selection-height;
  border: none;
  border-radius: @form-radius;
  color: var(--color-button-font);
  background: var(--color-button-background);
  font: inherit;
  padding: 0 6px;
  max-width: 100%;
}

</style>
