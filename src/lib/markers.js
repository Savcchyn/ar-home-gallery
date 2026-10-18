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

function isGifFile(file) {
  return file.type === 'image/gif' || file.name.endsWith('.gif')
}

// File extension matching the actual media format (MP4 used to be stored as .webm)
function mediaExtension(file) {
  if (isGifFile(file)) return 'gif'
  const ext = file.name.split('.').pop().toLowerCase()
  return ['mp4', 'webm', 'mov', 'm4v'].includes(ext) ? ext : 'mp4'
}

// Create a new marker entry
export async function createMarker({ title, imageFile, videoFile, mindFile }) {
  const id = crypto.randomUUID()
  const isGif = isGifFile(videoFile)

  const imagePath = `${id}/marker.jpg`
  const videoPath = `${id}/video.${mediaExtension(videoFile)}`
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

// Replace video/GIF for an existing marker
export async function replaceMarkerVideo(marker, newVideoFile) {
  const isGif = isGifFile(newVideoFile)
  // New file name per replacement, so cached copies of the old video can never be served
  const videoPath = `${marker.id}/video-${Date.now()}.${mediaExtension(newVideoFile)}`

  // Delete old video file
  await deleteFile(BUCKETS.VIDEOS, marker.video_path)

  // Upload new
  await uploadFile(BUCKETS.VIDEOS, videoPath, newVideoFile)
  const videoUrl = getPublicUrl(BUCKETS.VIDEOS, videoPath)

  const { error } = await supabase
    .from('markers')
    .update({
      video_url: videoUrl,
      video_path: videoPath,
      media_type: isGif ? 'gif' : 'video',
    })
    .eq('id', marker.id)
  if (error) throw error
  return videoUrl
}

// Replace a marker's compiled AR target (e.g. after improving its tracking)
export async function replaceMarkerMind(marker, mindBlob) {
  // New file name, so the AR viewer's cache (keyed by URL) picks up the new target
  const mindPath = `${marker.id}/target-${Date.now()}.mind`
  await uploadFile(BUCKETS.MIND, mindPath, mindBlob)
  const mindUrl = getPublicUrl(BUCKETS.MIND, mindPath)

  const { error } = await supabase
    .from('markers')
    .update({ mind_url: mindUrl, mind_path: mindPath })
    .eq('id', marker.id)
  if (error) throw error

  await deleteFile(BUCKETS.MIND, marker.mind_path).catch(() => {})   // old file is no longer referenced
  return { mind_url: mindUrl, mind_path: mindPath }
}
