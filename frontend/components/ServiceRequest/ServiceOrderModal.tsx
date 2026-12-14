"use client";

import { useState, useMemo } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import {
  X,
  Send,
  MapPin,
  Clock,
  Euro,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Navigation,
  ShieldCheck,
  Info,
} from "lucide-react";
import { createServiceRequest } from "@/helper/api/serviceRequestApi";

const DEFAULT_CONSULTATION_FEE = 37;

interface ServiceOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  specialist: {
    _id: string;
    specialistCode?: string;
    category: string;
    minOrder?: number | string;
    calloutFee?: number | string | null;
    location?: {
      address?: string;
      city?: string;
      lat?: number;
      lng?: number;
    };
  };
  specialistName: string;
  locale: string;
}

const CITY_PRESETS: Record<string, { lat: number; lng: number }> = {
  Amsterdam: { lat: 52.3676, lng: 4.9041 },
  Rotterdam: { lat: 51.9244, lng: 4.4777 },
  "Den Haag": { lat: 52.0705, lng: 4.3007 },
  Utrecht: { lat: 52.0907, lng: 5.1214 },
  Eindhoven: { lat: 51.4416, lng: 5.4697 },
  Hoorn: { lat: 52.6424, lng: 5.0597 },
  Haarlem: { lat: 52.3874, lng: 4.6462 },
};

const LABELS: Record<string, Record<string, string>> = {
  uk: {
    modalTitle: "Замовити послугу",
    subtitle:
      "Контакти відкриються одразу після підтвердження заявки виконавцем",
    taskTitle: "Короткий заголовок задачі",
    taskTitlePlaceholder: "Напр.: Заміна електрощитка або ремонт крана",
    description: "Опис робіт",
    descriptionPlaceholder:
      "Опишіть деталі задачі, зручний час або особливі умови...",
    city: "Місто",
    address: "Адреса виконання робіт",
    addressPlaceholder: "Вулиця, номер будинку, поштовий індекс",
    useMyLocation: "Моя геолокація",
    urgency: "Терміновість",
    urgent_now: "Терміново (відповідь ~35 хв)",
    today: "Сьогодні (відповідь ~2 год)",
    scheduled: "Планово (відповідь ~6 год)",
    budget: "Орієнтовний бюджет (€)",
    contactName: "Ваше ім'я",
    contactPhone: "Ваш телефон для зв'язку",
    messenger: "Зручний спосіб зв'язку",
    termsTitle: "Виїзд та консультація (онлайн / на місці)",
    feePaidBadge: "Консультація / виїзд: €{fee}",
    feeFreeBadge: "Виїзд / консультація: €0 (безкоштовно)",
    statusConfirmed: "Підтверджено",
    statusPending: "Потрібне підтвердження",
    calloutPaidText:
      "Я підтверджую, що вартість виїзду або онлайн-консультації становить €{fee}. Ця сума входить у вартість ремонту, або оплачується окремо у разі відмови від робіт після огляду/консультації.",
    agreementNote:
      "Я погоджуюсь із передачею моїх контактів виконавцю після підтвердження заявки майстром. Я розумію, що обговорення остаточної вартості робіт відбувається на місці.",
    confirmRequired:
      "Будь ласка, підтвердіть вартість виїзду або консультації перед відправкою.",
    submitBtn: "Надіслати замовлення",
    submitting: "Відправка...",
    successTitle: "Замовлення успішно створено!",
    successDesc:
      "Заявку надіслано виконавцю. Ви отримаєте сповіщення, щойно її буде підтверджено.",
    closeBtn: "Закрити",
    authRequired: "Будь ласка, увійдіть в акаунт, щоб оформити замовлення.",
  },
  en: {
    modalTitle: "Request a Service",
    subtitle:
      "Contact details will be unlocked immediately after the specialist accepts",
    taskTitle: "Short task title",
    taskTitlePlaceholder: "e.g., Fuse box replacement or leak repair",
    description: "Task description",
    descriptionPlaceholder:
      "Describe what needs to be done, preferred time, or details...",
    city: "City",
    address: "Service address",
    addressPlaceholder: "Street, house number, postal code",
    useMyLocation: "Use my GPS",
    urgency: "Urgency",
    urgent_now: "Urgent (~35 min response)",
    today: "Today (~2 h response)",
    scheduled: "Scheduled (~6 h response)",
    budget: "Estimated budget (€)",
    contactName: "Your name",
    contactPhone: "Your phone number",
    messenger: "Preferred contact channel",
    termsTitle: "Call-out & Consultation (Online / On-site)",
    feePaidBadge: "Consultation / call-out: €{fee}",
    feeFreeBadge: "Call-out / consultation: €0 (Free)",
    statusConfirmed: "Confirmed",
    statusPending: "Confirmation required",
    calloutPaidText:
      "I confirm that the call-out or online consultation fee is €{fee}. This amount is deducted from the repair total, or paid separately if I decline the work after inspection/consultation.",
    agreementNote:
      "I agree to share my contact details with the specialist after the request is confirmed. I understand that the final cost of work is discussed and agreed on site.",
    confirmRequired:
      "Please confirm the call-out or consultation fee before submitting.",
    submitBtn: "Send Service Request",
    submitting: "Sending...",
    successTitle: "Service Request Sent!",
    successDesc:
      "The specialist has been notified. You will receive an email once accepted.",
    closeBtn: "Close",
    authRequired: "Please log in to your account to submit a service request.",
  },
  nl: {
    modalTitle: "Dienst aanvragen",
    subtitle:
      "Contactgegevens worden direct zichtbaar nadat de vakman uw aanvraag accepteert",
    taskTitle: "Korte titel van de klus",
    taskTitlePlaceholder: "Bijv.: Groepenkast vervangen of lekkage verhelpen",
    description: "Omschrijving van de werkzaamheden",
    descriptionPlaceholder:
      "Beschrijf de klus, gewenste datum of bijzonderheden...",
    city: "Stad",
    address: "Adres van uitvoering",
    addressPlaceholder: "Straatnaam, huisnummer, postcode",
    useMyLocation: "Mijn locatie",
    urgency: "Urgentie",
    urgent_now: "Spoed (~35 min reactietijd)",
    today: "Vandaag (~2 uur reactietijd)",
    scheduled: "Gepland (~6 uur reactietijd)",
    budget: "Geschat budget (€)",
    contactName: "Uw naam",
    contactPhone: "Uw telefoonnummer",
    messenger: "Voorkeur contactkanaal",
    termsTitle: "Voorrijkosten & Consult (Online / Op locatie)",
    feePaidBadge: "Consult / voorrijkosten: €{fee}",
    feeFreeBadge: "Voorrijkosten / consult: €0 (Gratis)",
    statusConfirmed: "Bevestigd",
    statusPending: "Bevestiging vereist",
    calloutPaidText:
      "Ik bevestig dat de kosten voor voorrijden of een online consult €{fee} bedragen. Dit bedrag wordt verrekend met de reparatie, of apart betaald als ik na inspectie afzie van de klus.",
    agreementNote:
      "Ik ga ermee akkoord dat mijn contactgegevens na bevestiging van de aanvraag met de vakman worden gedeeld. Ik begrijp dat de definitieve prijs van de werkzaamheden op locatie wordt besproken.",
    confirmRequired:
      "Bevestig eerst de kosten voor voorrijden of consult voordat u verstuurt.",
    submitBtn: "Aanvraag versturen",
    submitting: "Versturen...",
    successTitle: "Aanvraag verzonden!",
    successDesc:
      "De vakman heeft uw aanvraag ontvangen. U krijgt bericht zodra deze is geaccepteerd.",
    closeBtn: "Sluiten",
    authRequired: "Log eerst in om een dienst aan te vragen.",
  },
};

