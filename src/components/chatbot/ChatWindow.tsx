import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Bot, RotateCcw, Sprout, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../motion/index.tsx'
import type { ChatMessageItem } from '../../types/index.ts'
import ChatInput from './ChatInput.tsx'
import ChatMessage, { TypingIndicator } from './ChatMessage.tsx'
import ChatSuggestions from './ChatSuggestions.tsx'

interface ChatWindowProps {
  open: boolean
  messages: ChatMessageItem[]
  typing: boolean
  onClose: () => void
  onClear: () => void
  onSend: (text: string) => void
}

export default function ChatWindow({
  open,
  messages,
  typing,
  onClose,
  onClear,
  onSend,
}: ChatWindowProps) {
  const { t } = useTranslation()
  const prefersReducedMotion = useReducedMotion()
  const conversationRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (open && conversationRef.current) {
      conversationRef.current.scrollTo({
        top: conversationRef.current.scrollHeight,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    }
  }, [open, messages, typing, prefersReducedMotion])

  return (
    <section
      className={`absolute right-0 bottom-[72px] flex h-[min(610px,calc(100dvh-112px))] min-h-[390px] w-[min(390px,calc(100vw-32px))] origin-bottom-right flex-col overflow-hidden rounded-[9px] border border-line bg-chat-bg shadow-[0_20px_58px_rgba(17,42,27,0.24)] transition-[opacity,translate,scale,visibility] duration-200 motion-reduce:transition-none max-[600px]:fixed max-[600px]:right-2.5 max-[600px]:bottom-[calc(77px+env(safe-area-inset-bottom))] max-[600px]:h-[min(620px,calc(100dvh-102px-env(safe-area-inset-bottom)))] max-[600px]:min-h-[340px] max-[600px]:w-[calc(100vw-20px)] max-[600px]:rounded-[8px] ${
        open
          ? 'visible pointer-events-auto translate-y-0 scale-100 opacity-100'
          : 'invisible pointer-events-none translate-y-[15px] scale-[0.98] opacity-0'
      }`}
      aria-label={t('chatbot.name')}
      aria-hidden={!open}
      inert={!open}
    >
      <header className="flex min-h-[76px] items-center gap-[11px] bg-forest px-[13px] py-3 text-white">
        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[12px_12px_12px_4px] bg-chat-logo-bg text-chat-logo-fg">
          <Sprout size={21} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <b className="text-[15px] tracking-[-0.02em] text-white">{t('chatbot.name')}</b>
          <span className="truncate text-[9px] text-white/80">{t('chatbot.subtitle')}</span>
          <small className="inline-flex items-center gap-[5px] text-[9px] text-topline">
            <i className="h-1.5 w-1.5 rounded-full bg-chat-online shadow-[0_0_0_3px_rgba(151,192,140,0.13)]" />{' '}
            {t('chatbot.online')}
          </small>
        </div>
        <div className="flex items-center gap-[3px]">
          <motion.button
            type="button"
            onClick={onClear}
            aria-label={t('chatbot.clear')}
            title={t('chatbot.clear')}
            className="grid h-[33px] w-[33px] place-items-center rounded-[4px] border-0 bg-transparent text-white/[0.86] hover:bg-white/[0.12] hover:text-white focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-sage-ring"
            whileHover={prefersReducedMotion ? undefined : { scale: 1.06 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
          >
            <RotateCcw size={16} />
          </motion.button>
          <motion.button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            title={t('common.close')}
            className="grid h-[33px] w-[33px] place-items-center rounded-[4px] border-0 bg-transparent text-white/[0.86] hover:bg-white/[0.12] hover:text-white focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-sage-ring"
            whileHover={prefersReducedMotion ? undefined : { scale: 1.06 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
          >
            <X size={18} />
          </motion.button>
        </div>
      </header>

      <div className="flex min-h-[34px] items-center gap-[7px] border-b border-line bg-surface-tint px-[13px] text-[9px] text-muted">
        <Bot size={14} className="shrink-0 text-eyebrow" /> {t('chatbot.demoNote')}
      </div>

      <div
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain bg-chat-bg px-[13px] pt-[17px] pb-[15px] [scrollbar-width:thin] motion-reduce:scroll-auto"
        ref={conversationRef}
        aria-live="polite"
      >
        {messages.map((message) => (
          <div key={message.id}>
            <ChatMessage message={message} />
            {message.id === messages[0]?.id &&
              message.role === 'assistant' &&
              messages.length === 1 && <ChatSuggestions onSelect={onSend} />}
          </div>
        ))}
        {typing && <TypingIndicator />}
      </div>

      <footer className="border-t border-line bg-chat-bg px-3 pt-2.5 pb-[9px]">
        <ChatInput disabled={typing} onSend={onSend} />
        <span className="mt-1.5 block text-center text-[8px] text-chat-meta [&_i]:px-0.5 [&_i]:not-italic">
          {t('chatbot.enterHint')}
        </span>
      </footer>
    </section>
  )
}
