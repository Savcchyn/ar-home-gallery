import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Storage helpers
export const BUCKETS = {
  IMAGES: 'marker-images',
  VIDEOS: 'marker-videos',
  MIND: 'mind-files',
}

export function getPublicUrl(bucket, path) {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

// Every upload goes to a path that is never reused for different content (new marker =
// new id, replaced video = new file name), so browsers and the CDN may cache it for good.
const IMMUTABLE_CACHE = String(60 * 60 * 24 * 365)

// storage-js sends a File/Blob as multipart form data, so the stored Content-Type is the
// browser's guess (file.type) — empty for some files, which then end up as
// application/octet-stream. Phones decide by this type whether they can play a video.
const CONTENT_TYPES = {
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
}

function withContentType(path, file) {
  if (file.type && file.type !== 'application/octet-stream') return file
  const type = CONTENT_TYPES[path.split('.').pop().toLowerCase()]
  return type ? new Blob([file], { type }) : file
}

export async function uploadFile(bucket, path, file) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, withContentType(path, file), { upsert: true, cacheControl: IMMUTABLE_CACHE })
  if (error) throw error
  return data
}

export async function deleteFile(bucket, path) {
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw error
}
