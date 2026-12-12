<template>
  <label :class="$style.checkbox">
    <input
      :id="id" :type="need ? 'radio' : 'checkbox'" :aria-label="ariaLabel" :checked="checked"
      :disabled="disabled" :value="value" :name="name" @change="handleInput($event.target.checked)"
    >
    <slot v-if="label == null" />
    <template v-else>{{ label }}</template>
  </label>
</template>

<script>
export default {
  props: {
    modelValue: {
      type: [String, Boolean, Number, Array],
      required: true,
    },
    value: {
      type: [String, Boolean, Number, Array],
      default: undefined,
    },
    id: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      default: undefined,
    },
    need: {
      type: Boolean,
      default: false,
    },
    ariaLabel: {
      type: String,
      default: undefined,
    },
    label: {
      type: String,
      default: undefined,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue', 'change'],
  computed: {
    checked() {
      if (Array.isArray(this.modelValue)) return this.modelValue.includes(this.value)
      if (typeof this.modelValue == 'boolean') return this.modelValue
      return this.modelValue == this.value
    },
  },
  methods: {
    handleInput(checked) {
      let modelValue
      if (Array.isArray(this.modelValue)) {
        modelValue = [...this.modelValue]
        if (checked) modelValue.push(this.value)
        else {
          const index = modelValue.indexOf(this.value)
          if (index > -1) modelValue.splice(index, 1)
        }
      } else {
        if (typeof this.modelValue == 'boolean') {
          modelValue = checked
        } else modelValue = checked ? this.value : ''
      }
      this.$emit('update:modelValue', modelValue)
      this.$emit('change', modelValue)
    },
  },
}
</script>

<style lang="less" module>
.checkbox {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  line-height: 1.5;
  cursor: pointer;
  input {
    flex: none;
    width: 1em;
    height: 1em;
    margin: 0;
    accent-color: var(--color-primary);
    cursor: inherit;
  }
  &:has(input:disabled) {
    opacity: .5;
    cursor: default;
  }
}
</style>
