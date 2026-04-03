# ============================================
# PICKLE TOURNAMENT - ONE-CLICK SETUP
# Chay file nay trong PowerShell tai folder project
# Lenh: .\setup.ps1
# ============================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  PICKLE TOURNAMENT - AUTO SETUP" -ForegroundColor Cyan  
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Tao thu muc
Write-Host "[1/4] Tao cau truc thu muc..." -ForegroundColor Yellow
@("src","src/lib","src/hooks","public","sql",".github/workflows") | ForEach-Object { New-Item -ItemType Directory -Force -Path $_ | Out-Null }

# --- index.html ---
Write-Host "[2/4] Tao cac file config..." -ForegroundColor Yellow

@'
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <meta name="theme-color" content="#064e3b"/>
  <title>Pickle Tournament</title>
  <style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',-apple-system,sans-serif}</style>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.jsx"></script>
</body>
</html>
'@ | Set-Content -Encoding utf8 "index.html"

# --- vite.config.js ---
@'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ plugins: [react()] })
'@ | Set-Content -Encoding utf8 "vite.config.js"

# --- src/main.jsx ---
@'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>)
'@ | Set-Content -Encoding utf8 "src/main.jsx"

# --- src/lib/supabase.js ---
Write-Host "[3/4] Tao Supabase client..." -ForegroundColor Yellow

@'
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
'@ | Set-Content -Encoding utf8 "src/lib/supabase.js"

# --- src/hooks/useSupabase.js ---
@'
import { useState, useEffect, useCallback } from 'react'
import { supabase, uploadBase64 } from '../lib/supabase'

export function usePlayers() {
  const [players, setPlayers] = useState({})
  const refresh = useCallback(async () => {
    const { data } = await supabase.from('players').select('*')
    const m = {};
    (data||[]).forEach(p => { m[p.name] = { photo: p.photo_url, rating: p.rating } })
    setPlayers(m)
  }, [])
  useEffect(() => { refresh() }, [refresh])
  const getPlayer = useCallback((n) => players[n] || {}, [players])
  const savePlayer = useCallback(async (name, photoUrl, rating) => {
    await supabase.from('players').upsert({ name, photo_url: photoUrl, rating, updated_at: new Date().toISOString() })
    await refresh()
  }, [refresh])
  return { players, getPlayer, savePlayer, refresh }
}

export function usePendingUpdates() {
  const [updates, setUpdates] = useState([])
  const refresh = useCallback(async () => {
    const { data } = await supabase.from('pending_updates').select('*').order('created_at', { ascending: false })
    setUpdates(data || [])
  }, [])
  useEffect(() => { refresh() }, [refresh])
  const submitUpdate = useCallback(async ({ teamId, p1, p2 }) => {
    const p1Url = p1.photo ? await uploadBase64('avatars', p1.photo, 'team-'+teamId) : null
    const p2Url = p2.photo ? await uploadBase64('avatars', p2.photo, 'team-'+teamId) : null
    await supabase.from('pending_updates').insert({ team_id: teamId, p1_name: p1.name, p1_photo_url: p1Url, p1_rating: p1.rating, p2_name: p2.name, p2_photo_url: p2Url, p2_rating: p2.rating, status: 'pending' })
    await refresh()
  }, [refresh])
  const updateStatus = useCallback(async (id, status) => {
    await supabase.from('pending_updates').update({ status }).eq('id', id)
    await refresh()
  }, [refresh])
  return { updates, pending: updates.filter(u => u.status === 'pending'), submitUpdate, updateStatus, refresh }
}

export function useComplaints() {
  const [complaints, setComplaints] = useState([])
  const refresh = useCallback(async () => {
    const { data } = await supabase.from('complaints').select('*').order('created_at', { ascending: false })
    setComplaints(data || [])
  }, [])
  useEffect(() => { refresh() }, [refresh])
  const submitComplaint = useCallback(async ({ targetName, teamId, teamCat, reason, evidenceFiles, links }) => {
    const urls = []
    if (evidenceFiles) for (const f of evidenceFiles) { if (f.data) urls.push(await uploadBase64('evidence', f.data, 'c-'+Date.now())) }
    await supabase.from('complaints').insert({ target_name: targetName, team_id: teamId, team_cat: teamCat, reason, evidence_urls: urls, links: links||null, status: 'pending' })
    await refresh()
  }, [refresh])
  const resolveComplaint = useCallback(async (id, status) => {
    await supabase.from('complaints').update({ status }).eq('id', id)
    await refresh()
  }, [refresh])
  return { complaints, pending: complaints.filter(c => c.status === 'pending'), submitComplaint, resolveComplaint, refresh }
}
'@ | Set-Content -Encoding utf8 "src/hooks/useSupabase.js"

# Di chuyen App.jsx neu co
if (Test-Path "App.jsx") { Move-Item -Force "App.jsx" "src/App.jsx"; Write-Host "  -> Di chuyen App.jsx vao src/" -ForegroundColor Gray }

# --- Kiem tra .env ---
Write-Host "[4/4] Kiem tra .env..." -ForegroundColor Yellow
if (-not (Test-Path ".env")) {
  @'
VITE_SUPABASE_URL=https://xcvjffslpkuraypvywzu.supabase.co
VITE_SUPABASE_ANON_KEY=PASTE_ANON_KEY_VAO_DAY
'@ | Set-Content -Encoding utf8 ".env"
  Write-Host "  -> Tao file .env - CAN PASTE ANON KEY VAO!" -ForegroundColor Red
} else {
  Write-Host "  -> .env da co" -ForegroundColor Gray
}

# Kiem tra App.jsx
if (-not (Test-Path "src/App.jsx")) {
  Write-Host ""
  Write-Host "CANH BAO: Thieu file src/App.jsx!" -ForegroundColor Red
  Write-Host "Download lai file App.jsx tu Claude va bo vao folder src/" -ForegroundColor Red
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  SETUP XONG!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Buoc tiep theo:" -ForegroundColor Cyan
Write-Host "  1. Mo file .env -> paste anon key vao (neu chua)" 
Write-Host "  2. npm install   (neu chua chay)"
Write-Host "  3. npm run dev"
Write-Host "  4. Mo http://localhost:5173"
Write-Host ""
