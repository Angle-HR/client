// Stands in for Node's `Buffer` in browser bundles (see turbopack.resolveAlias in
// next.config.ts). pdfjs-dist mentions `Buffer`, so Next would ship its 12 kB
// polyfill with it. pdfjs only uses it after checking
// `typeof Buffer !== 'undefined'`, on a path only Node takes. Server code keeps
// the real Buffer.
export const Buffer = undefined
