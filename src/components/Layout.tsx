import { Menu, Moon, Sun, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import type { ViewId } from '../lib/types'
import { VIEWS } from '../lib/views'
import { Button } from './ui'

export function Layout({
  view,
  onNavigate,
  children,
}: {
  view: ViewId
  onNavigate: (view: ViewId) => void
  children: ReactNode
}) {
  const { member, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [open, setOpen] = useState(false)

  const nav = (
    <nav className="flex flex-col gap-1">
      {VIEWS.map((item) => {
        const active = item.id === view
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onNavigate(item.id)
              setOpen(false)
            }}
            className="rounded-xl px-3 py-2 text-left"
            style={{
              background: active ? 'var(--accent-soft)' : 'transparent',
              color: active ? 'var(--accent)' : 'var(--ink)',
            }}
          >
            <div className="font-semibold">{item.label}</div>
            <div className="muted text-xs">{item.hint}</div>
          </button>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen">
      <header
        className="sticky top-0 z-30 border-b px-4 py-3 backdrop-blur"
        style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)', borderColor: 'var(--line)' }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button className="btn btn-secondary lg:hidden" type="button" onClick={() => setOpen((v) => !v)}>
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <div className="serif text-lg">Advisor Portal</div>
              <div className="muted text-xs">Private planning workspace</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold">{member?.display_name || member?.email}</div>
              <div className="muted text-xs capitalize">{member?.role}</div>
            </div>
            <Button variant="secondary" type="button" onClick={toggleTheme} aria-label="Toggle color theme">
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </Button>
            <Button variant="secondary" type="button" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[240px_1fr]">
        <aside className="card hidden h-fit p-3 lg:block">{nav}</aside>
        {open ? <div className="card p-3 lg:hidden">{nav}</div> : null}
        <main>{children}</main>
      </div>
    </div>
  )
}
