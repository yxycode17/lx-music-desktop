<template>
  <input
    type="range" :class="[$style.slider, className]" :min="min" :max="max" :step="step" :disabled="disabled"
    :value="value" @input="$emit('change', $event.target.valueAsNumber)"
  >
</template>

<script>
export default {
  props: {
    className: {
      type: String,
      default: '',
    },
    value: {
      type: Number,
      required: true,
    },
    min: {
      type: Number,
      required: true,
    },
    max: {
      type: Number,
      required: true,
    },
    step: {
      type: Number,
      default: 1,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['change'],
}
</script>

<style lang="less" module>
.slider {
  min-width: 0;
  margin: 0;
  accent-color: var(--color-primary);
  cursor: pointer;
  &:disabled {
    opacity: .5;
    cursor: default;
  }
}
</style>
