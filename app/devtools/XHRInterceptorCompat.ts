type SendCallback = (data: unknown, xhr: unknown) => void
type ResponseCallback = (
  status: number,
  timeout: number,
  response: unknown,
  responseURL: string,
  responseType: string,
  xhr: unknown,
) => void

let sendCallback: SendCallback | null = null
let responseCallback: ResponseCallback | null = null

const XHRInterceptorCompat = {
  setSendCallback(callback: SendCallback) {
    sendCallback = callback
  },

  setResponseCallback(callback: ResponseCallback) {
    responseCallback = callback
  },

  enableInterception() {
    // No-op compatibility shim for newer React Native versions where
    // the legacy internal XHRInterceptor module path no longer exists.
  },

  disableInterception() {
    sendCallback = null
    responseCallback = null
  },

  isInterceptorEnabled() {
    return false
  },
}

export default XHRInterceptorCompat
