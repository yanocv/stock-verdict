/**
 * Emails sent by sign-in (#32): the address check after sign-up and the
 * password-reset link. No email service is chosen yet, so locally the link is
 * written to the server log; accounts are off on the live site until one is
 * (`ACCOUNTS_ENABLED`, src/lib/localFeatures.ts).
 */
export type AuthMailKind = 'verify-email' | 'reset-password';

export interface AuthMail {
  kind: AuthMailKind;
  to: string;
  /** The link the member opens; it carries the one-time token */
  url: string;
}

export type AuthMailer = (mail: AuthMail) => Promise<void>;

/** "hana@example.com" → "h***@example.com": tells mails apart in a log without showing the address */
export function maskAddress(address: string): string {
  const at = address.lastIndexOf('@');
  return at > 0 ? `${address[0]}***${address.slice(at)}` : '***';
}

/**
 * Local mailer: prints the link, so a developer can open it from the
 * terminal. In production it never prints the link, which carries a one-time
 * token (anyone who can read the logs could use a reset link to take over the
 * account): only the kind and a masked address.
 */
export const logMailer: AuthMailer = async (mail) => {
  if (process.env.NODE_ENV === 'production') {
    console.warn(`[auth] no email service: a ${mail.kind} mail for ${maskAddress(mail.to)} was not sent`);
    return;
  }
  console.warn(`[auth] no email service, open this link: ${mail.kind} for ${mail.to}: ${mail.url}`);
};

/** Keeps every mail in memory: for tests, which read the link instead of a mailbox. */
export function memoryMailer(): AuthMailer & { sent: AuthMail[]; last(kind: AuthMailKind): AuthMail | undefined } {
  const sent: AuthMail[] = [];
  const mailer = Object.assign(async (mail: AuthMail) => {
    sent.push(mail);
  }, {
    sent,
    last: (kind: AuthMailKind) => [...sent].reverse().find((m) => m.kind === kind),
  });
  return mailer;
}
