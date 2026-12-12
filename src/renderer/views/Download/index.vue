<template>
  <div :class="$style.download">
    <div ref="header" :class="$style.header">
      <base-tab v-model="activeTab" :aria-label="$t('download_tasks')" :class="$style.tab" :list="tabs" />
    </div>
    <div :class="$style.content">
      <div v-if="list.length" ref="dom_listContent" class="scroll" :class="$style.scroller">
        <table ref="listRef" :class="$style.tasks" :aria-label="$t('download_tasks')">
          <thead>
            <tr>
              <th scope="col" style="width: 3em;">#</th>
              <th scope="col">{{ $t('music_name') }}</th>
              <th scope="col" style="width: 7em;">{{ $t('download__quality') }}</th>
              <th scope="col" style="width: 9em;">{{ $t('setting__basic_source') }}</th>
              <th scope="col" style="width: 10em;">{{ $t('download__progress') }}</th>
              <th scope="col" style="width: 10em;">{{ $t('download__status') }}</th>
              <th scope="col" style="width: 14em;">{{ $t('action') }}</th>
            </tr>
          </thead>
          <tbody @keydown="navigateResults">
            <tr
              v-for="(item, index) in list" :key="item.id" :style="{ height: listItemHeight + 'px' }"
              :class="{ [$style.active]: playTaskId == item.id || selectedList.includes(item) || rightClickSelectedIndex == index }"
              :aria-current="playTaskId == item.id || undefined"
              @click="handleListItemClick($event, index)" @contextmenu.prevent="handleListItemRightClick($event, index)"
            >
              <td>{{ index + 1 }}</td>
              <th scope="row">
                <button v-if="item.isComplate" type="button" :aria-label="$t('list__play') + ' ' + getName(item)" @click.stop="handlePlayMusic(index)">{{ getName(item) }}</button>
                <span v-else class="select">{{ getName(item) }}</span>
              </th>
              <td>{{ getTypeName(item.metadata.quality) }}</td>
              <td>{{ item.metadata.apiName || '—' }}</td>
              <td>{{ item.progress }}%<span v-if="item.status == downloadStatus.RUN && item.speed"> · {{ item.speed }}/s</span></td>
              <td :title="item.statusText">{{ item.statusText }}</td>
              <td @click.stop>
                <button
                  v-for="action in taskActions(item)" :key="action.key" type="button" :aria-label="action.label + ' ' + getName(item)"
                  @click="handleListBtnClick({ action: action.id, index })"
                >{{ action.label }}</button>
                <button type="button" aria-haspopup="menu" :aria-label="$t('task_more') + ' ' + getName(item)" @click="openMenu($event, index)">···</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else :class="$style.noItem">
        <p v-text="$t('no_item')" />
      </div>
      <base-menu v-model="isShowItemMenu" :menus="menus" :xy="menuLocation" item-name="name" @menu-click="handleMenuClick" />
      <!-- <base-menu :menus="listItemMenu" :location="listMenu.menuLocation" item-name="name" :is-show="listMenu.isShowItemMenu" @menu-click="handleListItemMenuClick" /> -->
    </div>
    <common-list-add-modal v-model:show="isShowListAdd" :music-info="selectedAddMusicInfo" teleport="#view" />
    <common-list-add-multiple-modal v-model:show="isShowListAddMultiple" :music-list="selectedList" teleport="#view" @confirm="removeAllSelect" />
  </div>
</template>

<script>
// import { checkPath, openDirInExplorer, openUrl } from '@common/utils/electron'

import { navigateResults } from '../Search/useResults'
import { nextTick, ref, watch } from '@common/utils/vueTools'
import useListInfo from './useListInfo'
import useList from './useList'
import useTab from './useTab'
import useMenu from './useMenu'
import usePlay from './usePlay'
import useTaskActions from './useTaskActions'
import useMusicAdd from './useMusicAdd'
import { downloadStatus } from '@renderer/store/download/state'
import { appSetting } from '@renderer/store/setting'
import { formatMusicName } from '@renderer/utils'

