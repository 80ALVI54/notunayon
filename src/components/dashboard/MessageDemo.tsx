import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Send } from 'lucide-react'
import { api, errorMessage } from '../../api.ts'
import type { MessageThread } from '../../types/index.ts'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import Button from '../ui/Button.tsx'
import EmptyState from '../ui/EmptyState.tsx'
import DashPageHeader from './DashPageHeader.tsx'

export default function MessageDemo() {
  const { t } = useTranslation()
  const [threads, setThreads] = useState<MessageThread[]>([])
  const [activeKey, setActiveKey] = useState('')
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function loadThreads(keepKey?: string) {
    try {
      const data = await api<{ items: MessageThread[] }>('/api/messages/threads')
      setThreads(data.items)
      setActiveKey((current) => {
        const wanted = keepKey ?? current
        if (wanted && data.items.some((thread) => thread.key === wanted)) return wanted
        return data.items[0]?.key || ''
      })
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not load conversations.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api<{ items: MessageThread[] }>('/api/messages/threads')
      .then((data) => {
        if (!active) return
        setThreads(data.items)
        setActiveKey((current) =>
          current && data.items.some((thread) => thread.key === current)
            ? current
            : data.items[0]?.key || '',
        )
        setError('')
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load conversations.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const currentThread = threads.find((thread) => thread.key === activeKey) || threads[0]

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!value.trim() || !currentThread) return
    const text = value.trim()
    setSending(true)
    setError('')
    try {
      await api('/api/messages', {
        method: 'POST',
        body: {
          recipient_id: currentThread.other_id,
          listing_id: currentThread.listing_id || undefined,
          body: text,
        },
      })
      setValue('')
      await loadThreads(currentThread.key)
    } catch (err) {
      setError(errorMessage(err, 'Could not send the message.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Workspace messages"
        title="Conversations"
        text="Message buyers and sellers directly about listings."
      />
      {error ? <p className="mb-2 text-[10px] text-danger">{error}</p> : null}
      {!loading && threads.length === 0 ? (
        <EmptyState
          icon={<Send />}
          title="No conversations yet"
          text="Use “Contact seller” on a listing to start a conversation. Replies will appear here."
        />
      ) : (
        <div className="grid h-[min(570px,calc(100vh-230px))] min-h-[390px] grid-cols-[245px_1fr] overflow-hidden border border-line bg-surface max-md:grid-cols-1">
          <aside className="border-r border-line max-md:flex max-md:overflow-x-auto max-md:border-r-0 max-md:border-b">
            <div className="flex items-center justify-between border-b border-line-soft p-3 max-md:hidden">
              <h3 className="m-0 text-[12px] font-semibold tracking-[-0.03em] text-ink">Messages</h3>
              <button
                className="inline-grid h-9 w-9 place-items-center rounded-[4px] border-0 bg-transparent text-muted hover:bg-surface-tint"
                title="New message"
                onClick={() => void loadThreads()}
              >
                <Plus size={16} />
              </button>
            </div>
            {threads.map((thread) => (
              <button
                className={`grid w-full grid-cols-[31px_1fr_auto] items-center gap-[7px] border-0 border-b border-line-soft p-[11px] text-left max-md:w-auto max-md:min-w-[145px] max-md:grid-cols-[28px_1fr] max-md:border-r ${
                  currentThread?.key === thread.key ? 'bg-surface-tint' : 'bg-surface hover:bg-surface-tint-soft'
                }`}
                key={thread.key}
                onClick={() => setActiveKey(thread.key)}
              >
                <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-surface-tint text-[10px] font-bold text-eyebrow">
                  {thread.other_name.slice(0, 1)}
                </span>
                <span>
                  <b className="block text-[9px] text-ink-soft">{thread.other_name}</b>
                  <small className="mt-[3px] block text-[8px] text-muted">
                    {thread.listing_name
                      ? marketplaceLabel(t, thread.listing_name, { fixed: true })
                      : 'General enquiry'}
                  </small>
                </span>
                <time className="text-[7px] text-subtle max-md:hidden">{thread.last_time}</time>
              </button>
            ))}
          </aside>
          {currentThread ? (
            <section className="flex min-w-0 flex-col">
              <div className="flex items-center gap-2 border-b border-line-soft px-[13px] py-2.5 max-md:px-2.5 max-md:py-[7px]">
                <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-surface-tint text-[10px] font-bold text-eyebrow">
                  {currentThread.other_name.slice(0, 1)}
                </span>
                <div>
                  <b className="block text-[9px] text-ink-soft">{currentThread.other_name}</b>
                  <small className="mt-[3px] block text-[8px] text-muted">
                    {currentThread.listing_name
                      ? `Regarding ${marketplaceLabel(t, currentThread.listing_name, { fixed: true })}`
                      : 'General enquiry'}
                  </small>
                </div>
                <span className="ml-auto inline-flex items-center gap-[5px] text-[8px] text-muted">
                  <i className="inline-block h-1.5 w-1.5 rounded-full bg-sage-dot" /> Active
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-[11px] overflow-y-auto bg-canvas p-[17px]">
                <span className="self-center bg-surface-tint px-[7px] py-[5px] text-[8px] text-muted">
                  Conversation history
                </span>
                {currentThread.messages.map((message, index) => (
                  <div
                    className={`max-w-[74%] px-[11px] py-[9px] ${
                      message.from_self
                        ? 'self-end rounded-[7px_2px_7px_7px] bg-chat-msg-mine'
                        : 'self-start rounded-[2px_7px_7px_7px] bg-chat-msg-bubble'
                    }`}
                    key={`${message.id}-${index}`}
                  >
                    <p className="m-0 text-[9px] leading-[1.7] text-ink-soft">{message.text}</p>
                    <small className="mt-[5px] block text-[7px] text-subtle">
                      {message.from_self ? 'You' : currentThread.other_name} · {message.time}
                    </small>
                  </div>
                ))}
              </div>
              <form className="flex gap-[7px] border-t border-line-soft p-2.5" onSubmit={send}>
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="Write a message…"
                  aria-label="Write a message"
                  className="h-[38px] min-w-0 flex-1 border border-input-border bg-input px-2.5 text-[9px] text-ink outline-none placeholder:text-placeholder"
                />
                <Button type="submit" className="min-h-[37px] max-md:px-2.5" disabled={sending}>
                  <Send size={16} /> {sending ? 'Sending…' : 'Send'}
                </Button>
              </form>
            </section>
          ) : (
            <section className="flex items-center justify-center p-6 text-[10px] text-muted">
              {loading ? 'Loading conversations…' : 'Select a conversation.'}
            </section>
          )}
        </div>
      )}
    </>
  )
}
