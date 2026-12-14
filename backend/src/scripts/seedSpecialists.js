// docker compose exec backend node src/scripts/seedSpecialists.js

import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/user.model.js";
import Specialist from "../models/specialist.model.js";
import {
  calculateBayesianRating,
  calculateSpecialistRiskScore,
} from "../services/matching.service.js";

dotenv.config();

const SEED_DATA = [
  {
    user: {
      email: "taras.koval@uaway-test.nl",
      firstName: "Taras",
      lastName: "Koval",
      city: "Amsterdam",
      phone: "+31611001101",
    },
    specialist: {
      entityType: "individual",
      name: {
        uk: "Тарас Коваль",
        en: "Taras Koval",
        nl: "Taras Koval",
        de: "Taras Koval",
        pl: "Taras Koval",
      },
      specialty: {
        uk: "Електрик та розумний дім",
        en: "Electrician & Smart Home",
        nl: "Elektricien & Smart Home",
        de: "Elektriker & Smart Home",
        pl: "Elektryk i Smart Home",
      },
      description: {
        uk: "Сертифікований електрик (NEN 1010 / NEN 3140). Монтаж щитків, зарядних станцій EV та освітлення.",
        en: "Certified electrician (NEN 1010 / NEN 3140). Fuse boxes, EV chargers, and residential wiring.",
        nl: "Gecertificeerd elektricien (NEN 1010 / NEN 3140). Groepenkasten, laadpalen en verlichting.",
        de: "Zertifizierter Elektriker (NEN 1010 / NEN 3140). Sicherungskästen, EV-Ladestationen und Beleuchtung.",
        pl: "Certyfikowany elektryk (NEN 1010 / NEN 3140). Rozdzielnice, ładowarki EV i oświetlenie.",
      },
      category: "electrical",
      secondaryCategories: ["repair", "smart-home"],
      languages: ["uk", "en", "nl"],
      minOrder: 85,
      calloutFee: 37,
      rating: 4.9,
      reviewsCount: 24,
      completedOrders: 31,
      isVerifiedDocuments: true,
      location: {
        address: "Keizersgracht 420, 1016 GC Amsterdam",
        city: "Amsterdam",
        postalCode: "1016 GC",
        country: "NL",
        lat: 52.3667,
        lng: 4.8836,
        serviceRadiusKm: 35,
      },
      billing: {
        accountHolder: "T. Koval Elektra",
        iban: "NL91ABNA0417164301",
        bic: "ABNANL2A",
        bankName: "ABN AMRO",
        invoicingEmail: "taras.koval@uaway-test.nl",
        taxStatus: "zzp",
      },
    },
  },
  {
    user: {
      email: "info@noordholland-bouw.nl",
      firstName: "Hendrik",
      lastName: "van Dijk",
      city: "Hoorn",
      phone: "+31611001102",
    },
    specialist: {
      entityType: "company",
      name: {
        uk: "Будівельна компанія Noord-Holland Bouw B.V.",
        en: "Noord-Holland Bouw B.V.",
        nl: "Noord-Holland Bouw B.V.",
        de: "Noord-Holland Bouw B.V.",
        pl: "Noord-Holland Bouw B.V.",
      },
      specialty: {
        uk: "Комплексний ремонт та реконструкція будинків",
        en: "Full Home Renovation & Construction",
        nl: "Complete Woningrenovatie & Verbouw",
        de: "Komplettrenovierung & Hausbau",
        pl: "Kompleksowe remonty i przebudowa domów",
      },
      description: {
        uk: "Бригада з 8 фахівців у Північній Голландії. Бетонні роботи, покрівля, утеплення, оздоблення під ключ.",
        en: "Team of 8 specialists in North Holland. Concrete works, roofing, insulation, and turnkey renovation.",
        nl: "Team van 8 vakmensen in Noord-Holland. Betonwerk, dakwerk, isolatie en totaalrenovatie.",
        de: "Team aus 8 Fachkräften in Nordholland. Betonarbeiten, Dacharbeiten, Dämmung und Komplettsanierung.",
        pl: "Zespół 8 specjalistów w Holandii Północnej. Prace betoniarskie, dachy, izolacje i remonty pod klucz.",
      },
      companyDetails: {
        legalName: "Noord-Holland Bouw B.V.",
        tradeName: "NH Bouw",
        registrationNumber: "87451239",
        vatNumber: "NL864312987B01",
        foundedYear: 2018,
        teamSize: 8,
        contactPersonName: "Hendrik van Dijk",
        contactPersonRole: "Operations Manager",
        website: "https://noordholland-bouw.example.nl",
      },
      category: "renovation",
      secondaryCategories: ["roofing", "painting", "plumbing"],
      languages: ["nl", "en", "uk", "pl"],
      minOrder: 250,
      calloutFee: 0,
      rating: 4.85,
      reviewsCount: 42,
      completedOrders: 56,
      isVerifiedDocuments: true,
      location: {
        address: "De Oude Veiling 14, 1689 AA Zwaag (Hoorn)",
        city: "Hoorn",
        postalCode: "1689 AA",
        country: "NL",
        lat: 52.6562,
        lng: 5.0706,
        serviceRadiusKm: 50,
      },
      billing: {
        accountHolder: "Noord-Holland Bouw B.V.",
        iban: "NL44RABO0123456789",
        bic: "RABONL2U",
        bankName: "Rabobank",
        invoicingEmail: "administratie@noordholland-bouw.nl",
        taxStatus: "bv_gmbh",
      },
    },
  },
  {
    user: {
      email: "serhii.bondar@uaway-test.nl",
      firstName: "Serhii",
      lastName: "Bondar",
      city: "Rotterdam",
      phone: "+31611001103",
    },
    specialist: {
      entityType: "individual",
      name: {
        uk: "Сергій Бондар",
        en: "Serhii Bondar",
        nl: "Serhii Bondar",
        de: "Serhii Bondar",
        pl: "Serhii Bondar",
      },
      specialty: {
        uk: "Сантехнік та опалення (CV-ketel)",
        en: "Plumber & Heating Systems",
        nl: "Loodgieter & CV-installaties",
        de: "Klempner & Heizungsanlagen",
        pl: "Hydraulik i systemy grzewcze",
      },
      description: {
        uk: "Аварійний виїзд, усунення протікань, монтаж сантехніки, теплої підлоги та радіаторів.",
        en: "Emergency leak repairs, bathroom plumbing, underfloor heating, and radiator installation.",
        nl: "Spoedreparatie lekkages, sanitair, vloerverwarming en radiatoren.",
        de: "Notdienst bei Leckagen, Sanitärinstallation, Fußbodenheizung und Heizkörper.",
        pl: "Pogotowie hydrauliczne, usuwanie wycieków, montaż sanitariatów i ogrzewania podłogowego.",
      },
      category: "plumbing",
      secondaryCategories: ["heating", "repair"],
      languages: ["uk", "ru", "en"],
      minOrder: 75,
      calloutFee: 37,
      rating: 4.75,
      reviewsCount: 15,
      completedOrders: 19,
      isVerifiedDocuments: true,
      location: {
        address: "Witte de Withstraat 55, 3012 BM Rotterdam",
        city: "Rotterdam",
        postalCode: "3012 BM",
        country: "NL",
        lat: 51.9158,
        lng: 4.4775,
        serviceRadiusKm: 30,
      },
      billing: {
        accountHolder: "S. Bondar Loodgietersbedrijf",
        iban: "NL28INGB0004567891",
        bic: "INGBNL2A",
        bankName: "ING",
        invoicingEmail: "serhii.bondar@uaway-test.nl",
        taxStatus: "zzp",
      },
    },
  },
  {
    user: {
      email: "olena.melnyk@uaway-test.nl",
      firstName: "Olena",
      lastName: "Melnyk",
      city: "Utrecht",
      phone: "+31611001104",
    },
    specialist: {
      entityType: "individual",
      name: {
        uk: "Олена Мельник",
        en: "Olena Melnyk",
        nl: "Olena Melnyk",
        de: "Olena Melnyk",
        pl: "Olena Melnyk",
      },
      specialty: {
        uk: "Бухгалтерський супровід ZZP та податки в Нідерландах",
        en: "ZZP Accounting & Dutch Tax Advisor",
        nl: "ZZP Boekhouding & Belastingadvies",
        de: "ZZP-Buchhaltung & Steuerberatung in den Niederlanden",
        pl: "Księgowość ZZP i doradztwo podatkowe w Holandii",
      },
      description: {
        uk: "Реєстрація ZZP у KvK, квартальні звіти BTW, річна декларація Inkomstenbelasting, консультації.",
        en: "KvK ZZP registration, quarterly BTW filings, annual income tax returns, and business consulting.",
        nl: "KvK ZZP inschrijving, kwartaalaangifte BTW en inkomstenbelasting.",
        de: "KvK-ZZP-Registrierung, vierteljährliche BTW-Meldungen und jährliche Einkommensteuererklärung.",
        pl: "Rejestracja ZZP w KvK, kwartalne deklaracje BTW oraz roczne rozliczenie podatku dochodowego.",
      },
      category: "accounting",
      secondaryCategories: ["legal", "consulting"],
      languages: ["uk", "en", "nl"],
      minOrder: 60,
      calloutFee: 0,
      rating: 5.0,
      reviewsCount: 38,
      completedOrders: 45,
      isVerifiedDocuments: true,
      location: {
        address: "Oudegracht 112, 3511 AW Utrecht",
        city: "Utrecht",
        postalCode: "3511 AW",
        country: "NL",
        lat: 52.0929,
        lng: 5.1194,
        serviceRadiusKm: 100,
      },
      billing: {
        accountHolder: "O. Melnyk Finance & Tax",
        iban: "NL55BUNQ2049123456",
        bic: "BUNQNL2A",
        bankName: "bunq",
        invoicingEmail: "olena.melnyk@uaway-test.nl",
        taxStatus: "zzp",
      },
    },
  },
  {
    user: {
      email: "cleanpro@uaway-test.nl",
      firstName: "Kateryna",
      lastName: "Savchenko",
      city: "Den Haag",
      phone: "+31611001105",
    },
    specialist: {
      entityType: "company",
      name: {
        uk: "Клінінгова компанія CleanPro NL",
        en: "CleanPro NL Cleaning Services",
        nl: "CleanPro NL Schoonmaakdiensten",
        de: "CleanPro NL Reinigungsservice",
        pl: "Firma sprzątająca CleanPro NL",
      },
      specialty: {
        uk: "Генеральне прибирання після ремонту та виїзду",
        en: "Deep Post-Renovation & End-of-Tenancy Cleaning",
        nl: "Dieptereiniging na Verbouwing & Eindschoonmaak",
        de: "Grundreinigung nach Renovierung & Auszug",
        pl: "Generalne sprzątanie po remoncie i wyprowadzce",
      },
      description: {
        uk: "Професійний клінінг квартир, офісів та будинків перед здачею орендодавцю. Власне обладнання та еко-хімія.",
        en: "Professional apartment, office, and end-of-tenancy cleaning with industrial equipment.",
        nl: "Professionele schoonmaak van woningen en kantoren met eigen apparatuur.",
        de: "Professionelle Reinigung von Wohnungen und Büros mit eigener Spezialausrüstung.",
        pl: "Profesjonalne sprzątanie mieszkań, biur i domów przed zdaniem wynajmującemu.",
      },
      companyDetails: {
        legalName: "CleanPro Nederland V.O.F.",
        tradeName: "CleanPro NL",
        registrationNumber: "90123488",
        vatNumber: "NL865098712B01",
        foundedYear: 2021,
        teamSize: 5,
        contactPersonName: "Kateryna Savchenko",
        contactPersonRole: "Founder & Coordinator",
      },
      category: "cleaning",
      secondaryCategories: ["moving"],
      languages: ["uk", "en", "nl", "pl"],
      minOrder: 110,
      calloutFee: 0,
      rating: 4.8,
      reviewsCount: 29,
      completedOrders: 40,
      isVerifiedDocuments: true,
      location: {
        address: "Grote Marktstraat 32, 2511 BJ Den Haag",
        city: "Den Haag",
        postalCode: "2511 BJ",
        country: "NL",
        lat: 52.0766,
        lng: 4.3125,
        serviceRadiusKm: 40,
      },
      billing: {
        accountHolder: "CleanPro Nederland V.O.F.",
        iban: "NL67ABNA0512349876",
        bic: "ABNANL2A",
        bankName: "ABN AMRO",
        invoicingEmail: "cleanpro@uaway-test.nl",
        taxStatus: "zzp",
      },
    },
  },
  {
    user: {
      email: "dmytro.shevchenko@uaway-test.nl",
      firstName: "Dmytro",
      lastName: "Shevchenko",
      city: "Eindhoven",
      phone: "+31611001106",
    },
    specialist: {
      entityType: "individual",
      name: {
        uk: "Дмитро Шевченко",
        en: "Dmytro Shevchenko",
        nl: "Dmytro Shevchenko",
        de: "Dmytro Shevchenko",
        pl: "Dmytro Shevchenko",
      },
      specialty: {
        uk: "Автомеханік та комп'ютерна діагностика",
        en: "Auto Mechanic & Diagnostics",
        nl: "Automonteur & Diagnose",
        de: "Kfz-Mechaniker & Fahrzeugdiagnose",
        pl: "Mechanik samochodowy i diagnostyka komputerowa",
      },
      description: {
        uk: "Виїзна діагностика авто перед купівлею, заміна гальм, мастил, підвіски та підготовка до APK.",
        en: "Mobile pre-purchase car inspection, brakes, oil service, suspension, and APK preparation.",
        nl: "Mobiele aankoopkeuring, remmen, onderhoud en APK-voorbereiding.",
        de: "Mobile Gebrauchtwagenprüfung, Bremsen, Ölwechsel und APK-Vorbereitung.",
        pl: "Mobilna diagnostyka auta przed zakupem, wymiana hamulców, oleju oraz przygotowanie do APK.",
      },
      category: "auto-service",
      secondaryCategories: ["repair"],
      languages: ["uk", "ru", "en"],
      minOrder: 70,
      calloutFee: 37,
      rating: 4.95,
      reviewsCount: 19,
      completedOrders: 22,
      isVerifiedDocuments: false,
      location: {
        address: "Stratumseind 45, 5611 EP Eindhoven",
        city: "Eindhoven",
        postalCode: "5611 EP",
        country: "NL",
        lat: 51.4368,
        lng: 5.4796,
        serviceRadiusKm: 35,
      },
      billing: {
        accountHolder: "D. Shevchenko Auto Service",
        iban: "NL19INGB0007891234",
        bic: "INGBNL2A",
        bankName: "ING",
        invoicingEmail: "dmytro.shevchenko@uaway-test.nl",
        taxStatus: "zzp",
      },
    },
  },
  {
    user: {
      email: "schilders.amsterdam@uaway-test.nl",
      firstName: "Maksym",
      lastName: "Tkachenko",
      city: "Amsterdam",
      phone: "+31611001107",
    },
    specialist: {
      entityType: "individual",
      name: {
        uk: "Максим Ткаченко",
        en: "Maksym Tkachenko",
        nl: "Maksym Tkachenko",
        de: "Maksym Tkachenko",
        pl: "Maksym Tkachenko",
      },
      specialty: {
        uk: "Малярні роботи, шпаклювання та фасади",
        en: "Interior & Exterior Painting, Plastering",
        nl: "Schilderwerk Binnen & Buiten, Stucwerk",
        de: "Innen- & Außenmalerarbeiten, Verputzen",
        pl: "Malowanie wnętrz i elewacji, szpachlowanie",
      },
      description: {
        uk: "Фарбування стін, стель, дерев'яних віконних рам (kozijn), безповітряне фарбування Airless.",
        en: "Wall, ceiling, and wooden window frame painting, plus airless spray finishing.",
        nl: "Schilderen van wanden, plafonds, kozijnen en airless spuitwerk.",
        de: "Streichen von Wänden, Decken, Holzfensterrahmen sowie Airless-Spritzlackierung.",
        pl: "Malowanie ścian, sufitów, drewnianych ram okiennych oraz natrysk bezpowietrzny Airless.",
      },
      category: "painting",
      secondaryCategories: ["renovation"],
      languages: ["uk", "en", "pl"],
      minOrder: 95,
      calloutFee: 0,
      rating: 4.65,
      reviewsCount: 8,
      completedOrders: 11,
      isVerifiedDocuments: true,
      location: {
        address: "Kinkerstraat 180, 1053 EK Amsterdam",
        city: "Amsterdam",
        postalCode: "1053 EK",
        country: "NL",
        lat: 52.3665,
        lng: 4.8648,
        serviceRadiusKm: 30,
      },
      billing: {
        accountHolder: "M. Tkachenko Schilderwerken",
        iban: "NL82RABO0345678912",
        bic: "RABONL2U",
        bankName: "Rabobank",
        invoicingEmail: "schilders.amsterdam@uaway-test.nl",
        taxStatus: "zzp",
      },
    },
  },
  {
    user: {
      email: "verhuis.express@uaway-test.nl",
      firstName: "Andrii",
      lastName: "Kravchenko",
      city: "Haarlem",
      phone: "+31611001108",
    },
    specialist: {
      entityType: "company",
      name: {
        uk: "Вантажоперевезення та переїзди Express NL",
        en: "Express NL Moving & Transport",
        nl: "Express NL Verhuisservice & Transport",
        de: "Express NL Umzugsservice & Transport",
        pl: "Przeprowadzki i transport Express NL",
      },
      specialty: {
        uk: "Квартирні переїзди та доставка меблів по Нідерландах",
        en: "Apartment Moving & Furniture Delivery across NL",
        nl: "Woningverhuizingen & Meubeltransport door heel NL",
        de: "Wohnungsumzüge & Möbeltransport in den gesamten Niederlanden",
        pl: "Przeprowadzki mieszkań i transport mebli w całej Holandii",
      },
      description: {
        uk: "Буси 20 м³ з гідробортом, 2 вантажники, пакування меблів та перевезення по всій країні.",
        en: "20m³ box trucks with tail-lift, 2 movers, furniture disassembly/assembly across the Netherlands.",
        nl: "Verhuiswagens 20m³ met laadklep, 2 verhuizers en meubelmontage.",
        de: "20m³-Kastenwagen mit Ladebordwand, 2 Umzugshelfer und Möbelmontage landesweit.",
        pl: "Busy 20 m³ z windą załadowczą, 2 tragarzy, pakowanie i montaż mebli w całym kraju.",
      },
      companyDetails: {
        legalName: "Express NL Logistics B.V.",
        tradeName: "Express NL Verhuizingen",
        registrationNumber: "88990011",
        vatNumber: "NL865544332B01",
        foundedYear: 2022,
        teamSize: 4,
        contactPersonName: "Andrii Kravchenko",
        contactPersonRole: "Fleet Coordinator",
      },
      category: "moving",
      secondaryCategories: ["delivery"],
      languages: ["uk", "en", "nl", "de"],
      minOrder: 120,
      calloutFee: 0,
      rating: 4.88,
      reviewsCount: 33,
      completedOrders: 48,
      isVerifiedDocuments: true,
      location: {
        address: "Gedempte Oude Gracht 68, 2011 GT Haarlem",
        city: "Haarlem",
        postalCode: "2011 GT",
        country: "NL",
        lat: 52.3792,
        lng: 4.6331,
        serviceRadiusKm: 80,
      },
      billing: {
        accountHolder: "Express NL Logistics B.V.",
        iban: "NL33INGB0009182736",
        bic: "INGBNL2A",
        bankName: "ING",
        invoicingEmail: "verhuis.express@uaway-test.nl",
        taxStatus: "bv_gmbh",
      },
    },
  },
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected to MongoDB for seeding");

    // Drop legacy unique author_1 index if it exists
    try {
      await Specialist.collection.dropIndex("author_1");
      console.log("ℹ️ Dropped legacy unique index author_1");
    } catch {
      // Index may not exist yet, safe to ignore
    }

    const hashedPassword = await bcrypt.hash("TestPass123!", 10);
    let createdCount = 0;
    let updatedCount = 0;

    for (const item of SEED_DATA) {
      let user = await User.findOne({ email: item.user.email });

      if (!user) {
        user = await User.create({
          ...item.user,
          password: hashedPassword,
          role: "seller",
          emailVerified: true,
          phoneVerified: true,
          status: "active",
        });
      } else if (user.role !== "seller" && user.role !== "admin") {
        user.role = "seller";
        await user.save();
      }

      const bayesianScore = calculateBayesianRating(
        item.specialist.rating,
        item.specialist.reviewsCount,
      );

      const metrics = {
        completedOrders: item.specialist.completedOrders || 0,
        cancelledBySpecialist: 0,
        ignoredOffersCount: 0,
        disputesCount: 0,
        avgResponseTimeSec: 900,
        isVerifiedDocuments: Boolean(item.specialist.isVerifiedDocuments),
      };
      metrics.riskScore = calculateSpecialistRiskScore(metrics);

      const payload = {
        ...item.specialist,
        author: user._id,
        email: item.user.email,
        phone: item.user.phone,
        isActive: true,
        moderationStatus: "approved",
        bayesianScore,
        performanceMetrics: metrics,
        availability: {
          status: "available",
          updatedAt: new Date(),
        },
      };

      let specialist = await Specialist.findOne({ author: user._id });

      if (specialist) {
        Object.assign(specialist, payload);
        await specialist.save();
        updatedCount++;
        console.log(
          `🔄 Updated ${specialist.specialistCode} [${specialist.entityType}] - ${specialist.name.en} (${specialist.location.city})`,
        );
      } else {
        specialist = await Specialist.create(payload);
        createdCount++;
        console.log(
          `✔ Created ${specialist.specialistCode} [${specialist.entityType}] - ${specialist.name.en} (${specialist.location.city})`,
        );
      }

      await User.findByIdAndUpdate(user._id, {
        $addToSet: { specialistProfiles: specialist._id },
      });
    }

    await Specialist.syncIndexes();
    console.log(
      `✅ Seeding complete! Created: ${createdCount}, Updated: ${updatedCount}. Synced 2dsphere indexes.`,
    );
    process.exit(0);
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  }
}

seed();
