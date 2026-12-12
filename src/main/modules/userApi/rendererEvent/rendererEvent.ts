import { mainOn } from '@common/mainIpc'
import names from './name'
import { createWindow, getProxy } from '../main'
import { getUserApis } from '../utils'
import { sendShowUpdateAlert, sendStatusChange } from '@main/modules/winMain'

type ApiStatus = LX.UserApi.UserApiStatus
interface Runtime {
  api: LX.UserApi.UserApiInfo
  window: ReturnType<typeof createWindow>
  ready: Promise<ApiStatus>
  finishInit: (status: ApiStatus) => void
  idle?: NodeJS.Timeout
  active: number
}

let primaryId = ''
let apiStatus: ApiStatus = { status: true }
const runtimes = new Map<string, Runtime>()
const senders = new Map<Electron.WebContents, Runtime>()
const pending = new Map<string, {
  runtime: Runtime
  finish: (error?: Error, result?: unknown) => void
}>()

export const closeWindows = (ids = Array.from(runtimes.keys())) => {
  for (const id of ids) runtimes.get(id)?.window.browserWindow.destroy()
}

const getRuntime = (api: LX.UserApi.UserApiInfo) => {
  const existing = runtimes.get(api.id)
  if (existing) return existing

  const window = createWindow(api)
  const sender = window.browserWindow.webContents
  let resolve!: (status: ApiStatus) => void
  const ready = new Promise<ApiStatus>(done => { resolve = done })
  let initialized = false
  const finishInit = (status: ApiStatus) => {
    if (initialized) return
    initialized = true
    clearTimeout(timer)
    resolve(status)
    if (api.id == primaryId && runtimes.get(api.id) === runtime) {
      apiStatus = status
      sendStatusChange(status)
    }
  }
  const runtime: Runtime = { api, window, ready, finishInit, active: 0 }
  const fail = () => finishInit({ status: false, apiInfo: api, message: 'source init failed' })
  const timer = setTimeout(fail, 12000)
  runtimes.set(api.id, runtime)
  senders.set(sender, runtime)
  window.browserWindow.once('closed', () => {
    clearTimeout(runtime.idle)
    senders.delete(sender)
    if (runtimes.get(api.id) === runtime) runtimes.delete(api.id)
    fail()
    for (const req of pending.values()) {
      if (req.runtime === runtime) req.finish(new Error('source closed'))
    }
  })
  sender.once('render-process-gone', () => window.browserWindow.destroy())
  void window.load().catch(fail)
  return runtime
}

export const loadApi = async(id: string) => {
  primaryId = id
  closeWindows()
  apiStatus = { status: false }
  const api = getUserApis().find(item => item.id == id)
  if (api) getRuntime(api)
}

export const init = () => {
  mainOn<{ status: boolean, message: string, data: LX.UserApi.UserApiInfo }>(names.init, ({ event, params }) => {
    const runtime = senders.get(event.sender)
    if (!runtime) return
    runtime.finishInit({
      status: params.status,
      message: params.message,
      apiInfo: { ...runtime.api, sources: params.data?.sources },
    })
  })
  mainOn<{ status: boolean, message: string, data: { requestKey: string, result: unknown } }>(names.response, ({ event, params }) => {
    const req = pending.get(params.data.requestKey)
    if (!req || req.runtime !== senders.get(event.sender)) return
    req.finish(params.status ? undefined : new Error(params.message), params.data.result)
  })
  mainOn(names.openDevTools, ({ event }) => { senders.get(event.sender)?.window.openDevTools() })
  mainOn<{ data: { log: string, updateUrl: string } }>(names.showUpdateAlert, ({ event, params: { data } }) => {
    const api = senders.get(event.sender)?.api
    if (!api?.allowShowUpdateAlert || api.id != primaryId) return
    sendShowUpdateAlert({ name: api.name, description: api.description, log: data.log, updateUrl: data.updateUrl })
  })
  mainOn(names.getProxy, ({ event }) => {
    senders.get(event.sender)?.window.send(names.proxyUpdate, getProxy())
  })
}

export const cancelRequest = (key: string) => pending.get(key)?.finish(new Error('Cancel request'))

export const request = async({ apiId = primaryId, requestKey, data }: LX.UserApi.UserApiRequestParams) => {
  const api = getUserApis().find(item => item.id == apiId)
  if (!api || (apiId != primaryId && data.action != 'musicUrl')) throw new Error('api not found')
  const runtime = getRuntime(api)
  clearTimeout(runtime.idle)
  runtime.active++
  try {
    const status = await runtime.ready
    if (!status.status || runtimes.get(apiId) !== runtime) throw new Error('source init failed')
    if (data.action == 'musicUrl' && data.source != 'local') {
      const info = status.apiInfo?.sources?.[data.source as LX.Source]
      if (!info?.actions.includes('musicUrl') || !info.qualitys.includes(data.info.type)) throw new Error('unsupported quality')
    }
    return await new Promise((resolve, reject) => {
      cancelRequest(requestKey)
      const timer = setTimeout(() => cancelRequest(requestKey), 20000)
      pending.set(requestKey, {
        runtime,
        finish(error, result) {
          clearTimeout(timer)
          pending.delete(requestKey)
          if (error) reject(error)
          else resolve(result)
        },
      })
      runtime.window.send(names.request, { requestKey, data })
    })
  } finally {
    runtime.active--
    // 备用源只在需要时加载，并行任务结束后释放窗口。
    if (!runtime.active && apiId != primaryId && runtimes.get(apiId) === runtime) {
      runtime.idle = setTimeout(() => runtime.window.browserWindow.destroy(), 30000)
    }
  }
}

export const getStatus = () => apiStatus

export const setAllowShowUpdateAlert = (id: string, enable: boolean) => {
  const runtime = runtimes.get(id)
  if (runtime) runtime.api.allowShowUpdateAlert = enable
}
