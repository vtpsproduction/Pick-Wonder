// ============================================
// Supabase Client
// Kết nối đến Supabase backend
// ============================================

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY trong .env')
}

export const supabase = createClient(supabaseUrl, supabaseKey)

// === Helper: Upload ảnh lên Storage ===
export async function uploadImage(bucket, file, path) {
  const ext = file.name.split('.').pop()
  const fileName = `${path}/${Date.now()}.${ext}`

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(fileName, file, { cacheControl: '3600', upsert: false })

  if (error) throw error

  const { data: urlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(fileName)

  return urlData.publicUrl
}

// === Helper: Upload base64 image ===
export async function uploadBase64(bucket, base64, path) {
  // Chuyển base64 thành Blob
  const res = await fetch(base64)
  const blob = await res.blob()
  const ext = blob.type.split('/')[1] || 'jpg'
  const fileName = `${path}/${Date.now()}.${ext}`

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(fileName, blob, { contentType: blob.type, cacheControl: '3600' })

  if (error) throw error

  const { data: urlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(fileName)

  return urlData.publicUrl
}
