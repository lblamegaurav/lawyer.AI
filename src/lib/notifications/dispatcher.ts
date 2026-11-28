import nodemailer from "nodemailer";
import {
  getSmtpEnv,
  getSupportContact,
  getTwilioEnv,
  isDevOtpPreviewEnabled,
  isSmtpConfigured,
  isTwilioConfigured,
} from "@/lib/env";

async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const smtp = getSmtpEnv();
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  await transporter.sendMail({
    from: smtp.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}

async function sendSms(params: { to: string; body: string }): Promise<void> {
  const twilio = getTwilioEnv();
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    twilio.accountSid
  )}/Messages.json`;

  const auth = Buffer.from(`${twilio.accountSid}:${twilio.authToken}`, "utf8").toString(
    "base64"
  );

  const form = new URLSearchParams();
  form.set("To", params.to);
  form.set("From", twilio.fromNumber);
  form.set("Body", params.body);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Twilio SMS dispatch failed (${response.status}): ${errText.slice(0, 200)}`);
  }
}

export interface DispatchOtpResult {
  deliveredVia: "smtp" | "twilio" | "local_preview";
  devOtpCode?: string;
}

export async function dispatchOtpCode(params: {
  channel: "email" | "sms";
  target: string;
  code: string;
  purpose: "registration" | "login_2fa";
}): Promise<DispatchOtpResult> {
  const label =
    params.purpose === "registration"
      ? "Counsel Onboarding Verification"
      : "Counsel Portal Sign-In Verification";

  if (params.channel === "email") {
    if (!isSmtpConfigured()) {
      if (!isDevOtpPreviewEnabled()) {
        getSmtpEnv(); // Throws explicit missing SMTP config error
      }
      console.info(
        `[LexVerify Local OTP][EMAIL] target=${params.target} purpose=${params.purpose} code=${params.code}`
      );
      return { deliveredVia: "local_preview", devOtpCode: params.code };
    }

    await sendEmail({
      to: params.target,
      subject: `[LexVerify] ${params.code} — ${label} Code`,
      text: `Your LexVerify 6-digit verification code is ${params.code}. This code expires in 10 minutes. Do not share it with anyone.`,
      html: `
        <div style="font-family: 'Helvetica Neue', Arial, sans-serif; background:#F9F8F6; padding:32px; color:#18181B;">
          <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E5E4E0; padding:28px;">
            <p style="font-family:monospace; font-size:11px; letter-spacing:0.12em; color:#57534E; text-transform:uppercase; margin:0 0 12px;">
              LEXVERIFY · ${label}
            </p>
            <p style="font-size:15px; line-height:1.6; margin:0 0 20px;">
              Enter the following 6-digit verification code to verify your email address:
            </p>
            <div style="font-family:monospace; font-size:28px; font-weight:600; letter-spacing:0.25em; background:#EFF4F8; color:#2B5B84; border:1px solid #E5E4E0; padding:16px; text-align:center; margin:0 0 20px;">
              ${params.code}
            </div>
            <p style="font-size:13px; color:#57534E; margin:0;">
              Valid for 10 minutes. If you did not request this verification, disregard this notice.
            </p>
          </div>
        </div>
      `,
    });
    return { deliveredVia: "smtp" };
  }

  if (!isTwilioConfigured()) {
    if (!isDevOtpPreviewEnabled()) {
      getTwilioEnv(); // Throws explicit missing Twilio config error
    }
    console.info(
      `[LexVerify Local OTP][SMS] target=${params.target} purpose=${params.purpose} code=${params.code}`
    );
    return { deliveredVia: "local_preview", devOtpCode: params.code };
  }

  await sendSms({
    to: params.target,
    body: `LexVerify ${label} OTP: ${params.code}. Valid for 10 minutes. Never share this code.`,
  });
  return { deliveredVia: "twilio" };
}

export interface NotificationHookResult {
  emailSent: boolean;
  smsSent: boolean;
  warnings: string[];
}

export async function dispatchVerificationDecisionNotification(params: {
  email: string;
  mobileNumber: string;
  fullName: string;
  barEnrollmentNumber: string;
  decision: "approved" | "rejected" | "suspended" | "reinstated";
  reason?: string;
}): Promise<NotificationHookResult> {
  const support = getSupportContact();
  const warnings: string[] = [];
  let emailSent = false;
  let smsSent = false;

  const subjectMap = {
    approved: `[LexVerify] Bar Credentials Verified — ${params.barEnrollmentNumber}`,
    rejected: `[LexVerify] Action Required: Verification Application Returned`,
    suspended: `[LexVerify] Account Status Notice: Practice Access Suspended`,
    reinstated: `[LexVerify] Practice Access Reinstated — ${params.barEnrollmentNumber}`,
  };

  const bodyMap = {
    approved: `Dear Advocate ${params.fullName}, your Bar Enrollment (${params.barEnrollmentNumber}) has been verified by the Registry. Your Verified Counsel Dashboard is now unlocked.`,
    rejected: `Dear Advocate ${params.fullName}, your verification application (${params.barEnrollmentNumber}) could not be approved. Reason: ${params.reason ?? "See portal details"}. Please sign in to upload corrected documents and resubmit.`,
    suspended: `Dear Advocate ${params.fullName}, your verified counsel account (${params.barEnrollmentNumber}) has been suspended. Reason: ${params.reason ?? "Compliance review"}. Contact ${support.email} for assistance.`,
    reinstated: `Dear Advocate ${params.fullName}, your verified counsel account (${params.barEnrollmentNumber}) has been reinstated. Reason: ${params.reason ?? "Compliance cleared"}.`,
  };

  const textBody = bodyMap[params.decision];

  if (isSmtpConfigured()) {
    try {
      await sendEmail({
        to: params.email,
        subject: subjectMap[params.decision],
        text: textBody,
        html: `
          <div style="font-family:'Helvetica Neue',Arial,sans-serif;background:#F9F8F6;padding:32px;color:#18181B;">
            <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E4E0;padding:28px;">
              <p style="font-family:monospace;font-size:11px;letter-spacing:0.12em;color:#57534E;text-transform:uppercase;margin:0 0 12px;">
                LEXVERIFY REGISTRY NOTICE · ${params.barEnrollmentNumber}
              </p>
              <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">${textBody}</p>
              <p style="font-size:12px;color:#57534E;border-top:1px solid #E5E4E0;padding-top:14px;margin:0;">
                Compliance Desk: ${support.email} · ${support.phone}
              </p>
            </div>
          </div>
        `,
      });
      emailSent = true;
    } catch (err) {
      warnings.push(err instanceof Error ? err.message : "Email dispatch failed");
    }
  } else {
    console.info(`[LexVerify Local Email Hook][${params.decision}] to=${params.email} :: ${textBody}`);
    warnings.push("SMTP not configured; email notice logged to local server console.");
  }

  if (isTwilioConfigured()) {
    try {
      await sendSms({
        to: params.mobileNumber,
        body: textBody,
      });
      smsSent = true;
    } catch (err) {
      warnings.push(err instanceof Error ? err.message : "SMS dispatch failed");
    }
  } else {
    console.info(`[LexVerify Local SMS Hook][${params.decision}] to=${params.mobileNumber} :: ${textBody}`);
    warnings.push("Twilio not configured; SMS notice logged to local server console.");
  }

  return { emailSent, smsSent, warnings };
}
