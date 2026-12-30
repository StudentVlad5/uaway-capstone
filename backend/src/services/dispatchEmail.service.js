import transporter from "../config/mailer.js";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const FROM_EMAIL = process.env.EMAIL_SEND || "noreply@uaway.eu";

/**
 * Formats SLA window duration into human-readable text.
 */
function formatSlaWindow(expiresAt) {
  const diffMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const diffMinutes = Math.round(diffMs / 60000);

  if (diffMinutes < 60) {
    return `${diffMinutes} min`;
  }
  const hours = (diffMinutes / 60).toFixed(1).replace(/\.0$/, "");
  return `${hours} h`;
}

/**
 * Sends a service request offer email with one-click Accept / Decline Magic Links.
 */
export async function sendSpecialistOfferEmail({
  specialist,
  serviceRequest,
  offerToken,
  distanceKm,
  expiresAt,
  isReminder = false,
}) {
  if (!specialist.email) {
    console.warn(
      `⚠️ Specialist ${specialist.specialistCode} has no email configured`,
    );
    return {
      status: "SKIPPED",
      reason: "EMAIL_NOT_CONFIGURED",
    };
  }

  const acceptUrl = `${FRONTEND_URL}/uk/service-requests/respond?token=${offerToken}&action=accept`;
  const declineUrl = `${FRONTEND_URL}/uk/service-requests/respond?token=${offerToken}&action=decline`;
  const busyDeclineUrl = `${FRONTEND_URL}/uk/service-requests/respond?token=${offerToken}&action=decline&reason=busy_on_site&setBusy=true`;

  const specialistName =
    specialist.name?.uk || specialist.name?.en || specialist.specialistCode;
  const slaText = formatSlaWindow(expiresAt);

  const subjectPrefix = isReminder ? "⏰ [Нагадування] " : "🛠️ ";
  const subject = `${subjectPrefix}Нове замовлення ${serviceRequest.requestCode} (${distanceKm} км) - ${serviceRequest.title}`;

  const budgetLine = serviceRequest.estimatedBudget
    ? `<strong>Орієнтовний бюджет:</strong> €${serviceRequest.estimatedBudget}`
    : `<strong>Орієнтовний бюджет:</strong> За домовленістю (мін. замовлення €${specialist.minOrder})`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #0f172a; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">UA-Way • Запит на послугу (${serviceRequest.requestCode})</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #cbd5e1;">
          Виконавець: ${specialistName} (${specialist.specialistCode})
        </p>
      </div>

      <div style="padding: 24px;">
        ${
          isReminder
            ? `<p style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 10px 14px; font-size: 14px; margin-top: 0;">
                 <strong>Нагадування:</strong> замовлення ще очікує вашої відповіді. Якщо ви на об'єкті та не можете взяти заявку - натисніть «Відхилити», щоб клієнт не чекав.
               </p>`
            : ""
        }

        <h3 style="margin: 0 0 12px; font-size: 17px; color: #111827;">${serviceRequest.title}</h3>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #374151;">
          ${serviceRequest.description}
        </p>

        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px; background: #f8fafc; border-radius: 8px;">
          <tr>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0;"><strong>Локація:</strong> ${serviceRequest.location.address} (${distanceKm} км від вас)</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0;">${budgetLine}</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0;"><strong>Терміновість:</strong> ${serviceRequest.urgency}</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px;"><strong>Час на відповідь:</strong> ~${slaText} (до ${new Date(expiresAt).toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })})</td>
          </tr>
        </table>

        <p style="font-size: 13px; color: #4b5563; margin-bottom: 16px;">
          Контакти клієнта відкриються одразу після підтвердження замовлення. Реагуйте в один клік:
        </p>

        <div style="text-align: center; margin: 24px 0;">
          <a href="${acceptUrl}" style="display: inline-block; background-color: #16a34a; color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 24px; border-radius: 8px; margin: 4px;">
            ✅ Прийняти замовлення
          </a>
          <a href="${declineUrl}" style="display: inline-block; background-color: #dc2626; color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 24px; border-radius: 8px; margin: 4px;">
            ❌ Відхилити зараз
          </a>
        </div>

        <div style="text-align: center; margin-top: 8px;">
          <a href="${busyDeclineUrl}" style="font-size: 13px; color: #6b7280; text-decoration: underline;">
            Зараз на об'єкті - відхилити та перевести статус у «Зайнятий»
          </a>
        </div>
      </div>
    </div>
  `;

  const info = await transporter.sendMail({
    from: `"UA-Way Service Dispatch" <${FROM_EMAIL}>`,
    to: specialist.email,
    subject,
    html,
  });

  return {
    status: "SENT",
    messageId: info?.messageId ?? null,
  };
}

/**
 * Notifies client when a specialist accepts the request and shares contact details.
 */
export async function sendClientAcceptedEmail({
  clientEmail,
  serviceRequest,
  specialist,
}) {
  if (!clientEmail) return;

  const specialistName =
    specialist.name?.uk || specialist.name?.en || specialist.specialistCode;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #16a34a; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">✅ Виконавець прийняв ваше замовлення ${serviceRequest.requestCode}</h2>
      </div>
      <div style="padding: 24px; font-size: 14px; line-height: 1.6;">
        <p><strong>Виконавець:</strong> ${specialistName} (${specialist.specialistCode})</p>
        <p><strong>Телефон:</strong> ${specialist.phone || "Не вказано"}</p>
        <p><strong>Email:</strong> ${specialist.email || "Не вказано"}</p>
        <p><strong>Задача:</strong> ${serviceRequest.title}</p>
        <p style="margin-top: 16px; color: #4b5563;">
          Виконавець уже отримав ваші контакти (${serviceRequest.clientContact.phone}) та зв'яжеться з вами найближчим часом.
        </p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"UA-Way Platform" <${FROM_EMAIL}>`,
    to: clientEmail,
    subject: `✅ Замовлення ${serviceRequest.requestCode} прийнято - ${specialistName}`,
    html,
  });
}
