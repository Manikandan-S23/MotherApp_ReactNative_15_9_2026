// No real email/SMS provider is wired up yet. For now the reset code is
// written to the server console so you can test the full flow locally.
// Swap this out for something like Resend, SendGrid, or Twilio when you're
// ready to actually deliver codes to users.
function sendResetCode(email, code) {
  console.log(`\n[password-reset] code for ${email}: ${code}\n`);
}

module.exports = { sendResetCode };
