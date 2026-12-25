import { useState, type FormEvent } from 'react'
import { Button, Field, PageHeader, SelectInput, TextInput } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { usePortal } from '../context/PortalContext'
import { formatDateTime } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { MemberRole } from '../lib/types'

export function Settings() {
  const { member } = useAuth()
  const { data, refresh } = usePortal()
  const isAdvisor = member?.role === 'advisor'
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState<MemberRole>('client')
  const [message, setMessage] = useState<string | null>(null)

  async function addMember(event: FormEvent) {
    event.preventDefault()
    const { error } = await supabase.from('ap_members').insert({
      email: email.trim().toLowerCase(),
      display_name: displayName.trim() || null,
      role,
    })
    if (error) setMessage(error.message)
    else {
      setEmail('')
      setDisplayName('')
      setRole('client')
      setMessage('Member added. They can request a magic link with that email.')
      await refresh()
    }
  }

  async function removeMember(id: string, memberEmail: string) {
    if (memberEmail === member?.email) {
      setMessage('You cannot remove your own access from this screen.')
      return
    }
    if (!confirm(`Remove access for ${memberEmail}?`)) return
    const { error } = await supabase.from('ap_members').delete().eq('id', id)
    if (error) setMessage(error.message)
    else await refresh()
  }

  return (
    <div>
      <PageHeader
        title="Access & Settings"
        subtitle="Advisors can add or remove the emails allowed to open this private portal."
      />

      {isAdvisor ? (
        <form className="card mb-6 grid gap-3 p-5 md:grid-cols-4" onSubmit={(event) => void addMember(event)}>
          <Field label="Email">
            <TextInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sister@email.com" />
          </Field>
          <Field label="Display name">
            <TextInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </Field>
          <Field label="Role">
            <SelectInput value={role} onChange={(e) => setRole(e.target.value as MemberRole)}>
              <option value="client">Client</option>
              <option value="advisor">Advisor</option>
            </SelectInput>
          </Field>
          <div className="flex items-end">
            <Button type="submit">Add member</Button>
          </div>
        </form>
      ) : (
        <p className="muted mb-4">Only an advisor can change who has access.</p>
      )}

      {message ? <p className="mb-4">{message}</p> : null}

      <div className="card table-wrap p-2">
        <table className="data">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              <th>Added</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.members.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="font-semibold">{item.display_name || item.email}</div>
                  <div className="muted text-sm">{item.email}</div>
                </td>
                <td className="capitalize">{item.role}</td>
                <td>{formatDateTime(item.created_at)}</td>
                <td>
                  {isAdvisor ? (
                    <Button variant="danger" type="button" onClick={() => void removeMember(item.id, item.email)}>
                      Remove
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
