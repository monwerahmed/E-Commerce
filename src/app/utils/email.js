/**
 * No real email provider is configured for this project (no SMTP/SES/
 * SendGrid credentials exist anywhere in .env.example), so this logs the
 * email instead of sending it — the same "dummy but functionally
 * complete" approach as MockPaymentProvider. Swapping in a real provider
 * later is a one-function change: replace the body of `sendEmail` with
 * an actual API call; every caller (auth.service.js) already awaits it
 * and doesn't care how it's implemented.
 */
export const sendEmail = async ({ to, subject, body }) => {
  console.log(`\n [MOCK EMAIL] To: ${to}\nSubject: ${subject}\n${body}\n`);
  return { success: true };
};