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

/** Local mailer: prints the link, so a developer can open it from the terminal. */
export const logMailer: AuthMailer = async (mail) => {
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
