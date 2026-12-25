import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../api.ts'
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react'
import Button from '../components/ui/Button.tsx'
import { Field } from '../components/ui/FormFields.tsx'
import SuccessState from '../components/ui/SuccessState.tsx'
import { motion } from 'motion/react'
import { fadeUp, revealProps, staggerProps } from '../motion/index.tsx'

export default function Contact() {
  const { t, i18n } = useTranslation()
  const bn = i18n.resolvedLanguage === 'bn'
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setSubmitting(true)
    setError('')
    try {
      await api('/api/contact', {
        method: 'POST',
        body: {
          name: data.get('name')?.toString() || '',
          email: data.get('email')?.toString() || '',
          subject: data.get('subject')?.toString() || '',
          message: data.get('message')?.toString() || '',
        },
      })
      setSent(true)
    } catch (err) {
      setError(errorMessage(err, 'Could not send your message. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-[65vh] bg-canvas pt-[54px] pb-[85px] max-md:pt-[38px] max-md:pb-[60px]">
      <motion.div
        className="mx-auto mb-8 flex w-[min(1190px,calc(100%-64px))] items-end justify-between gap-[22px] max-[1000px]:w-[min(100%-42px,850px)] max-md:mb-[22px] max-md:w-[calc(100%-36px)] max-md:flex-col max-md:items-start max-[420px]:w-[calc(100%-28px)]"
        {...revealProps(0, 16)}
      >
        <div>
          <span className="text-[10px] font-[760] tracking-[0.13em] text-eyebrow uppercase">
            {t('common.contact')}
          </span>
          <h1 className="my-2.5 mb-[9px] max-w-[760px] font-serif text-[clamp(36px,4vw,52px)] leading-[1.08] font-medium tracking-[-0.05em] text-ink max-md:text-[38px]">
            {bn
              ? 'ভালো উপকরণ সংযোগ নিয়ে কথা বলুন।'
              : 'Let’s talk about better material connections.'}
          </h1>
          <p className="m-0 text-[13px] leading-[1.7] text-muted max-md:text-[11px]">
            {bn
              ? 'সরবরাহ, তালিকাভুক্তি বা পরিবহন নিয়ে প্রশ্ন? নিচের ফর্মে আমাদের বার্তা পাঠান।'
              : 'Questions about sourcing, listing, or logistics? Send us a message using the form.'}
          </p>
        </div>
      </motion.div>
      <div className="mx-auto grid w-[min(1190px,calc(100%-64px))] grid-cols-[0.8fr_1.2fr] items-start gap-7 max-[1000px]:w-[min(100%-42px,850px)] max-md:w-[calc(100%-36px)] max-md:grid-cols-1 max-[420px]:w-[calc(100%-28px)]">
        <motion.div className="grid gap-[11px]" {...staggerProps(0.07, 0.06)}>
          <motion.div
            className="flex items-center gap-3 border border-line bg-surface p-[13px]"
            variants={fadeUp}
          >
            <Mail className="h-[35px] w-[35px] rounded-[3px] bg-surface-tint p-[9px] text-eyebrow" />
            <div>
              <span className="block text-[9px] text-subtle">{t('auth.email')}</span>
              <b className="mt-[3px] block text-[11px] text-ink-soft">hello@notunayon.com</b>
              <small className="mt-[3px] block text-[9px] text-muted">
                {bn ? 'গ্রাহক সহায়তা ও সাধারণ প্রশ্ন' : 'General enquiries & marketplace support'}
              </small>
            </div>
          </motion.div>
          <motion.div
            className="flex items-center gap-3 border border-line bg-surface p-[13px]"
            variants={fadeUp}
          >
            <Phone className="h-[35px] w-[35px] rounded-[3px] bg-surface-tint p-[9px] text-eyebrow" />
            <div>
              <span className="block text-[9px] text-subtle">{t('auth.phone')}</span>
              <b className="mt-[3px] block text-[11px] text-ink-soft">+8801900000000</b>
              <small className="mt-[3px] block text-[9px] text-muted">
                {bn ? 'সরবরাহ ও পরিবহন সহায়তা ডেস্ক' : 'Sourcing & logistics support desk'}
              </small>
            </div>
          </motion.div>
          <motion.div
            className="flex items-center gap-3 border border-line bg-surface p-[13px]"
            variants={fadeUp}
          >
            <MapPin className="h-[35px] w-[35px] rounded-[3px] bg-surface-tint p-[9px] text-eyebrow" />
            <div>
              <span className="block text-[9px] text-subtle">{bn ? 'স্মূলে' : 'Based in'}</span>
              <b className="mt-[3px] block text-[11px] text-ink-soft">
                {bn ? 'বাংলাদেশ' : 'Bangladesh'}
              </b>
              <small className="mt-[3px] block text-[9px] text-muted">
                {bn
                  ? 'সারা দেশের কৃষি সম্প্রদায়ের জন্য'
                  : 'Serving agricultural communities nationwide'}
              </small>
            </div>
          </motion.div>
          <motion.div className="border border-line bg-surface p-[18px]" variants={fadeUp}>
            <h3 className="mb-2.5 text-[14px] font-semibold tracking-[-0.035em] text-ink">
              {bn ? 'প্রায়শই জিজ্ঞাসিত' : 'Frequently asked'}
            </h3>
            <details className="border-t border-line-soft py-2.5">
              <summary className="cursor-pointer text-[10px] font-[650] text-ink-soft">
                {bn ? 'তালিকাগুলো যাচাই করা কি?' : 'Are listings verified?'}
              </summary>
              <p className="mt-1.5 mb-0 text-[10px] leading-[1.7] text-muted">
                {bn
                  ? 'বিক্রেতার ব্যবসা যাচাইয়ের পাশাপাশি ক্রেতারা সরাসরি গুণমান ও সংগ্রহের শর্ত নিশ্চিত করে নিতে পারেন।'
                  : 'Business profiles go through verification, and buyers can inspect or confirm batch quality directly with sellers.'}
              </p>
            </details>
            <details className="border-t border-line-soft py-2.5">
              <summary className="cursor-pointer text-[10px] font-[650] text-ink-soft">
                {bn ? 'এখানে লেনদেন কীভাবে হয়?' : 'How do transactions work here?'}
              </summary>
              <p className="mt-1.5 mb-0 text-[10px] leading-[1.7] text-muted">
                {bn
                  ? 'ক্রেতা ও বিক্রেতা সরাসরি অফার, দাম ও সংগ্রহের সময় নির্ধারণ করেন।'
                  : 'Buyers send offers or enquiries directly to sellers, and both parties finalize pricing, pickup, and payment terms.'}
              </p>
            </details>
          </motion.div>
        </motion.div>
        <motion.div
          className="border border-line bg-surface-subtle p-[23px] max-md:p-[17px]"
          {...revealProps(0.08, 14)}
        >
          {sent ? (
            <SuccessState
              title={bn ? 'বার্তা পেয়েছি।' : 'Message received.'}
              text={
                bn
                  ? 'আপনার বার্তার জন্য ধন্যবাদ। আমাদের দল শীঘ্রই যোগাযোগ করবে।'
                  : 'Thanks for reaching out to Notunayon. Our team will follow up shortly.'
              }
            />
          ) : (
            <form className="flex flex-col gap-[13px]" onSubmit={sendMessage}>
              <h2 className="m-0 font-serif text-[22px] font-medium tracking-[-0.035em] text-ink">
                {bn ? 'আমাদের কাছে লিখুন' : 'Send us a message'}
              </h2>
              <p className="m-0 text-[9px] leading-[1.5] text-subtle">
                {bn
                  ? 'সব প্রয়োজনীয় ঘর পূরণ করে আপনার বার্তা পাঠান।'
                  : 'Complete the required fields below to send your enquiry.'}
              </p>
              <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
                <Field label={bn ? 'আপনার নাম' : 'Your name'} name="name" required />
                <Field label={bn ? 'ইমেইল' : 'Email address'} name="email" type="email" required />
              </div>
              <Field
                label={bn ? 'কিসের বিষয়ে যোগাযোগ?' : 'I’m contacting about'}
                name="subject"
                as="select"
                options={
                  bn
                    ? [
                        'উপকরণ সংগ্রহ',
                        'উপ-বর্জ্য তালিকা',
                        'ব্যবসায়িক অংশীদারিত্ব',
                        'পরিবহন ও সরবরাহ',
                        'অন্যান্য',
                      ]
                    : [
                        'Sourcing materials',
                        'Listing by-products',
                        'Business partnership',
                        'Transport and logistics',
                        'Other',
                      ]
                }
              />
              <Field
                label={bn ? 'বার্তা' : 'Message'}
                name="message"
                as="textarea"
                required
                placeholder={
                  bn ? 'আপনার প্রয়োজন সংক্ষেপে লিখুন' : 'Tell us a little about what you need'
                }
              />
              <p className="-mt-1 min-h-0 text-[10px] text-danger">{error}</p>
              <Button type="submit" className="self-start" disabled={submitting}>
                {submitting ? (bn ? 'পাঠানো হচ্ছে…' : 'Sending…') : bn ? 'বার্তা পাঠান' : 'Send message'}{' '}
                <ArrowRight size={17} />
              </Button>
            </form>
          )}
        </motion.div>
      </div>
    </main>
  )
}
