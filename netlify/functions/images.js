import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'

const maxImageBytes = 2 * 1024 * 1024
const extensionByType = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export default async (request, context) => {
  try {
    if (request.method === 'GET' && context.params.name) {
      const stored = await getStore('ifd-images').getWithMetadata(context.params.name, {
        type: 'stream',
      })
      if (!stored) return reply({ error: 'Image not found.' }, 404)
      // Names are random and never reused, so the browser may cache an image forever.
      return new Response(stored.data, {
        headers: {
          'Content-Type': stored.metadata.contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405)
    if (request.headers.get('origin') !== new URL(request.url).origin)
      return reply({ error: 'Invalid request origin.' }, 403)
    const user = await getUser()
    if (!user) return reply({ error: 'Please log in again. Your session may have expired.' }, 401)
    if (!user.roles?.includes('admin'))
      return reply({ error: 'Your account needs the admin role.' }, 403)

    const contentType = request.headers.get('content-type')
    const extension = extensionByType[contentType]
    if (!extension) return reply({ error: 'Use a JPEG, PNG or WebP image.' }, 415)
    const image = await request.arrayBuffer()
    if (!image.byteLength || image.byteLength > maxImageBytes)
      return reply({ error: 'The image must be between 1 byte and 2 MB.' }, 413)

    // A random name: uploads never overwrite each other and the user never chooses the key.
    const name = crypto.randomUUID() + '.' + extension
    await getStore('ifd-images').set(name, image, { metadata: { contentType } })
    return reply({ url: '/api/images/' + name }, 201)
  } catch {
    return reply({ error: 'Image storage is unavailable. Please try again.' }, 503)
  }
}

export const config = { path: ['/api/images', '/api/images/:name'] }
