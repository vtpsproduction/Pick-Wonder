import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = createClient(url, key)
export async function uploadBase64(bucket, base64, path) {
  const res = await fetch(base64)
  const blob = await res.blob()
  const ext = blob.type.split('/')[1] || 'jpg'
  const fileName = path + '/' + Date.now() + '.' + ext
  const { error } = await supabase.storage.from(bucket).upload(fileName, blob, { contentType: blob.type })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(fileName).data.publicUrl
}
