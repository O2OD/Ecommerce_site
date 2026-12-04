export interface CityOption {
  name: string;
  districts: string[];
}

export const UZBEKISTAN_CITIES: CityOption[] = [
  {
    name: "Tashkent",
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
    name: "Samarkand",
    districts: [
      "Samarqand shahri",
      "Urgut",
      "Pastdarg'om",
      "Kattaqo'rg'on",
      "Bulung'ur",
      "Jomboy",
      "Oqdaryo",
    ],
  },
  {
    name: "Bukhara",
    districts: [
      "Buxoro shahri",
      "G'ijduvon",
      "Kogon",
      "Vobkent",
      "Romitan",
      "Shofirkon",
    ],
  },
  {
    name: "Fergana",
    districts: [
      "Farg'ona shahri",
      "Qo'qon",
      "Marg'ilon",
      "Rishton",
      "Quva",
      "Oltiariq",
    ],
  },
  {
    name: "Andijan",
    districts: [
      "Andijon shahri",
      "Asaka",
      "Shahrixon",
      "Xo'jaobod",
      "Baliqchi",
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
    ],
  },
  {
    name: "Navoi",
    districts: ["Navoiy shahri", "Zarafshon", "Karmana", "Nurota"],
  },
  {
    name: "Khorezm",
    districts: ["Urganch", "Xiva", "Xonqa", "Gurlan", "Shovot"],
  },
];
