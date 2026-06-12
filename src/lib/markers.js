import { supabase, BUCKETS, uploadFile, deleteFile, getPublicUrl } from './supabase'

// Fetch all markers
export async function getMarkers() {
  const { data, error } = await supabase
    .from('markers')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

// Create a new marker entry
export async function createMarker({ title, imageFile, videoFile, mindFile }) {
  const id = crypto.randomUUID()
  const isGif = videoFile.type === 'image/gif' || videoFile.name.endsWith('.gif')
  const videoExt = isGif ? 'gif' : 'webm'

  const imagePath = `${id}/marker.jpg`
  const videoPath = `${id}/video.${videoExt}`
  const mindPath = `${id}/target.mind`

  await Promise.all([
    uploadFile(BUCKETS.IMAGES, imagePath, imageFile),
    uploadFile(BUCKETS.VIDEOS, videoPath, videoFile),
    uploadFile(BUCKETS.MIND, mindPath, mindFile),
  ])

  const imageUrl = getPublicUrl(BUCKETS.IMAGES, imagePath)
  const videoUrl = getPublicUrl(BUCKETS.VIDEOS, videoPath)
  const mindUrl = getPublicUrl(BUCKETS.MIND, mindPath)

  const { data, error } = await supabase
    .from('markers')
    .insert({
      id,
      title,
      image_url: imageUrl,
      video_url: videoUrl,
      mind_url: mindUrl,
      image_path: imagePath,
      video_path: videoPath,
      mind_path: mindPath,
      media_type: isGif ? 'gif' : 'video',
      active: true,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

// Toggle active state
export async function toggleMarker(id, active) {
  const { error } = await supabase
    .from('markers')
    .update({ active })
    .eq('id', id)
  if (error) throw error
}

// Delete a marker and its files
export async function deleteMarker(marker) {
  await Promise.all([
    deleteFile(BUCKETS.IMAGES, marker.image_path),
    deleteFile(BUCKETS.VIDEOS, marker.video_path),
    deleteFile(BUCKETS.MIND, marker.mind_path),
  ])
  const { error } = await supabase.from('markers').delete().eq('id', marker.id)
  if (error) throw error
}

// Update title
export async function updateMarkerTitle(id, title) {
  const { error } = await supabase
    .from('markers')
    .update({ title })
    .eq('id', id)
  if (error) throw error
}
