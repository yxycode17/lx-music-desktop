import { hasUserApiFallback } from '@renderer/store/utils'
import { userApi } from '@renderer/store'
import { appSetting } from '@renderer/store/setting'
import { toOldMusicInfo } from '@renderer/utils'
import { sendUserApiRequest } from '@renderer/utils/ipc'
import musicSdk from '@renderer/utils/musicSdk'

// 每次手动操作独享尝试记录，自动刷新失效地址时沿用这一轮。
export const createAttempt = (download = false) => {
  const primary = appSetting['common.apiSource']
  const ids = [primary]
  if (hasUserApiFallback(download)) {
    for (const api of userApi.list) {
      if (api.id != primary) ids.push(api.id)
    }
  }
  return {
    primary,
    ids,
    tried: new Set<string>(),
    current: '',
    name: '',
    cancelled: false,
  }
}

export type Attempt = ReturnType<typeof createAttempt>

export const checkAttempt = (attempt: Attempt) => {
  if (attempt.cancelled || attempt.primary != appSetting['common.apiSource']) throw new Error('source changed')
}

export const providerName = (id: string) => userApi.list.find(api => api.id == id)?.name ?? ''

export const resolveUrl = async(musicInfo: LX.Music.MusicInfoOnline, quality: LX.Quality, attempt: Attempt) => {
  const source = musicInfo.source
  let error: unknown
  for (const apiId of attempt.ids) {
    checkAttempt(attempt)
    const key = `${source}:${apiId}`
    if (attempt.tried.has(key)) continue
    attempt.tried.add(key)
    try {
      const info = { musicInfo: toOldMusicInfo(musicInfo), type: quality }
      const result = apiId.startsWith('user_api_')
        ? (await sendUserApiRequest({
            apiId,
            requestKey: 'request__' + crypto.randomUUID(),
            data: { source, action: 'musicUrl', info },
          })).data
        : await musicSdk[source].getMusicUrl(info.musicInfo, quality).promise
      checkAttempt(attempt)
      if (!result?.url) throw new Error('empty url')
      attempt.current = apiId
      attempt.name = providerName(apiId)
      return result.url as string
    } catch (err) {
      error = err
    }
  }
  checkAttempt(attempt)
  if (attempt.ids.length == 1 && error) throw error
  throw new Error(window.i18n.t('user_api_exhausted'))
}
