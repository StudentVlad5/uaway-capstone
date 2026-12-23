import nodemailer from "nodemailer";

const createTransporter = () => {
  const host = process.env.EMAIL_HOST;
  const port = Number(process.env.EMAIL_PORT || 1025);
  const user = process.env.EMAIL_SEND;
  const pass = process.env.EMAIL_PASSWORD;

  if (!host) return null;

  const config = {
    host,
    port,
    secure: port === 465, // false для Mailpit (1025)
  };

  // Авторизація додається тільки якщо є пароль (для prod)
  if (user && pass) {
    config.auth = { user, pass };
  }

  return nodemailer.createTransport(config);
};

const STATUS_CONFIG = {
  approved: {
    subject: "Ваш профіль спеціаліста схвалено — UAWay.EU",
    title: "Профіль опубліковано",
    color: "#059669",
    message:
      "Ваш профіль спеціаліста успішно пройшов модерацію і тепер видимий для клієнтів на платформі UAWay.EU.",
  },
  pending: {
    subject: "Ваш профіль відправлено на додаткову перевірку — UAWay.EU",
    title: "Потрібна перевірка профілю",
    color: "#d97706",
    message:
      "Під час автоматичної перевірки система виявила нюанси, які потребують додаткової уваги. Будь ласка, перевірте опис та фотографії профілю або дочекайтесь перевірки модератором.",
  },
  suspended: {
    subject: "Ваш профіль спеціаліста тимчасово призупинено — UAWay.EU",
    title: "Профіль призупинено",
    color: "#ea580c",
    message:
      "Ваш профіль тимчасово приховано з публічного каталогу. Після виправлення зазначених зауважень він може бути повторно перевірений та опублікований.",
  },
  blacklisted: {
    subject: "Ваш профіль спеціаліста заблоковано — UAWay.EU",
    title: "Профіль заблоковано",
    color: "#e11d48",
    message:
      "Ваш профіль було заблоковано за порушення правил платформи UAWay.EU. Якщо ви вважаєте, що це помилка, зверніться до підтримки.",
  },
};

export const sendModerationStatusEmail = async ({
  to,
  specialistName = "Спеціалісте",
  status,
  reason = "",
}) => {
  if (!to) return { sent: false, skipped: true, reason: "No recipient email" };

  const transporter = createTransporter();
  if (!transporter) {
    console.warn("[Mail] SMTP не налаштовано — лист модерації пропущено");
    return { sent: false, skipped: true, reason: "SMTP not configured" };
  }

  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  const frontendUrl = process.env.FRONTEND_URL || "https://uaway.eu";
  const dashboardUrl = `${frontendUrl}/profile`;

  const reasonBlock = reason
    ? `
      <div style="margin: 16px 0; padding: 12px 16px; background: #f8fafc; border-left: 4px solid ${config.color}; border-radius: 6px;">
        <strong style="color: #0f172a; font-size: 13px;">Причина / коментар:</strong>
        <p style="margin: 6px 0 0; color: #334155; font-size: 14px; line-height: 1.5;">${reason}</p>
      </div>
    `
    : "";

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1e293b; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: ${config.color}; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">${config.title}</h2>
      </div>
      <div style="padding: 24px;">
        <p style="margin: 0 0 12px; font-size: 15px;">Вітаємо, <strong>${specialistName}</strong>!</p>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
          ${config.message}
        </p>
        ${reasonBlock}
        <a href="${dashboardUrl}" style="display: inline-block; margin-top: 12px; padding: 10px 20px; background: #2563eb; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px;">
          Перейти в кабінет
        </a>
        <p style="margin: 24px 0 0; font-size: 12px; color: #94a3b8;">
          Це автоматичне повідомлення платформи UAWay.EU.
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `UAWay.EU <${process.env.EMAIL_SEND || "noreply@uaway.eu"}>`,
      to,
      subject: config.subject,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Failed to send moderation email:", err.message);
    return { sent: false, error: err.message };
  }
};
