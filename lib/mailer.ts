import nodemailer from 'nodemailer'
import { db } from './db'
import { settings } from './schema'

export type SmtpConfig = {
  enabled: boolean
  host: string
  port: number
  user: string
  pass: string
  fromName: string
  notifyTo: string
}

export function getSmtpConfig(): SmtpConfig {
  const rows = db.select().from(settings).all()
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  return {
    enabled: map.smtp_enabled !== 'false',
    host: map.smtp_host || process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(map.smtp_port || process.env.SMTP_PORT || '465') || 465,
    user: map.smtp_user || process.env.SMTP_USER || '',
    pass: (map.smtp_pass || process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    fromName: map.smtp_from_name || map.site_name || 'Renee Niuvell Spa',
    notifyTo: map.notify_email_to || process.env.NOTIFY_EMAIL_TO || map.smtp_user || process.env.SMTP_USER || '',
  }
}

export async function sendAdminEmail({
  subject,
  html,
  text,
}: {
  subject: string
  html: string
  text: string
}): Promise<{ ok: boolean; error?: string }> {
  const cfg = getSmtpConfig()
  if (!cfg.enabled || !cfg.host || !cfg.user || !cfg.pass || !cfg.notifyTo) {
    return { ok: false, error: 'SMTP is not configured or disabled.' }
  }
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    })
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.user}>`,
      to: cfg.notifyTo,
      subject,
      text,
      html,
    })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function sendCustomerEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string
  subject: string
  html: string
  text: string
}): Promise<{ ok: boolean; error?: string }> {
  const recipient = (to || '').trim()
  if (!recipient || !recipient.includes('@')) {
    return { ok: false, error: 'Customer has no valid email address.' }
  }
  const cfg = getSmtpConfig()
  if (!cfg.enabled || !cfg.host || !cfg.user || !cfg.pass) {
    return { ok: false, error: 'SMTP is not configured or disabled.' }
  }
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    })
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.user}>`,
      to: recipient,
      subject,
      text,
      html,
    })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
