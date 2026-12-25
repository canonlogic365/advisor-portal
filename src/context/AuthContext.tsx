import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { mapMember } from '../lib/mappers'
import { supabase } from '../lib/supabase'
import type { Member } from '../lib/types'

interface AuthContextValue {
  session: Session | null
  user: User | null
  member: Member | null
  loading: boolean
  accessPending: boolean
  signIn: (email: string) => Promise<void>
  signOut: () => Promise<void>
  refreshMember: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function loadMember(email: string | undefined): Promise<Member | null> {
  if (!email) return null
  const { data, error } = await supabase
    .from('ap_members')
    .select('*')
    .eq('email', email.toLowerCase())
    .maybeSingle()
  if (error || !data) return null
  return mapMember(data as Record<string, unknown>)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [member, setMember] = useState<Member | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshMember = useCallback(async () => {
    const current = (await supabase.auth.getSession()).data.session
    const nextMember = await loadMember(current?.user.email)
    if (nextMember && current?.user.id && nextMember.user_id !== current.user.id) {
      await supabase.from('ap_members').update({ user_id: current.user.id }).eq('id', nextMember.id)
      nextMember.user_id = current.user.id
    }
    setMember(nextMember)
  }, [])

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) {
        const nextMember = await loadMember(data.session.user.email)
        if (!active) return
        setMember(nextMember)
      }
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) {
        setMember(null)
        setLoading(false)
        return
      }
      void loadMember(nextSession.user.email).then((nextMember) => {
        if (!active) return
        setMember(nextMember)
        setLoading(false)
      })
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
      },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setMember(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      member,
      loading,
      accessPending: Boolean(session && !member),
      signIn,
      signOut,
      refreshMember,
    }),
    [session, member, loading, signIn, signOut, refreshMember],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
