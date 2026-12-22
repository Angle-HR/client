/**
 * `fetch` for uploads, over XMLHttpRequest: fetch can't say how much of a body
 * has gone. Takes and answers what `fetch` does, as far as the client uses it.
 */
function uploadFetch(
  url: string,
  init: {
    method: string
    headers: Headers
    body?: BodyInit
    credentials: RequestCredentials
    signal?: AbortSignal
  },
  /** 0 to 100, as the body goes. */
  onProgress: (percent: number) => void,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (init.signal?.aborted) return reject(init.signal.reason)
    const request = new XMLHttpRequest()
    const abort = (): void => request.abort()
    request.open(init.method, url)
    request.withCredentials = init.credentials === 'include'
    init.headers.forEach((value, name) => request.setRequestHeader(name, value))
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onloadend = () => init.signal?.removeEventListener('abort', abort)
    request.onload = () => {
      const headers = new Headers()
      for (const line of request
        .getAllResponseHeaders()
        .trim()
        .split(/[\r\n]+/)) {
        const at = line.indexOf(':')
        if (at > 0) headers.append(line.slice(0, at).trim(), line.slice(at + 1).trim())
      }
      // A 204 may not have a body, not even an empty one.
      const body = request.status === 204 ? null : request.responseText
      resolve(new Response(body, { status: request.status, headers }))
    }
    request.onerror = () => reject(new TypeError('Upload failed'))
    request.onabort = () => reject(new DOMException('Aborted', 'AbortError'))
    init.signal?.addEventListener('abort', abort)
    request.send(init.body as XMLHttpRequestBodyInit | undefined)
  })
}

export { uploadFetch }
