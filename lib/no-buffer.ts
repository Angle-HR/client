// Stands in for Node's `Buffer` in browser bundles (see turbopack.resolveAlias in
// next.config.ts). axios and pdfjs-dist mention `Buffer`, so Next would ship its
// 12 kB polyfill to every page that makes an API call. Both only use it after
// checking `typeof Buffer !== 'undefined'`, on paths a browser never takes: axios
// uses Blob when the browser has it, pdfjs only on Node. Server code keeps the
// real Buffer.
export const Buffer = undefined
