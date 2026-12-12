import { mainSend } from '@common/mainIpc'
import { BrowserWindow } from 'electron'
import fs from 'fs'
import path from 'node:path'
import { openDevTools as handleOpenDevTools } from '@main/utils'
import USER_API_RENDERER_EVENT_NAME from './rendererEvent/name'
import { getScript } from './utils'

let html: string | null = null
let dir: string | null = null

const denyEvents = [
  'will-navigate',
  'will-redirect',
  'will-attach-webview',
  'will-prevent-unload',
  'media-started-playing',
] as const


export const getProxy = () => {
  if (global.lx.appSetting['network.proxy.enable'] && global.lx.appSetting['network.proxy.host']) {
    return {
      host: global.lx.appSetting['network.proxy.host'],
      port: global.lx.appSetting['network.proxy.port'],
    }
  }
  const envProxy = envParams.cmdParams['proxy-server']
  if (envProxy) {
    if (envProxy && typeof envProxy == 'string') {
      const [host, port = ''] = envProxy.split(':')
      return {
        host,
        port,
      }
    }
  }
  return {
    host: '',
    port: '',
  }
}
export const createWindow = (userApi: LX.UserApi.UserApiInfo) => {
  dir ??= process.env.NODE_ENV !== 'production' ? webpackUserApiPath : path.join(__dirname, 'userApi')

  html ??= fs.readFileSync(path.join(dir, 'renderer/user-api.html'), 'utf8')
  const preloadUrl = process.env.NODE_ENV !== 'production'
    ? `${path.join(__dirname, '../dist/user-api-preload.js')}`
    : `${path.join(__dirname, 'user-api-preload.js')}`
  // console.log(preloadUrl)

  /**
   * Initial window options
   */
  const browserWindow = new BrowserWindow({
    // enableRemoteModule: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    roundedCorners: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      partition: 'lx-user-api-' + userApi.id,
      contextIsolation: true,
      // worldSafeExecuteJavaScript: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      sandbox: false,

      spellcheck: false,
      autoplayPolicy: 'document-user-activation-required',
      enableWebSQL: false,
      disableDialogs: true,
      // nativeWindowOpen: false,
      webgl: false,
      images: false,

      preload: preloadUrl,
    },
  })

  for (const eventName of denyEvents) {
    // @ts-expect-error
    browserWindow.webContents.on(eventName, (event: Electron.Event) => {
      event.preventDefault()
    })
  }
  browserWindow.webContents.session.setPermissionRequestHandler((_contents, _permission, resolve) => resolve(false))
  browserWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const send = (name: string, params: unknown) => {
    if (!browserWindow.isDestroyed()) mainSend(browserWindow, name, params)
  }
  const updateProxy = (keys: Array<keyof LX.AppSetting>) => {
    if (keys.some(k => k.startsWith('network.proxy.'))) send(USER_API_RENDERER_EVENT_NAME.proxyUpdate, getProxy())
  }
  global.lx.event_app.on('updated_config', updateProxy)
  browserWindow.once('closed', () => global.lx.event_app.off('updated_config', updateProxy))
  const load = async() => {
    const script = await getScript(userApi.id)
    if (browserWindow.isDestroyed()) return
    await browserWindow.loadURL('data:text/html;charset=UTF-8,' + encodeURIComponent(html!))
    send(USER_API_RENDERER_EVENT_NAME.initEnv, { ...userApi, script, proxy: getProxy() })
  }
  return { browserWindow, load, send, openDevTools: () => handleOpenDevTools(browserWindow.webContents) }
}
