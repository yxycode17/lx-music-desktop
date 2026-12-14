<template lang="pug">
dt#update {{ $t('setting__update') }}
dd
  .gap-top
    .p.small.select(@click="handleOpenDevTools") {{ $t('setting__update_current_label') }}{{ currentVersion }}
    .p.small.select(v-if="commit_id") {{ $t('setting__update_commit_id') }}{{ commit_id }}
    .p.small(v-if="commit_date") {{ $t('setting__update_commit_date') }}{{ commit_date }}
    .gap-top(role="status" aria-atomic="true")
      .p.small.select(v-if="originalVersion") {{ $t('setting__update_original_label') }}{{ originalVersion }}
      .p {{ $t(status) }}
</template>

<script>
import { ref, onMounted, onBeforeUnmount } from '@common/utils/vueTools'
import { compareVer, dateFormat } from '@common/utils'
import { openDevTools } from '@renderer/utils/ipc'

export default {
  name: 'SettingUpdate',
  setup() {
    const currentVersion = process.versions.app
    const originalVersion = ref('')
    const status = ref('setting__update_checking')
    const controller = new AbortController()

    onMounted(async() => {
      const timeout = setTimeout(() => { controller.abort() }, 10000)
      try {
        const response = await fetch('https://api.github.com/repos/lyswhut/lx-music-desktop/releases/latest', {
          signal: controller.signal,
          credentials: 'omit',
          cache: 'no-store',
        })
        if (!response.ok) throw new Error('Release request failed')
        const release = await response.json()
        const match = /^v?(\d+\.\d+\.\d+)$/.exec(release.tag_name)
        if (!match || release.draft || release.prerelease) throw new Error('Invalid release')
        originalVersion.value = match[1]
        const comparison = compareVer(currentVersion, originalVersion.value)
        status.value = comparison < 0 ? 'setting__update_new_version' : comparison > 0 ? 'setting__update_ahead' : 'setting__update_latest'
      } catch {
        status.value = 'setting__update_unknown_tip'
      } finally {
        clearTimeout(timeout)
      }
    })
    onBeforeUnmount(() => { controller.abort() })

    let lastClickTime = 0
    let clickNum = 0
    const handleOpenDevTools = () => {
      if (window.performance.now() - lastClickTime > 1000) {
        if (clickNum > 0) clickNum = 0
      } else {
        if (clickNum > 4) {
          openDevTools()
          clickNum = 0
          return
        }
      }
      clickNum++
      lastClickTime = window.performance.now()
    }

    return {
      currentVersion,
      originalVersion,
      status,
      handleOpenDevTools,
      commit_id: COMMIT_ID,
      commit_date: dateFormat(COMMIT_DATE),
    }
  },
}
</script>
