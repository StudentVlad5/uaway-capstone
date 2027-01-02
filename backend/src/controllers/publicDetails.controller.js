import mongoose from "mongoose";
import Specialist from "../models/specialist.model.js";
import Testimonial from "../models/testimonial.model.js";
import Product from "../models/product.model.js";
import { ActiveEvents } from "../models/activeEvents.model.js";
import { EventSchedule } from "../models/eventSchedule.js";
import { ServiceCategories } from "../models/servicesCategories.model.js";
import { ProductCategories } from "../models/productCategories.model.js";
import {
  mergeRealAndVirtualEvents,
  parseVirtualEventId,
  isValidOccurrence,
} from "../helper/scheduleHelpers.js";
import { getBookingAvailability } from "../helper/eventBookingPolicy.js";
import {
  calculateBayesianScore,
  calculatePriceScore,
  calculateCompositeScore,
  getGlobalMeanRating,
} from "../helper/rankingService.js";
import { resolveDurationMinutes } from "../helper/eventDuration.js";
import { resolveEventDateRange } from "../helper/eventDateRange.js";

export const getPublicSpecialists = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      categories,
      lat,
      lng,
      radius = 50,
      search,
      languages,
      sort = "recommended", // "recommended" | "rating" | "cheapest"
    } = req.query;

    const query = {
      isActive: true,
      moderationStatus: "approved",
    };

    // 1. Пошук за категоріями та мовами
    if (categories) {
      query.category = { $in: categories.split(",") };
    }
    if (languages) {
      query.languages = { $in: languages.split(",") };
    }

    // 2. Пошук по імені (текстовий)
    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      query.$or = [
        { "name.uk": searchRegex },
        { "name.en": searchRegex },
        { "name.nl": searchRegex },
        { "name.de": searchRegex },
      ];
    }

    // 3. Гео-фільтрація за координатами (Bounding Box)
    if (lat && lng) {
      const floatLat = parseFloat(lat);
      const floatLng = parseFloat(lng);
      const rad = parseInt(radius);

      // Приблизний розрахунок: 1 градус широти ≈ 111 км
      const latDelta = rad / 111;
      // Довгота залежить від широти (косинус широти)
      const lngDelta = rad / (111 * Math.cos(floatLat * (Math.PI / 180)));

      query["location.lat"] = {
        $gte: floatLat - latDelta,
        $lte: floatLat + latDelta,
      };
      query["location.lng"] = {
        $gte: floatLng - lngDelta,
        $lte: floatLng + lngDelta,
      };
    }

    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, parseInt(limit) || 10);
    const skip = (pageNum - 1) * limitNum;

    const [specialistsRaw, total, globalMean] = await Promise.all([
      Specialist.find(query).lean(),
      Specialist.countDocuments(query),
      getGlobalMeanRating(Specialist),
    ]);

    // Знаходимо діапазон цін для нормалізації (ігноруючи 0 / не вказано)
    const prices = specialistsRaw
      .map((sp) => Number(sp.minOrder) || 0)
      .filter((p) => p > 0);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;

    // Розраховуємо метрики для кожного спеціаліста
    const enriched = specialistsRaw.map((sp) => {
      const bayesianScore = calculateBayesianScore(
        sp.rating,
        sp.reviewsCount,
        globalMean,
      );
      const priceScore = calculatePriceScore(sp.minOrder, minPrice, maxPrice);
      const rankingScore = calculateCompositeScore({
        bayesianScore,
        priceScore,
      });

      return {
        ...sp,
        bayesianScore,
        priceScore,
        rankingScore,
      };
    });

    // Сортування за обраним режимом
    enriched.sort((a, b) => {
      if (sort === "rating") {
        return b.bayesianScore - a.bayesianScore;
      }
      if (sort === "cheapest") {
        const priceA = Number(a.minOrder) > 0 ? Number(a.minOrder) : Infinity;
        const priceB = Number(b.minOrder) > 0 ? Number(b.minOrder) : Infinity;
        if (priceA !== priceB) return priceA - priceB;
        return b.bayesianScore - a.bayesianScore;
      }
      // default: "recommended" (ціна + якість)
      return b.rankingScore - a.rankingScore;
    });

    const data = enriched.slice(skip, skip + limitNum);

    res.json({
      data,
      meta: { sort, globalMean, minPrice, maxPrice },
      pagination: {
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPublicProductsWithLimits = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      categories,
      lat,
      lng,
      radius = 50,
      search,
    } = req.query;

    // Початковий фільтр: тільки активні товари
    const query = { status: "active" };

    // 1. Фільтрація за категоріями
    if (categories) {
      // split(',') дозволяє передавати кілька категорій через кому
      query.category = { $in: categories.split(",") };
    }

    // 2. Пошук по заголовку та опису (мультимовний regex)
    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      query.$or = [
        { "title.uk": searchRegex },
        { "title.en": searchRegex },
        { "title.nl": searchRegex },
        { "title.de": searchRegex },
        { "description.uk": searchRegex },
        { "description.en": searchRegex },
        { "description.nl": searchRegex },
        { "description.de": searchRegex },
        { tags: searchRegex },
      ];
    }

    // 3. Гео-фільтрація за координатами (Bounding Box)
    if (lat && lng) {
      const floatLat = parseFloat(lat);
      const floatLng = parseFloat(lng);
      const rad = parseInt(radius);

      // 1 градус широти ≈ 111 км
      const latDelta = rad / 111;
      // Довгота залежить від широти
      const lngDelta = rad / (111 * Math.cos(floatLat * (Math.PI / 180)));

      query["location.lat"] = {
        $gte: floatLat - latDelta,
        $lte: floatLat + latDelta,
      };
      query["location.lng"] = {
        $gte: floatLng - lngDelta,
        $lte: floatLng + lngDelta,
      };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Виконуємо запит із сортуванням, пагінацією та populate
    const [products, total] = await Promise.all([
      Product.find(query)
        .populate("user", "fullName email phone telegram whatsapp") // Дані продавця для SingleProductPage
        .populate("category") // Якщо категорія - це посилання на іншу модель
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Product.countDocuments(query),
    ]);

    res.json({
      data: products,
      pagination: {
        total,
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("Get public products error:", error);
    res.status(500).json({ message: "Error loading products" });
  }
};

export const getPublicSpecialistById = async (req, res) => {
  try {
    const [specialist, globalMean] = await Promise.all([
      Specialist.findById(req.params.id).lean(),
      getGlobalMeanRating(Specialist),
    ]);

    if (!specialist || specialist.moderationStatus !== "approved") {
      return res.status(404).json({ message: "Not found" });
    }

    const bayesianScore = calculateBayesianScore(
      specialist.rating,
      specialist.reviewsCount,
      globalMean,
    );

    res.json({
      ...specialist,
      bayesianScore,
      meta: { globalMean },
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getPublicProducts = async (req, res) => {
  try {
    let products = [];
    const limit = parseInt(req.query.limit);
    if (limit) {
      products = await Product.find({ status: "active" })
        .sort({ updatedAt: -1 })
        .limit(limit);
    } else {
      products = await Product.find({ status: "active" }).sort({
        updatedAt: -1,
      });
    }

    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/** READ ONE */
export const getPublicProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate({
      path: "user",
      select: "name phone telegram whatsapp email",
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// SERVICES
export const gePublicServices = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const specialists = await Specialist.find({ isActive: true })
      .select("name specialty imageUrl minOrder languages location portfolio")
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: 1 });

    const total = await Specialist.countDocuments({ isActive: true });

    const services = specialists.map((item) => {
      const displayImage =
        item.portfolio && item.portfolio.length > 0
          ? item.portfolio[0]
          : item.imageUrl;

      return {
        id: item._id,
        image: displayImage,
        name: item.name,
        specialty: item.specialty,
        price: item.minOrder,
        languages: item.languages,
        location: item.location?.address || "",
        profileLink: `${item._id}`,
      };
    });

    res.status(200).json({
      success: true,
      data: services,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Помилка при отриманні списку сервісів",
      error: error.message,
    });
  }
};

// ACTIVE EVENTS

function normalizeSearch(value) {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim();
  if (!text || text.length > 80) {
    return null;
  }

  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePagination(page, limit) {
  const p = Number(page ?? 1);
  const l = Number(limit ?? 10);

  if (
    !Number.isSafeInteger(p) ||
    !Number.isSafeInteger(l) ||
    p < 1 ||
    p > 100000 ||
    l < 1 ||
    l > 100
  ) {
    return null;
  }

  return {
    page: p,
    limit: l,
    skip: (p - 1) * l,
  };
}

function withTimingAndBookingMeta(item, nowMs = Date.now()) {
  return {
    ...item,
    ...getBookingAvailability(item, nowMs),
  };
}

export const gePublicActiveEvents = async (req, res) => {
  const {
    page = 1,
    limit = 10,
    search = "",
    filter = "all",
    from,
    to,
  } = req.query;

  const pagination = parsePagination(page, limit);
  if (!pagination) {
    return res.status(400).json({
      success: false,
      message: "Invalid pagination parameters",
    });
  }
  const { page: pageNum, limit: limitNum, skip } = pagination;

  const allowedFilters = new Set(["active", "archived", "all"]);
  if (!allowedFilters.has(filter)) {
    return res.status(400).json({
      success: false,
      code: "INVALID_FILTER",
      message: "Invalid filter parameter",
    });
  }

  if (typeof search !== "string" || search.trim().length > 80) {
    return res.status(400).json({
      success: false,
      code: "INVALID_SEARCH",
      message: "Invalid search parameters",
    });
  }

  const now = new Date();

  try {
    const defaultStart = new Date(now);
    defaultStart.setUTCHours(0, 0, 0, 0);
    const defaultEnd = new Date(defaultStart);
    defaultEnd.setUTCFullYear(defaultEnd.getUTCFullYear() + 1);

    const rawStart = from ? new Date(from) : defaultStart;
    const rawEnd = to ? new Date(to) : defaultEnd;

    if (
      !Number.isFinite(rawStart.getTime()) ||
      !Number.isFinite(rawEnd.getTime()) ||
      rawStart > rawEnd
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_DATE_RANGE",
        message: "Invalid date range parameters",
      });
    }

    const dateRange = resolveEventDateRange({ from, to, now });
    if (dateRange.error) {
      return res.status(400).json({
        success: false,
        code: "INVALID_DATE_RANGE",
        message: dateRange.error,
      });
    }
    const { rangeStart, rangeEnd } = dateRange;

    const matchQuery = {};
    if (filter === "active") {
      matchQuery.status = "active";
    } else if (filter === "archived") {
      matchQuery.$or = [{ status: "archived" }, { endsAtUtc: { $lte: now } }];
    }

    if (filter === "active" || from || to) {
      matchQuery.date = { $gte: rangeStart, $lte: rangeEnd };
    }

    // Load categories once to resolve category ObjectId -> { _id, title }
    const categories = await ServiceCategories.find()
      .select("_id title")
      .lean();
    const categoryMap = new Map(categories.map((c) => [String(c._id), c]));

    const resolveCategory = (cat) => {
      if (!cat) return null;
      if (typeof cat === "object" && cat.title) return cat;
      return categoryMap.get(String(cat)) || cat;
    };

    const safeSearch = normalizeSearch(search);
    const searchRegex = safeSearch ? new RegExp(safeSearch, "i") : null;

    const matchConditions = [];
    if (Object.keys(matchQuery).length > 0) {
      matchConditions.push(matchQuery);
    }

    if (safeSearch) {
      matchConditions.push({
        $or: [
          { "parentEvent.title.uk": { $regex: safeSearch, $options: "i" } },
          { "parentEvent.title.en": { $regex: safeSearch, $options: "i" } },
          { "parentEvent.title.de": { $regex: safeSearch, $options: "i" } },
          { "parentEvent.title.nl": { $regex: safeSearch, $options: "i" } },
          { "parentEvent.title.pl": { $regex: safeSearch, $options: "i" } },
          {
            "parentEvent.description.uk": {
              $regex: safeSearch,
              $options: "i",
            },
          },
          {
            "parentEvent.description.en": {
              $regex: safeSearch,
              $options: "i",
            },
          },
          {
            "parentEvent.description.de": {
              $regex: safeSearch,
              $options: "i",
            },
          },
          {
            "parentEvent.description.nl": {
              $regex: safeSearch,
              $options: "i",
            },
          },
          {
            "parentEvent.description.pl": {
              $regex: safeSearch,
              $options: "i",
            },
          },
        ],
      });
    }

    const matchStage =
      matchConditions.length > 0 ? { $and: matchConditions } : {};

    // 1. Real materialized ActiveEvents
    const realEvents = await ActiveEvents.aggregate([
      {
        $lookup: {
          from: "events",
          localField: "eventId",
          foreignField: "_id",
          as: "parentEvent",
        },
      },
      { $unwind: "$parentEvent" },
      { $match: matchStage },
      {
        $project: {
          _id: 1,
          date: 1,
          time: 1,
          timezone: 1,
          startsAtUtc: 1,
          endsAtUtc: 1,
          durationMinutes: 1,
          eventId: 1,
          scheduleId: 1,
          dateKey: 1,
          price: 1,
          location: 1,
          type: 1,
          status: 1,
          language: 1,
          languages: 1,
          "parentEvent._id": 1,
          "parentEvent.title": 1,
          "parentEvent.description": 1,
          "parentEvent.images": 1,
          "parentEvent.category": 1,
          "parentEvent.duration": 1,
          "parentEvent.durationMinutes": 1,
          "parentEvent.language": 1,
          "parentEvent.languages": 1,
          "parentEvent.specialistId": 1,
        },
      },
    ]);

    let merged = realEvents;

    // 2. Merge virtual occurrences from EventSchedule
    if (filter !== "archived") {
      const schedules = await EventSchedule.find({
        isActive: true,
        startDate: { $lte: rangeEnd },
        $or: [{ endDate: null }, { endDate: { $gte: rangeStart } }],
      })
        .populate({
          path: "eventId",
          select:
            "title description images category duration durationMinutes language languages specialistId",
        })
        .lean();

      const matchingSchedules = schedules
        .filter((s) => {
          if (!s.eventId) return false;
          if (!searchRegex) return true;
          const ev = s.eventId;
          return [
            ev.title?.uk,
            ev.title?.en,
            ev.title?.de,
            ev.title?.nl,
            ev.title?.pl,
            ev.description?.uk,
            ev.description?.en,
            ev.description?.de,
            ev.description?.nl,
            ev.description?.pl,
          ].some((text) => searchRegex.test(text || ""));
        })
        .map((s) => ({
          ...s,
          parentEvent: s.eventId,
          eventId: s.eventId._id,
        }));

      merged = mergeRealAndVirtualEvents(
        realEvents,
        matchingSchedules,
        rangeStart,
        rangeEnd,
      );

      const scheduleMap = new Map(
        matchingSchedules.map((s) => [
          String(s._id),
          {
            _id: s.parentEvent._id,
            title: s.parentEvent.title,
            description: s.parentEvent.description,
            images: s.parentEvent.images,
            category: resolveCategory(s.parentEvent.category),
            duration: s.parentEvent.duration,
            durationMinutes: resolveDurationMinutes(s, s.parentEvent),
            language: s.language || s.parentEvent.language,
            languages: s.languages || s.parentEvent.languages,
            specialistId: s.parentEvent.specialistId,
          },
        ]),
      );

      merged = merged.map((item) => {
        if (item.isVirtual) {
          const parent = scheduleMap.get(String(item.scheduleId)) || null;
          return {
            ...item,
            durationMinutes:
              item.durationMinutes ?? parent?.durationMinutes ?? null,
            language: item.language || parent?.language,
            languages:
              Array.isArray(item.languages) && item.languages.length > 0
                ? item.languages
                : Array.isArray(parent?.languages) &&
                    parent.languages.length > 0
                  ? parent.languages
                  : ["en"],
            parentEvent: parent,
          };
        }
        return {
          ...item,
          languages:
            Array.isArray(item.languages) && item.languages.length > 0
              ? item.languages
              : Array.isArray(item.parentEvent?.languages) &&
                  item.parentEvent.languages.length > 0
                ? item.parentEvent.languages
                : ["en"],
          parentEvent: item.parentEvent
            ? {
                ...item.parentEvent,
                category: resolveCategory(item.parentEvent.category),
              }
            : null,
        };
      });
    } else {
      merged = merged.map((item) => ({
        ...item,
        parentEvent: item.parentEvent
          ? {
              ...item.parentEvent,
              category: resolveCategory(item.parentEvent.category),
            }
          : null,
      }));
    }

    // 3. Normalize UTC metadata and sort chronologically
    const nowMs = Date.now();
    const normalized = merged.map((item) =>
      withTimingAndBookingMeta(item, nowMs),
    );

    normalized.sort((a, b) => {
      const aMs = a.startsAtUtc ? Date.parse(a.startsAtUtc) : NaN;
      const bMs = b.startsAtUtc ? Date.parse(b.startsAtUtc) : NaN;
      const aValid = Number.isFinite(aMs);
      const bValid = Number.isFinite(bMs);

      if (aValid && bValid && aMs !== bMs) return aMs - bMs;
      if (aValid !== bValid) return aValid ? -1 : 1;

      return String(a._id).localeCompare(String(b._id));
    });

    const total = normalized.length;
    const data = normalized.slice(skip, skip + limitNum);

    res.json({
      success: true,
      data,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getPublicActiveEventById = async (req, res) => {
  const { id } = req.params;

  const specialistSelect = "name specialty imageUrl rating description";

  try {
    // 1. Virtual schedule occurrence ID: virtual_<scheduleId>_<YYYY-MM-DD>
    const virtualParts = parseVirtualEventId(id);
    if (virtualParts) {
      const { scheduleId, dateKey } = virtualParts;

      if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid schedule ID" });
      }

      // If already materialized in DB, return real document with specialist from base event
      const existing = await ActiveEvents.findOne({ scheduleId, dateKey })
        .populate({
          path: "eventId",
          populate: [
            { path: "specialistId", select: specialistSelect },
            { path: "category", select: "_id title" },
          ],
        })
        .lean();

      if (existing) {
        const baseEvent = existing.eventId || null;
        return res.json({
          success: true,
          data: withTimingAndBookingMeta({
            ...existing,
            vacancies: (existing.seats || 0) - (existing.booking || 0),
            language: existing.language || baseEvent?.language,
            languages: existing.languages || baseEvent?.languages,
            parentEvent: baseEvent,
            specialist: baseEvent?.specialistId || null,
          }),
        });
      }

      // Virtual occurrence: populate specialistId directly from base event (eventId)
      const schedule = await EventSchedule.findById(scheduleId)
        .populate({
          path: "eventId",
          populate: [
            { path: "specialistId", select: specialistSelect },
            { path: "category", select: "_id title" },
          ],
        })
        .populate("specialist", specialistSelect)
        .lean();

      if (!schedule || !schedule.isActive || !schedule.eventId?._id) {
        return res
          .status(404)
          .json({ success: false, message: "Event not found" });
      }

      if ((schedule.excludedDates || []).includes(dateKey)) {
        return res
          .status(404)
          .json({ success: false, message: "Event date is cancelled" });
      }

      if (!isValidOccurrence(schedule, dateKey)) {
        return res.status(404).json({
          success: false,
          message: "Occurrence does not match schedule",
        });
      }

      const baseEvent = schedule.eventId;
      const resolvedSpecialist =
        baseEvent?.specialistId || schedule.specialist || null;

      return res.json({
        success: true,
        data: withTimingAndBookingMeta({
          _id: id,
          isVirtual: true,
          scheduleId: schedule._id,
          dateKey,
          date: new Date(`${dateKey}T00:00:00.000Z`),
          time: schedule.time,
          timezone: schedule.timezone || "Europe/Amsterdam",
          durationMinutes: resolveDurationMinutes(schedule, baseEvent),
          price: schedule.price,
          seats: schedule.seats,
          booking: 0,
          vacancies: schedule.seats,
          location: schedule.location,
          type: schedule.type,
          status: "active",
          language: schedule.language || baseEvent?.language,
          languages: schedule.languages || baseEvent?.languages,
          parentEvent: baseEvent,
          specialist: resolvedSpecialist,
        }),
      });
    }

    // 2. Real MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid ID format" });
    }

    const data = await ActiveEvents.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id) } },
      {
        $lookup: {
          from: "events",
          localField: "eventId",
          foreignField: "_id",
          as: "parentEvent",
        },
      },
      { $unwind: "$parentEvent" },
      {
        $lookup: {
          from: "specialists",
          localField: "parentEvent.specialistId",
          foreignField: "_id",
          as: "specialist",
        },
      },
      { $unwind: { path: "$specialist", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          date: 1,
          time: 1,
          timezone: 1,
          startsAtUtc: 1,
          endsAtUtc: 1,
          durationMinutes: 1,
          price: 1,
          seats: 1,
          booking: 1,
          vacancies: { $subtract: ["$seats", "$booking"] },
          location: 1,
          type: 1,
          status: 1,
          language: 1,
          languages: 1,
          "parentEvent._id": 1,
          "parentEvent.title": 1,
          "parentEvent.description": 1,
          "parentEvent.article_event": 1,
          "parentEvent.images": 1,
          "parentEvent.duration": 1,
          "parentEvent.durationMinutes": 1,
          "parentEvent.category": 1,
          "parentEvent.language": 1,
          "parentEvent.languages": 1,
          "specialist._id": 1,
          "specialist.name": 1,
          "specialist.specialty": 1,
          "specialist.imageUrl": 1,
          "specialist.rating": 1,
          "specialist.description": 1,
        },
      },
    ]);

    if (!data || data.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }

    const eventDoc = data[0];
    if (eventDoc.parentEvent?.category) {
      const cat = await ServiceCategories.findById(
        eventDoc.parentEvent.category,
      )
        .select("_id title")
        .lean();
      if (cat) eventDoc.parentEvent.category = cat;
    }

    res.json({ success: true, data: withTimingAndBookingMeta(eventDoc) });
  } catch (error) {
    console.error("Aggregation error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllPublicTestimonials = async (req, res) => {
  try {
    const testimonials = await Testimonial.find().sort({ createdAt: -1 });
    res.status(200).json(testimonials);
  } catch (error) {
    console.error("Деталі помилки:", error);
    res.status(500).json({
      message: "Помилка при отриманні відгуків",
      error: error.message,
    });
  }
};

export const getAllServiceCategories = async (req, res) => {
  try {
    const result = await ServiceCategories.find().sort({ "title.uk": 1 });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Error fetching categories" });
  }
};

export const getAllProductsCategories = async (req, res) => {
  try {
    const result = await ProductCategories.find().sort({ "title.uk": 1 });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Error fetching categories" });
  }
};
