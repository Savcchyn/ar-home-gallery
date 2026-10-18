import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// The admin session lives in sessionStorage (per tab, gone when the browser closes),
// like the previous password login did.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true },
})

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

export async function uploadFile(bucket, path, file) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: true, cacheControl: IMMUTABLE_CACHE })
  if (error) throw error
  return data
}

export async function deleteFile(bucket, path) {
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw error
}
