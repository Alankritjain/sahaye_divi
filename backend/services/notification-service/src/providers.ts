import axios from 'axios';
import * as nodemailer from 'nodemailer';

export interface DeliveryResult {
  channel: 'email' | 'sms' | 'whatsapp';
  status: 'SENT' | 'NOT_CONFIGURED' | 'FAILED';
  reason?: string;
}

export async function sendEmailIfConfigured(
  to: string | undefined,
  subject: string,
  text: string,
): Promise<DeliveryResult> {
  if (!to || !process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return {
      channel: 'email',
      status: 'NOT_CONFIGURED',
      reason: 'Missing SMTP_HOST / SMTP_USER / SMTP_PASS credentials',
    };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || 'noreply@sahaye.in',
      to,
      subject,
      text,
    });
    return { channel: 'email', status: 'SENT' };
  } catch (err) {
    return {
      channel: 'email',
      status: 'FAILED',
      reason: err instanceof Error ? err.message : 'SMTP error',
    };
  }
}

export async function sendSmsIfConfigured(
  toPhone: string | undefined,
  body: string,
): Promise<DeliveryResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!toPhone || !sid || !token || !from) {
    return {
      channel: 'sms',
      status: 'NOT_CONFIGURED',
      reason: 'Missing TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER',
    };
  }
  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    await axios.post(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      new URLSearchParams({ To: toPhone, From: from, Body: body }),
      {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 4000,
      },
    );
    return { channel: 'sms', status: 'SENT' };
  } catch (err) {
    return {
      channel: 'sms',
      status: 'FAILED',
      reason: err instanceof Error ? err.message : 'SMS provider error',
    };
  }
}

export async function sendWhatsAppIfConfigured(
  toPhone: string | undefined,
  body: string,
): Promise<DeliveryResult> {
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!toPhone || !token || !phoneNumberId) {
    return {
      channel: 'whatsapp',
      status: 'NOT_CONFIGURED',
      reason: 'Missing WHATSAPP_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID',
    };
  }
  try {
    await axios.post(
      `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'text',
        text: { body },
      },
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 4000,
      },
    );
    return { channel: 'whatsapp', status: 'SENT' };
  } catch (err) {
    return {
      channel: 'whatsapp',
      status: 'FAILED',
      reason: err instanceof Error ? err.message : 'WhatsApp Cloud API error',
    };
  }
}
