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
