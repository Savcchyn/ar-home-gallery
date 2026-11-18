import { supabase, BUCKETS, uploadFile, deleteFile, getPublicUrl } from './supabase'
import { isGifFile } from './mediaCheck'

// Fetch all markers
export async function getMarkers() {
  const { data, error } = await supabase
    .from('markers')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

// File extension matching the actual media format (MP4 used to be stored as .webm)
function mediaExtension(file) {
  if (isGifFile(file)) return 'gif'
  const ext = file.name.split('.').pop().toLowerCase()
  return ['mp4', 'webm', 'mov', 'm4v'].includes(ext) ? ext : 'mp4'
}

// Remove files that are (no longer) referenced by a marker row; failures only leave
// an unused file behind, so they never abort the calling action
function removeFiles(files) {
  return Promise.allSettled(files.filter(([, path]) => path).map(([bucket, path]) => deleteFile(bucket, path)))
}

// Create a new marker entry
export async function createMarker({ title, imageFile, videoFile, mindFile }) {
  const id = crypto.randomUUID()
  const isGif = isGifFile(videoFile)

  const imagePath = `${id}/marker.jpg`
  const videoPath = `${id}/video.${mediaExtension(videoFile)}`
  const mindPath = `${id}/target.mind`
  const files = [[BUCKETS.IMAGES, imagePath], [BUCKETS.VIDEOS, videoPath], [BUCKETS.MIND, mindPath]]

  try {
    await Promise.all([
      uploadFile(BUCKETS.IMAGES, imagePath, imageFile),
      uploadFile(BUCKETS.VIDEOS, videoPath, videoFile),
      uploadFile(BUCKETS.MIND, mindPath, mindFile),
    ])
  } catch (e) {
    await removeFiles(files)   // don't leave half a marker in storage
    throw e
  }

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

  if (error) {
    await removeFiles(files)
    throw error
  }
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

// Delete a marker and its files. The row goes first: if that fails nothing is lost,
// whereas deleting the files first could leave an active marker without video.
export async function deleteMarker(marker) {
  const { error } = await supabase.from('markers').delete().eq('id', marker.id)
  if (error) throw error
  await removeFiles([
    [BUCKETS.IMAGES, marker.image_path],
    [BUCKETS.VIDEOS, marker.video_path],
    [BUCKETS.MIND, marker.mind_path],
  ])
}

// Update title
export async function updateMarkerTitle(id, title) {
  const { error } = await supabase
    .from('markers')
    .update({ title })
    .eq('id', id)
  if (error) throw error
}

// Replace video/GIF for an existing marker. Order: upload, switch the row, then delete
// the old file — a failed upload must never leave the marker pointing at a deleted video.
export async function replaceMarkerVideo(marker, newVideoFile) {
  // New file name per replacement, so cached copies of the old video can never be served
  const videoPath = `${marker.id}/video-${Date.now()}.${mediaExtension(newVideoFile)}`
  await uploadFile(BUCKETS.VIDEOS, videoPath, newVideoFile)

  const update = {
    video_url: getPublicUrl(BUCKETS.VIDEOS, videoPath),
    video_path: videoPath,
    media_type: isGifFile(newVideoFile) ? 'gif' : 'video',
  }
  const { error } = await supabase.from('markers').update(update).eq('id', marker.id)
  if (error) {
    await removeFiles([[BUCKETS.VIDEOS, videoPath]])
    throw error
  }

  await removeFiles([[BUCKETS.VIDEOS, marker.video_path]])
  return update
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

  await removeFiles([[BUCKETS.MIND, marker.mind_path]])   // old file is no longer referenced
  return { mind_url: mindUrl, mind_path: mindPath }
}
