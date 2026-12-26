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

export async function sendServiceRequestStatusEmail(
  to,
  { requestCode, title, status, reason, agreedPrice },
) {
  await transporter.sendMail({
    from: `"Support ukrainians in the Europe (UaWay.EU)" <${process.env.EMAIL_SEND}>`,
    to,
    subject: `Order ${requestCode}: status changed to ${status}`,
    html: `
      <h2>Your order status has been updated</h2>
      <p>Order: <b>${requestCode}</b> (${title})</p>
      <p>New status: <b>${status}</b></p>
      ${agreedPrice ? `<p>Agreed price: <b>€${agreedPrice}</b></p>` : ""}
      ${reason ? `<p>Reason: ${reason}</p>` : ""}
      <br/>
      <h2>Статус вашого замовлення змінено</h2>
      <p>Замовлення: <b>${requestCode}</b> (${title})</p>
      <p>Новий статус: <b>${status}</b></p>
      ${agreedPrice ? `<p>Узгоджена ціна: <b>€${agreedPrice}</b></p>` : ""}
      ${reason ? `<p>Причина: ${reason}</p>` : ""}
    `,
  });
}

export async function sendTicketOrderStatusEmail(
  to,
  { orderId, userName, status, bookingSeats, priceTotal },
) {
  const shortId = String(orderId).slice(-6).toUpperCase();
  await transporter.sendMail({
    from: `"Support ukrainians in the Europe (UaWay.EU)" <${process.env.EMAIL_SEND}>`,
    to,
    subject: `Ticket order #${shortId}: ${status}`,
    html: `
      <h2>Hello ${userName}!</h2>
      <p>Your ticket order <b>#${shortId}</b> status has been updated to: <b>${status}</b></p>
      <p>Seats: <b>${bookingSeats}</b> · Total: <b>€${priceTotal}</b></p>
      <br/>
      <h2>Вітаємо, ${userName}!</h2>
      <p>Статус вашого замовлення квитків <b>#${shortId}</b> змінено на: <b>${status}</b></p>
      <p>Місць: <b>${bookingSeats}</b> · Разом: <b>€${priceTotal}</b></p>
    `,
  });
}
