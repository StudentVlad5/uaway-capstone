import transporter from "../config/mailer.js";

export async function sendStatusEmail(to, status) {
  await transporter.sendMail({
    from: `"Support ukrainians in the Europe (UaWay.EU)" <${process.env.EMAIL_SEND}>`,
    to,
    subject: "Status change",
    html: `
    <h2>Your status on the platform has been changed</h2>
    <p>New status: <b>${status}</b></p>
    </br>
    </br>
    <h2>Ваш статус на платформі змінено</h2>
    <p>Новий статус: <b>${status}</b></p>
      `,
  });
}
export async function sendRegistrationEmail(to, confirmLink) {
  await transporter.sendMail({
    from: `"Support ukrainians in the Europe (UaWay.EU)" <${process.env.EMAIL_SEND}>`,
    to,
    subject: "Notification of successful registration",
    html: `
      <h1>Hello!</h1>
      <p>Please click on the button below to confirm your email:</p>
      <br/>
      <a href="${confirmLink}" style="padding: 10px 20px; background: blue; color: white; text-decoration: none;">
        Confirm mail
      </a>
      <br/>
      <br/>
      <h1>Вітаємо!</h1>
      <p>Будь ласка, натисніть на кнопку нижче, щоб підтвердити пошту:</p>
      <br/>
      <a href="${confirmLink}" style="padding: 10px 20px; background: blue; color: white; text-decoration: none;">
        Підтвердити пошту
      </a>
    `,
  });
}
