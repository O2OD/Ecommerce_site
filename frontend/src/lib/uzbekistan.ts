export interface CityOption {
  name: string;
  districts: string[];
}

export const DEFAULT_ACTIVE_REGIONS = ["Samarqand"];

export const UZBEKISTAN_CITIES: CityOption[] = [
  {
    name: "Samarqand",
    districts: [
      "Samarqand shahri",
      "Urgut",
      "Pastdarg'om",
      "Kattaqo'rg'on",
      "Bulung'ur",
      "Jomboy",
      "Oqdaryo",
      "Tayloq",
      "Payariq",
      "Ishtixon",
      "Narpay",
      "Paxtachi",
      "Nurobod",
      "Qo'shrabot",
    ],
  },
  {
    name: "Toshkent shahri",
    districts: [
      "Chilonzor",
      "Yunusobod",
      "Mirzo Ulug'bek",
      "Yakkasaroy",
      "Shayxontohur",
      "Mirobod",
      "Olmazor",
      "Sergeli",
      "Uchtepa",
      "Yashnobod",
      "Bektemir",
      "Yangihayot",
    ],
  },
  {
    name: "Toshkent viloyati",
    districts: [
      "Nurafshon",
      "Chirchiq",
      "Olmaliq",
      "Angren",
      "Bekobod",
      "Yangiyo'l",
      "Zangiota",
      "Qibray",
      "Bo'stonliq",
      "Parkent",
    ],
  },
  {
    name: "Buxoro",
    districts: [
      "Buxoro shahri",
      "G'ijduvon",
      "Kogon",
      "Vobkent",
      "Romitan",
      "Shofirkon",
      "Qorako'l",
    ],
  },
  {
    name: "Farg'ona",
    districts: [
      "Farg'ona shahri",
      "Qo'qon",
      "Marg'ilon",
      "Rishton",
      "Quva",
      "Oltiariq",
      "Beshariq",
    ],
  },
  {
    name: "Andijon",
    districts: [
      "Andijon shahri",
      "Asaka",
      "Shahrixon",
      "Xo'jaobod",
      "Baliqchi",
      "Xonobod",
    ],
  },
  {
    name: "Namangan",
    districts: [
      "Namangan shahri",
      "Chust",
      "Pop",
      "Kosonsoy",
      "Uchqo'rg'on",
      "Chortoq",
    ],
  },
  {
    name: "Qashqadaryo",
    districts: [
      "Qarshi shahri",
      "Shahrisabz",
      "Kitob",
      "G'uzor",
      "Koson",
      "Muborak",
      "Chiroqchi",
    ],
  },
  {
    name: "Surxondaryo",
    districts: [
      "Termiz shahri",
      "Denov",
      "Sherobod",
      "Sho'rchi",
      "Boysun",
      "Qumqo'rg'on",
    ],
  },
  {
    name: "Jizzax",
    districts: [
      "Jizzax shahri",
      "G'allaorol",
      "Zomin",
      "Paxtakor",
      "Do'stlik",
      "Forish",
    ],
  },
  {
    name: "Sirdaryo",
    districts: [
      "Guliston shahri",
      "Yangiyer",
      "Shirin",
      "Sirdaryo tumani",
      "Boyovut",
    ],
  },
  {
    name: "Navoiy",
    districts: ["Navoiy shahri", "Zarafshon", "Karmana", "Nurota", "Qiziltepa"],
  },
  {
    name: "Xorazm",
    districts: ["Urganch", "Xiva", "Xonqa", "Gurlan", "Shovot", "Hazorasp"],
  },
  {
    name: "Qoraqalpog'iston",
    districts: [
      "Nukus shahri",
      "Xo'jayli",
      "Beruniy",
      "To'rtko'l",
      "Qo'ng'irot",
      "Chimboy",
    ],
  },
];

const LEGACY_CITY_ALIASES: Record<string, string> = {
  Tashkent: "Toshkent shahri",
  Samarkand: "Samarqand",
  Bukhara: "Buxoro",
  Fergana: "Farg'ona",
  Andijan: "Andijon",
  Navoi: "Navoiy",
  Khorezm: "Xorazm",
};

export function getActiveRegions(activeRegionsCsv?: string | null): CityOption[] {
  const names = (activeRegionsCsv || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const effectiveNames = names.length > 0 ? names : DEFAULT_ACTIVE_REGIONS;
  const matched = UZBEKISTAN_CITIES.filter((c) => effectiveNames.includes(c.name));
  return matched.length > 0 ? matched : [UZBEKISTAN_CITIES[0]];
}

export function normalizeCityName(
  cityName?: string | null,
  activeRegionsCsv?: string | null
): string {
  const active = getActiveRegions(activeRegionsCsv);
  if (!cityName) return active[0].name;
  const mapped = LEGACY_CITY_ALIASES[cityName] ?? cityName;
  const found = active.find((c) => c.name === mapped);
  return found ? found.name : active[0].name;
}

export function getRegionOption(
  cityName?: string | null,
  activeRegionsCsv?: string | null
): CityOption {
  const active = getActiveRegions(activeRegionsCsv);
  const normalized = normalizeCityName(cityName, activeRegionsCsv);
  return active.find((c) => c.name === normalized) || active[0];
}
