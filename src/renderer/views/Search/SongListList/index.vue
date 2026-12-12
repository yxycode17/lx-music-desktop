<template>
  <div ref="results" :class="$style.container">
    <span class="sr-only" role="status" aria-atomic="true">{{ listInfo.noItemLabel ? (listInfo.noItemLabel == $t('list__loading') ? '' : listInfo.noItemLabel) : (listInfo.list.length ? $t('search_count', { count: listInfo.list.length }) : '') }}</span>
    <SongList ref="listRef" search-table :list-info="listInfo" :visible-source="sourceId == 'all'" @toggle-page="togglePage" />
  </div>
</template>

<script setup lang="ts">
import { useResults } from '../useResults'
import { searchText } from '@renderer/store/search/state'
import { useRouter, useRoute } from '@common/utils/vueRouter'
import useList, { type SearchSource } from './useList'
import SongList from '@renderer/views/songList/List/components/SongList.vue'

interface Props {
  sourceId: SearchSource
  page: number
}

const props = defineProps<Props>()
const router = useRouter()
const route = useRoute()

const {
  listRef,
  listInfo,
  search,
} = useList()

const results = useResults(() => listInfo.value.list, () => { search(searchText.value, props.sourceId, props.page || 1) }, props)

const togglePage = (page: number) => {
  void router.replace({
    path: route.path,
    query: {
      ...route.query,
      page,
    },
  })
  // search(searchText.value, props.sourceId, page)
}


</script>


<style lang="less" module>
.container {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  padding-top: 5px;
}

// .list {
//   overflow: hidden;
//   height: 100%;
//   flex: auto;
// }

</style>
