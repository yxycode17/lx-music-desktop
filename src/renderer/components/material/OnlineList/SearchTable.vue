<template>
  <div ref="container" class="scroll" :class="$style.container">
    <table :class="$style.results" :aria-label="$t('search_results')">
      <thead>
        <tr>
          <th scope="col">{{ $t('music_name') }}</th>
          <th scope="col" style="width: 14%;">{{ $t('music_singer') }}</th>
          <th scope="col" style="width: 7em;">{{ $t('music_quality') }}</th>
          <th scope="col" style="width: 7em;">{{ $t('music_size') }}</th>
          <th scope="col" style="width: 14%;">{{ $t('music_album') }}</th>
          <th scope="col" style="width: 4.5em;">{{ $t('music_time') }}</th>
          <th scope="col" style="width: 6em;">{{ $t('music_source') }}</th>
          <th scope="col" :style="{ width: buttons ? '10em' : '4.5em' }">{{ $t('action') }}</th>
        </tr>
      </thead>
      <tbody @keydown="navigateResults">
        <tr
          v-for="({ item, quality, size }, index) in rows" :key="item.id" :style="{ height: height + 'px' }"
          :class="{[$style.active]: selected.includes(item) || current === index}"
          @click="$emit('row', $event, index)" @contextmenu="$emit('menu', $event, index)"
        >
          <th scope="row">
            <span aria-hidden="true" :class="$style.number">{{ index + 1 }}</span>
            <button
              v-if="supported(item.source)" type="button" :aria-label="$t('list__play') + ' ' + item.name"
              :aria-describedby="'artist-' + index" @click.stop="$emit('action', { action: 'play', index })"
            >{{ item.name }}</button>
            <template v-else>{{ item.name }}</template>
          </th>
          <td :id="'artist-' + index"><span class="select">{{ item.singer }}</span></td>
          <td>{{ quality }}</td>
          <td>{{ size }}</td>
          <td><span class="select">{{ item.meta.albumName }}</span></td>
          <td>{{ item.interval || '—' }}</td>
          <td>{{ sourceNames[item.source] || item.source }}</td>
          <td>
            <material-list-buttons
              v-if="buttons" :index="index" :play-btn="false" :download-btn="supported(item.source, true)"
              :track="item.name" @btn-click="$emit('action', $event)"
            />
            <button
              type="button" aria-haspopup="menu" :aria-expanded="current === index" :aria-label="$t('action') + ' ' + item.name"
              :aria-description="supported(item.source) ? undefined : $t('play_unavailable')" @click.stop="openMenu($event, index)"
            >{{ $t('action') }}</button>
          </td>
        </tr>
      </tbody>
    </table>
    <slot />
  </div>
</template>

<script setup>
import { navigateResults } from '@renderer/views/Search/useResults'
import { computed, ref } from 'vue'
import { sourceNames } from '@renderer/store'
import { useI18n } from '@renderer/plugins/i18n'
import { assertApiSupport as supported } from '@renderer/store/utils'

const props = defineProps({
  list: { type: Array, required: true },
  height: { type: Number, required: true },
  selected: { type: Array, required: true },
  current: { type: Number, required: true },
  buttons: Boolean,
})
const emit = defineEmits(['action', 'menu', 'row'])
const container = ref(null)
const t = useI18n()
const qualityOrder = ['flac24bit', 'flac', 'ape', 'wav', '320k', '192k', '128k']
const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']

// 各平台可能返回字节数，也可能提供 3.56M、3.56 MB 或 3.56 MiB。
const formatSize = value => {
  const match = String(value ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*([kmgtp]?)(?:i?b)?$/i)
  if (!match) return '—'
  let amount = Number(match[1])
  if (!amount || !Number.isFinite(amount)) return '—'
  let unit = units.indexOf(match[2].toUpperCase() + 'B')
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024
    unit++
  }
  while (amount < 1 && unit > 0) {
    amount *= 1024
    unit--
  }
  return Number(amount.toFixed(unit ? 2 : 0)) + ' ' + units[unit]
}
const rows = computed(() => props.list.map(item => {
  const available = item.meta._qualitys
  const type = qualityOrder.find(key => available?.[key])
  if (!type) return { item, quality: '—', size: '—' }
  const quality = type == 'flac24bit'
    ? t('music_lossless_24bit')
    : type.endsWith('k') ? type.slice(0, -1) + ' kbps' : t('music_lossless')
  return { item, quality, size: formatSize(available[type].size) }
}))

const openMenu = (event, index) => {
  const { left, bottom } = event.currentTarget.getBoundingClientRect()
  emit('menu', { pageX: left, pageY: bottom }, index)
}
defineExpose({
  scrollTo(top) {
    container.value.scrollTop = top
  },
})
</script>

<style lang="less" module>
.container {
  height: 100%;
  scroll-padding-top: 40px;
}
.results {
  table-layout: fixed;
  min-width: 64em;
  overflow: visible;
  font-size: 12px;
  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--color-content-background);
  }
  th, td {
    box-sizing: border-box;
    padding: 0 5px;
    vertical-align: middle;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  tbody td:nth-child(4) {
    font-variant-numeric: tabular-nums;
  }
  tbody th {
    line-height: 1.4;
  }
  tbody tr:hover, tbody tr:focus-within, .active {
    background: var(--color-primary-background-hover);
  }
  td:last-child {
    white-space: normal;
    padding: 0;
  }
  td:last-child > button {
    color: var(--color-button-font);
    background: var(--color-button-background);
    border-radius: 4px;
    padding: 4px 6px;
  }
  td:last-child > div {
    display: inline-block;
    vertical-align: middle;
  }
  .number {
    display: inline-block;
    width: 2.5em;
    font-weight: normal;
    font-variant-numeric: tabular-nums;
    color: var(--color-font-label);
  }
  th button {
    max-width: calc(100% - 2.5em);
    cursor: pointer;
    border: none;
    background: none;
    font: inherit;
    text-align: left;
    vertical-align: middle;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
