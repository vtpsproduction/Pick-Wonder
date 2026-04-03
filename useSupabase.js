// ============================================
// Hooks: Đọc/ghi dữ liệu từ Supabase
// Thay thế window.storage bằng database thật
// ============================================

import { useState, useEffect, useCallback } from 'react'
import { supabase, uploadBase64 } from '../lib/supabase'

// === Hook: Lấy danh sách đội ===
export function useTeams() {
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('teams')
        .select('*')
        .order('id')
      setTeams(data || [])
      setLoading(false)
    })()
  }, [])

  return { teams, loading }
}

// === Hook: Lấy thông tin VĐV (ảnh + trình đã duyệt) ===
export function usePlayers() {
  const [players, setPlayers] = useState({})
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const { data } = await supabase.from('players').select('*')
    const map = {}
    ;(data || []).forEach(p => { map[p.name] = { photo: p.photo_url, rating: p.rating } })
    setPlayers(map)
    setLoading(false)
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const getPlayer = useCallback((name) => players[name] || {}, [players])

  // BTC duyệt → lưu player data
  const savePlayer = useCallback(async (name, photoUrl, rating) => {
    await supabase.from('players').upsert({
      name,
      photo_url: photoUrl,
      rating,
      updated_at: new Date().toISOString()
    })
    await refresh()
  }, [refresh])

  return { players, getPlayer, savePlayer, loading, refresh }
}

// === Hook: Yêu cầu cập nhật (pending updates) ===
export function usePendingUpdates() {
  const [updates, setUpdates] = useState([])

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from('pending_updates')
      .select('*')
      .order('created_at', { ascending: false })
    setUpdates(data || [])
  }, [])

  useEffect(() => { refresh() }, [refresh])

  // VĐV gửi yêu cầu cập nhật
  const submitUpdate = useCallback(async ({ teamId, p1, p2 }) => {
    // Upload ảnh lên Storage
    const p1PhotoUrl = p1.photo ? await uploadBase64('avatars', p1.photo, `team-${teamId}`) : null
    const p2PhotoUrl = p2.photo ? await uploadBase64('avatars', p2.photo, `team-${teamId}`) : null

    await supabase.from('pending_updates').insert({
      team_id: teamId,
      p1_name: p1.name,
      p1_photo_url: p1PhotoUrl,
      p1_rating: p1.rating,
      p2_name: p2.name,
      p2_photo_url: p2PhotoUrl,
      p2_rating: p2.rating,
      status: 'pending'
    })
    await refresh()
  }, [refresh])

  // BTC duyệt / từ chối
  const updateStatus = useCallback(async (id, status) => {
    await supabase
      .from('pending_updates')
      .update({ status })
      .eq('id', id)
    await refresh()
  }, [refresh])

  const pending = updates.filter(u => u.status === 'pending')

  return { updates, pending, submitUpdate, updateStatus, refresh }
}

// === Hook: Khiếu nại ===
export function useComplaints() {
  const [complaints, setComplaints] = useState([])

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from('complaints')
      .select('*')
      .order('created_at', { ascending: false })
    setComplaints(data || [])
  }, [])

  useEffect(() => { refresh() }, [refresh])

  // Gửi khiếu nại mới
  const submitComplaint = useCallback(async ({ targetName, teamId, teamCat, reason, evidenceFiles, links }) => {
    // Upload evidence files
    const evidenceUrls = []
    if (evidenceFiles && evidenceFiles.length > 0) {
      for (const file of evidenceFiles) {
        if (file.data) {
          const url = await uploadBase64('evidence', file.data, `complaint-${Date.now()}`)
          evidenceUrls.push(url)
        }
      }
    }

    await supabase.from('complaints').insert({
      target_name: targetName,
      team_id: teamId,
      team_cat: teamCat,
      reason,
      evidence_urls: evidenceUrls,
      links: links || null,
      status: 'pending'
    })
    await refresh()
  }, [refresh])

  // BTC xử lý khiếu nại
  const resolveComplaint = useCallback(async (id, status) => {
    await supabase
      .from('complaints')
      .update({ status })
      .eq('id', id)
    await refresh()
  }, [refresh])

  const pending = complaints.filter(c => c.status === 'pending')

  return { complaints, pending, submitComplaint, resolveComplaint, refresh }
}
