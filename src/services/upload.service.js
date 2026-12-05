import { getSupabase } from './supabase.service'
import { userService } from './user.service'

const BUCKET = 'gig-images'
const DELIVERY_BUCKET = 'deliveries'

export const uploadService = {
  uploadImage,
  uploadDeliveryFile,
}

async function uploadImage(file) {
  return uploadToBucket(file, BUCKET)
}

async function uploadDeliveryFile(file) {
  return uploadToBucket(file, DELIVERY_BUCKET)
}

async function uploadToBucket(file, bucket) {
  const supabase = await getSupabase()
  const extension = file.name.split('.').pop()?.toLowerCase() || 'bin'
  const path = `${userService.getLoggedinUser().id}/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}
