import { getSupabase } from './supabase.service'
import { userService } from './user.service'

const BUCKET = 'gig-images'

export const uploadService = {
  uploadImage,
}

async function uploadImage(file) {
  const supabase = await getSupabase()
  const extension = file.name.split('.').pop().toLowerCase()
  const path = `${userService.getLoggedinUser().id}/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}