export default function ServiceOrderModal({
  isOpen,
  onClose,
  specialist,
  specialistName,
  locale,
}: ServiceOrderModalProps) {
  const t = LABELS[locale] || LABELS.en;

  const idempotencyKey = useMemo(
    () =>
      `req_${specialist._id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    [specialist._id],
  );

  // Resolve fee: explicit 0 stays 0 (free, no checkbox), missing/null falls back to DEFAULT_CONSULTATION_FEE (37)
  const effectiveCalloutFee = useMemo(() => {
    const raw = specialist.calloutFee;
    if (raw === undefined || raw === null || String(raw).trim() === "") {
      return DEFAULT_CONSULTATION_FEE;
    }
    const cleaned = String(raw).replace(/[^\d.]/g, "");
    if (cleaned === "") {
      return DEFAULT_CONSULTATION_FEE;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed >= 0
      ? parsed
      : DEFAULT_CONSULTATION_FEE;
  }, [specialist.calloutFee]);

  const isPaidConsultation = effectiveCalloutFee > 0;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState(specialist.location?.city || "Amsterdam");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: specialist.location?.lat || 52.3676,
    lng: specialist.location?.lng || 4.9041,
  });
  const [urgency, setUrgency] = useState<"urgent_now" | "today" | "scheduled">(
    "scheduled",
  );
  const [estimatedBudget, setEstimatedBudget] = useState<string>(
    specialist.minOrder
      ? String(specialist.minOrder).replace(/[^\d.]/g, "")
      : "",
  );
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [preferredMessenger, setPreferredMessenger] = useState("whatsapp");
  const [termsConfirmed, setTermsConfirmed] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCityChange = (selectedCity: string) => {
    setCity(selectedCity);
    if (CITY_PRESETS[selectedCity]) {
      setCoords(CITY_PRESETS[selectedCity]);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setErrorMsg(
          "Unable to access browser GPS. Please select a city from the list.",
        );
      },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isPaidConsultation && !termsConfirmed) {
      setErrorMsg(t.confirmRequired);
      return;
    }

    const token = Cookies.get("accessToken");
    if (!token) {
      setErrorMsg(t.authRequired);
      return;
    }

    setIsLoading(true);
    try {
      const data = await createServiceRequest(
        token,
        {
          dispatchMode: "direct",
          targetSpecialistId: specialist._id,
          category: specialist.category,
          title: title.trim(),
          description: description.trim(),
          urgency,
          estimatedBudget: estimatedBudget
            ? Number(estimatedBudget)
            : undefined,
          location: {
            city,
            address: `${address.trim()}, ${city}`,
            lat: coords.lat,
            lng: coords.lng,
          },
          clientContact: {
            name: contactName.trim(),
            phone: contactPhone.trim(),
            preferredMessenger,
          },
        },
        idempotencyKey,
      );
      setCreatedCode(data.serviceRequest?.requestCode || "REQ-CREATED");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message);
      } else {
        setErrorMsg("Failed to submit request");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-ua-blue text-white px-6 py-5 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-black tracking-tight">
              {t.modalTitle}
            </h3>
            <p className="text-xs text-blue-100 mt-0.5">
              {specialistName}{" "}
              {specialist.specialistCode
                ? `(${specialist.specialistCode})`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {createdCode ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} />
            </div>
            <h4 className="text-2xl font-black text-slate-900">
              {t.successTitle}
            </h4>
            <div className="inline-block bg-slate-100 px-4 py-2 rounded-xl font-mono font-bold text-ua-blue text-lg">
              {createdCode}
            </div>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {t.successDesc}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full py-3.5 bg-ua-blue text-white font-bold rounded-2xl hover:opacity-95 transition cursor-pointer"
            >
              {t.closeBtn}
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
          >
            <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
              {t.subtitle}
            </p>

            {errorMsg && (
              <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
                <AlertCircle size={18} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                {t.taskTitle} *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.taskTitlePlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                {t.description} *
              </label>
              <textarea
                required
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.descriptionPlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t.city}
                </label>
                <select
                  value={city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm bg-white"
                >
                  {Object.keys(CITY_PRESETS).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t.address} *
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <MapPin
                      size={16}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t.addressPlaceholder}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    title={t.useMyLocation}
                    className="px-3 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <Navigation size={16} />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} /> {t.urgency}
                  </span>
                </label>
                <select
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(
                      e.target.value as "urgent_now" | "today" | "scheduled",
                    )
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm bg-white"
                >
                  <option value="scheduled">{t.scheduled}</option>
                  <option value="today">{t.today}</option>
                  <option value="urgent_now">{t.urgent_now}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Euro size={13} /> {t.budget}
                  </span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={estimatedBudget}
                  onChange={(e) => setEstimatedBudget(e.target.value)}
                  placeholder={
                    specialist.minOrder ? `${specialist.minOrder}` : "100"
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t.contactName} *
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t.contactPhone} *
                </label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+31 6 ..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t.messenger}
                </label>
                <select
                  value={preferredMessenger}
                  onChange={(e) => setPreferredMessenger(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm bg-white"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="telegram">Telegram</option>
                  <option value="viber">Viber</option>
                  <option value="phone">Phone Call</option>
                </select>
              </div>
            </div>

            {/* Call-out & Consultation Fee Block */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 transition ${
                !isPaidConsultation || termsConfirmed
                  ? "bg-emerald-50/80 border-emerald-300"
                  : "bg-amber-50/80 border-amber-300"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                  {isPaidConsultation ? (
                    <ShieldCheck
                      size={16}
                      className={
                        termsConfirmed ? "text-emerald-600" : "text-amber-600"
                      }
                    />
                  ) : (
                    <Info size={16} className="text-emerald-600" />
                  )}
                  {t.termsTitle}
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-white text-slate-800 border border-slate-200">
                    {isPaidConsultation
                      ? t.feePaidBadge.replace(
                          "{fee}",
                          String(effectiveCalloutFee),
                        )
                      : t.feeFreeBadge}
                  </span>

                  {isPaidConsultation && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        termsConfirmed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {termsConfirmed ? t.statusConfirmed : t.statusPending}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {t.agreementNote}
              </p>

              {isPaidConsultation && (
                <label className="flex items-start gap-2.5 pt-2 border-t border-slate-200/80 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={termsConfirmed}
                    onChange={(e) => setTermsConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-ua-blue focus:ring-ua-blue cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-slate-800 leading-relaxed font-semibold">
                    {t.calloutPaidText.replace(
                      "{fee}",
                      String(effectiveCalloutFee),
                    )}
                  </span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading || (isPaidConsultation && !termsConfirmed)}
              className="w-full py-3.5 bg-nl-red text-white font-black uppercase tracking-wide rounded-2xl shadow-lg shadow-nl-red/20 hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{t.submitting}</span>
                </>
              ) : (
                <>
                  <Send size={18} />
                  <span>{t.submitBtn}</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
