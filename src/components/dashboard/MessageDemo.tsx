import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Send } from 'lucide-react'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import Button from '../ui/Button.tsx'
import DashPageHeader from './DashPageHeader.tsx'

interface ChatEntry {
  fromSelf: boolean
  text: string
  time: string
}

interface ContactThread {
  name: string
  material: string
  lastTime: string
  messages: ChatEntry[]
}

const initialThreads: ContactThread[] = [
  {
    name: 'Mrittika Organic Compost',
    material: 'Rice Husk',
    lastTime: '10:24 AM',
    messages: [
      {
        fromSelf: false,
        text: 'Assalamu alaikum. Is the 1.5 MT dry rice husk lot in Godagari still packed in 40 kg PP bags?',
        time: '10:18 AM',
      },
      {
        fromSelf: true,
        text: 'Wa alaikum assalam. Yes, 37 bags are stacked inside the covered mill shed, moisture below 11%.',
        time: '10:21 AM',
      },
      {
        fromSelf: false,
        text: 'Great — we can send a pickup van Thursday at 8 AM for 500 kg and settle via bank transfer after the weighbridge slip.',
        time: '10:24 AM',
      },
    ],
  },
  {
    name: 'GreenFlame Briquette Ltd.',
    material: 'Rice Straw',
    lastTime: 'Yesterday',
    messages: [
      {
        fromSelf: false,
        text: 'Hi, what is the average weight per bale for the Dinajpur Aman straw?',
        time: 'Yesterday, 4:05 PM',
      },
      {
        fromSelf: true,
        text: 'Around 22 kg per bale. They were baled field-dry and kept off the ground on bamboo pallets.',
        time: 'Yesterday, 4:18 PM',
      },
    ],
  },
  {
    name: 'Shobuj Krishi Bio-Inputs',
    material: 'Cattle Manure',
    lastTime: '02 Dec',
    messages: [
      {
        fromSelf: false,
        text: 'Thank you for accepting our 400 kg composted manure offer. Confirming our covered van arrival on Friday.',
        time: '02 Dec, 11:40 AM',
      },
      {
        fromSelf: true,
        text: 'Noted. Gate loading opens at 7:30 AM — ask for Karim at the Bogura farm office.',
        time: '02 Dec, 11:52 AM',
      },
    ],
  },
  {
    name: 'EcoBoard Particle Ltd.',
    material: 'Rice Husk',
    lastTime: '30 Nov',
    messages: [
      {
        fromSelf: false,
        text: 'Can you lock ৳8.5/kg for a 600 kg weekly pilot delivery to our Konabari, Gazipur plant?',
        time: '30 Nov, 3:10 PM',
      },
      {
        fromSelf: true,
        text: 'At ৳8.5/kg ex-mill Rajshahi works; with Gazipur transport included it would be ৳10.2/kg.',
        time: '30 Nov, 3:29 PM',
      },
    ],
  },
]

export default function MessageDemo() {
  const { t } = useTranslation()
  const [active, setActive] = useState(0)
  const [threads, setThreads] = useState<ContactThread[]>(initialThreads)
  const [value, setValue] = useState('')

  const currentThread = threads[active]

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!value.trim()) return
    const text = value.trim()
    setThreads((prev) =>
      prev.map((thread, idx) =>
        idx === active
          ? {
              ...thread,
              lastTime: 'Just now',
              messages: [...thread.messages, { fromSelf: true, text, time: 'Just now' }],
            }
          : thread,
      ),
    )
    setValue('')
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Workspace messages"
        title="Conversations"
        text="Message buyers and sellers directly about listings."
      />
      <div className="grid h-[min(570px,calc(100vh-230px))] min-h-[390px] grid-cols-[245px_1fr] overflow-hidden border border-line bg-surface max-md:grid-cols-1">
        <aside className="border-r border-line max-md:flex max-md:overflow-x-auto max-md:border-r-0 max-md:border-b">
          <div className="flex items-center justify-between border-b border-line-soft p-3 max-md:hidden">
            <h3 className="m-0 text-[12px] font-semibold tracking-[-0.03em] text-ink">Messages</h3>
            <button
              className="inline-grid h-9 w-9 place-items-center rounded-[4px] border-0 bg-transparent text-muted hover:bg-surface-tint"
              title="New message"
              onClick={() => setActive(0)}
            >
              <Plus size={16} />
            </button>
          </div>
          {threads.map((thread, index) => (
            <button
              className={`grid w-full grid-cols-[31px_1fr_auto] items-center gap-[7px] border-0 border-b border-line-soft p-[11px] text-left max-md:w-auto max-md:min-w-[145px] max-md:grid-cols-[28px_1fr] max-md:border-r ${
                active === index ? 'bg-surface-tint' : 'bg-surface hover:bg-surface-tint-soft'
              }`}
              key={thread.name}
              onClick={() => setActive(index)}
            >
              <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-surface-tint text-[10px] font-bold text-eyebrow">
                {thread.name.slice(0, 1)}
              </span>
              <span>
                <b className="block text-[9px] text-ink-soft">{thread.name}</b>
                <small className="mt-[3px] block text-[8px] text-muted">
                  {marketplaceLabel(t, thread.material, { fixed: true })}
                </small>
              </span>
              <time className="text-[7px] text-subtle max-md:hidden">{thread.lastTime}</time>
            </button>
          ))}
        </aside>
        <section className="flex min-w-0 flex-col">
          <div className="flex items-center gap-2 border-b border-line-soft px-[13px] py-2.5 max-md:px-2.5 max-md:py-[7px]">
            <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-surface-tint text-[10px] font-bold text-eyebrow">
              {currentThread.name.slice(0, 1)}
            </span>
            <div>
              <b className="block text-[9px] text-ink-soft">{currentThread.name}</b>
              <small className="mt-[3px] block text-[8px] text-muted">
                Regarding {marketplaceLabel(t, currentThread.material, { fixed: true })}
              </small>
            </div>
            <span className="ml-auto inline-flex items-center gap-[5px] text-[8px] text-muted">
              <i className="inline-block h-1.5 w-1.5 rounded-full bg-sage-dot" /> Active
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-[11px] overflow-y-auto bg-canvas p-[17px]">
            <span className="self-center bg-surface-tint px-[7px] py-[5px] text-[8px] text-muted">
              Today · Active thread
            </span>
            {currentThread.messages.map((message, index) => (
              <div
                className={`max-w-[74%] px-[11px] py-[9px] ${
                  message.fromSelf
                    ? 'self-end rounded-[7px_2px_7px_7px] bg-chat-msg-mine'
                    : 'self-start rounded-[2px_7px_7px_7px] bg-chat-msg-bubble'
                }`}
                key={`${message.text}-${index}`}
              >
                <p className="m-0 text-[9px] leading-[1.7] text-ink-soft">{message.text}</p>
                <small className="mt-[5px] block text-[7px] text-subtle">
                  {message.fromSelf ? 'You' : currentThread.name} · {message.time}
                </small>
              </div>
            ))}
          </div>
          <form
            className="flex gap-[7px] border-t border-line-soft p-2.5"
            onSubmit={send}
          >
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Write a message…"
              aria-label="Write a message"
              className="h-[38px] min-w-0 flex-1 border border-input-border bg-input px-2.5 text-[9px] text-ink outline-none placeholder:text-placeholder"
            />
            <Button type="submit" className="min-h-[37px] max-md:px-2.5">
              <Send size={16} /> Send
            </Button>
          </form>
        </section>
      </div>
    </>
  )
}
