import { getSupabase } from './supabase.service'
import { userService } from './user.service'

const BUCKET = 'gig-images'

export const uploadService = {
  uploadImage,
  uploadFile,
}

async function uploadImage(file) {
  return uploadFile(file, BUCKET)
}

async function uploadFile(file, bucket) {
  const supabase = await getSupabase()
  const extension = file.name.split('.').pop().toLowerCase()
  const path = `${userService.getLoggedinUser().id}/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}