export default {
  name: 'Download',
  setup() {
    const header = ref()
    const listRef = ref()
    const { tabs, activeTab } = useTab()

    const {
      rightClickSelectedIndex,
      dom_listContent,
      listAll,
      list,
      playTaskId,
    } = useListInfo(activeTab)

    const {
      selectedList,
      listItemHeight,
      removeAllSelect,
      handleSelectData,
    } = useList({ listRef, list, listAll })

    const {
      handlePlayMusic,
      handlePlayMusicLater,
    } = usePlay({ selectedList, list, listAll, removeAllSelect })

    const {
      handleSearch,
      handleOpenMusicDetail,
      handleStartTask,
      handlePauseTask,
      handleRemoveTask,
      handleOpenFile,
    } = useTaskActions({ list, removeAllSelect, selectedList })

    const {
      isShowListAdd,
      isShowListAddMultiple,
      selectedAddMusicInfo,
      handleShowMusicAddModal,
    } = useMusicAdd({ selectedList, list })

    const {
      menus,
      menuLocation,
      isShowItemMenu,
      showMenu,
      menuClick,
    } = useMenu({
      handleStartTask,
      handlePauseTask,
      handleRemoveTask,
      handleOpenFile,
      handlePlayMusic,
      handlePlayMusicLater,
      handleShowMusicAddModal,
      handleSearch,
      handleOpenMusicDetail,
    })

    let clickTime = 0
    let clickIndex = -1
    const doubleClickPlay = index => {
      if (
        window.performance.now() - clickTime > 400 ||
      clickIndex !== index
      ) {
        clickTime = window.performance.now()
        clickIndex = index
        return
      }
      const task = list.value[index]
      if (task.isComplate) {
        handlePlayMusic(list.value.indexOf(task), true)
      } else if (task.status === downloadStatus.RUN || task.status === downloadStatus.WAITING) {
        void handlePauseTask(index, true)
      } else {
        void handleStartTask(index, true)
      }
      clickTime = 0
      clickIndex = -1
    }

    const handleListItemClick = (event, index) => {
      if (rightClickSelectedIndex.value > -1) return
      handleSelectData(index)
      doubleClickPlay(index)
    }
    const handleListItemRightClick = (event, index) => {
      rightClickSelectedIndex.value = index
      showMenu(event, list.value[index], index)
    }
    const openMenu = (event, index) => {
      const rect = event.currentTarget.getBoundingClientRect()
      handleListItemRightClick({ pageX: rect.left, pageY: rect.bottom }, index)
    }
    const taskActions = item => {
      const running = item.status == downloadStatus.RUN || item.status == downloadStatus.WAITING
      const actions = item.isComplate ? [] : [running ? 'pause' : 'start']
      actions.push(item.status == downloadStatus.ERROR ? 'search' : 'file', 'remove')
      return actions.map((id, key) => ({ key, id, label: window.i18n.t('list__' + id) }))
    }
    watch(() => list.value.map(item => item.id), () => {
      const row = document.activeElement?.closest('tr')
      if (!row || !listRef.value?.contains(row)) return
      const index = row.sectionRowIndex
      void nextTick(() => {
        if (row.isConnected || document.activeElement != document.body) return
        const target = listRef.value?.tBodies[0].rows[Math.min(index, list.value.length - 1)]
        const control = target?.querySelector('button') ?? header.value?.querySelector('[aria-selected=true]')
        control?.focus()
      })
    })
    const handleMenuClick = (action) => {
      let index = rightClickSelectedIndex.value
      rightClickSelectedIndex.value = -1
      menuClick(action, index)
    }

    const handleListBtnClick = ({ action, index }) => {
      switch (action) {
        case 'play':
          handlePlayMusic(index, true)
          break
        case 'start':
          void handleStartTask(index, true)
          break
        case 'pause':
          void handlePauseTask(index, true)
          break
        case 'remove':
          void handleRemoveTask(index, true)
          break
        case 'file':
          void handleOpenFile(index)
          break
        case 'search':
          handleSearch(index)
          break
      }
    }

    const getName = (downloadInfo) => {
      return formatMusicName(appSetting['download.fileName'], downloadInfo.metadata.musicInfo.name, downloadInfo.metadata.musicInfo.singer)
    }
    const getTypeName = (quality) => {
      return quality == 'flac24bit' ? 'FLAC Hires' : quality?.toUpperCase()
    }
    return {
      header,
      navigateResults,
      taskActions,
      openMenu,
      handlePlayMusic,
      listRef,
      list,
      downloadStatus,
      rightClickSelectedIndex,
      dom_listContent,
      tabs,
      activeTab,
      selectedList,
      listItemHeight,
      playTaskId,

      isShowListAdd,
      isShowListAddMultiple,
      selectedAddMusicInfo,

      removeAllSelect,

      menus,
      menuLocation,
      isShowItemMenu,

      handleListItemClick,
      handleListItemRightClick,
      handleMenuClick,
      handleListBtnClick,

      getName,
      getTypeName,
    }
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.download {
  position: relative;
  overflow: hidden;
  height: 100%;
  display: flex;
  flex-flow: column nowrap;

}
.scroller {
  min-height: 0;
  overflow: auto;
}
.tasks {
  width: 100%;
  min-width: 68em;
  table-layout: fixed;
  font-size: 12px;
  line-height: 1.5;
  thead {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--color-content-background);
  }
  td, th {
    padding: 4px;
    text-align: left;
    vertical-align: middle;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: normal;
  }
  thead th { padding-block: 8px; color: var(--color-font-label); }
  tbody tr:hover, tbody tr:focus-within, .active { background: var(--color-primary-background-hover); }
  button {
    color: inherit;
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 3px;
    max-width: 100%;
    .mixin-ellipsis-1();
    &:hover { text-decoration: underline; }
  }
  td:last-child {
    white-space: normal;
    overflow: visible;
    button { color: var(--color-button-font); }
  }
}

.content {
  min-height: 0;
  font-size: 14px;
  display: flex;
  flex-flow: column nowrap;
  flex: auto;
}

.noItem {
  position: relative;
  height: 100%;
  display: flex;
  flex-flow: column nowrap;
  justify-content: center;
  align-items: center;

  p {
    font-size: 24px;
    color: var(--color-font-label);
  }
}

</style>

