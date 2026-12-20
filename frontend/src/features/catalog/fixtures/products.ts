import type { Product, Variant } from "../model/catalog";

export const categories = [
  { id: "road", name: "Đường trường", kind: "BIKE" },
  { id: "mtb", name: "Địa hình", kind: "BIKE" },
  { id: "city", name: "Thành phố", kind: "BIKE" },
  { id: "helmet", name: "Mũ bảo hiểm", kind: "ACCESSORY" },
  { id: "gear", name: "Trang bị", kind: "ACCESSORY" },
];
const variant = (
  id: string,
  color: string,
  size: string,
  price: number,
  image: string,
  inStock = true,
  listPrice = price,
): Variant => ({ id, color, size, price, image, inStock, listPrice });
const bike = (
  slug: string,
  name: string,
  category: string,
  price: number,
  image: string,
  brand = "VeloAxis",
  inStock = true,
): Product => ({
  id: slug,
  slug,
  name,
  kind: "BIKE",
  category,
  brand,
  description:
    category === "road"
      ? "Khung xe nhẹ, tư thế lái linh hoạt. Sẵn sàng cho những cung đường dài và những chuyến đi cuối tuần."
      : "Người bạn đồng hành cho hành trình mỗi ngày. Thiết kế gọn gàng, vận hành linh hoạt trên nhiều cung đường.",
  specs: {
    Khung: "Nhôm 6061",
    "Bộ truyền động": "Shimano 2 × 11",
    Phanh: "Đĩa thủy lực",
    "Bánh xe": "700C",
  },
  variants: [variant(`${slug}-black-m`, "Đen", "M", price, image, inStock)],
  images: [image, "/catalog/bike-detail.svg"],
});
const r1 = bike(
  "veloaxis-r1",
  "VeloAxis R1",
  "road",
  18900000,
  "/catalog/bike-orange.svg",
);
r1.variants = [
  variant("r1-black-s", "Đen", "S", 18900000, "/catalog/bike-orange.svg"),
  variant("r1-black-m", "Đen", "M", 18900000, "/catalog/bike-orange.svg"),
  variant(
    "r1-black-l",
    "Đen",
    "L",
    18900000,
    "/catalog/bike-orange.svg",
    false,
  ),
  variant(
    "r1-green-m",
    "Xanh",
    "M",
    20900000,
    "/catalog/bike-green.svg",
    true,
    22900000,
  ),
];
r1.images.push("/catalog/bike-green.svg");
const trail = bike(
  "veloaxis-trail-x",
  "VeloAxis Trail X",
  "mtb",
  14500000,
  "/catalog/bike-green.svg",
);
trail.variants[0].listPrice = 15900000;
export const products: Product[] = [
  r1,
  trail,
  bike(
    "veloaxis-urban-3",
    "VeloAxis Urban 3",
    "city",
    8900000,
    "/catalog/bike-blue.svg",
  ),
  bike(
    "veloaxis-sprint-s",
    "VeloAxis Sprint S",
    "road",
    22900000,
    "/catalog/bike-white.svg",
  ),
  bike(
    "veloaxis-summit",
    "VeloAxis Summit",
    "mtb",
    19900000,
    "/catalog/bike-orange.svg",
    "VeloAxis",
    false,
  ),
  bike(
    "veloaxis-city-2",
    "VeloAxis City 2",
    "city",
    7500000,
    "/catalog/bike-green.svg",
  ),
  bike(
    "giant-contend",
    "Giant Contend",
    "road",
    25000000,
    "/catalog/bike-blue.svg",
    "Giant",
  ),
  bike(
    "giant-escape",
    "Giant Escape",
    "city",
    11000000,
    "/catalog/bike-white.svg",
    "Giant",
  ),
  {
    id: "helmet",
    slug: "mu-aero",
    name: "Mũ bảo hiểm Aero",
    kind: "ACCESSORY",
    category: "helmet",
    brand: "VeloAxis",
    description: "Mũ bảo hiểm gọn nhẹ với khe thoáng khí và quai điều chỉnh.",
    specs: { Vỏ: "Polycarbonate", "Lớp đệm": "EPS", "Khối lượng": "260 g" },
    variants: [
      variant(
        "helmet-m",
        "Cam",
        "M",
        450000,
        "/catalog/helmet.svg",
        true,
        600000,
      ),
      variant("helmet-l", "Cam", "L", 600000, "/catalog/helmet.svg", false),
    ],
    images: ["/catalog/helmet.svg"],
  },
  {
    id: "bottle",
    slug: "binh-nuoc-flow",
    name: "Bình nước Flow",
    kind: "ACCESSORY",
    category: "gear",
    brand: "Giant",
    description:
      "Bình nước cho các chuyến đạp xe hằng ngày, nắp dễ mở và thân bình dễ cầm.",
    specs: { "Dung tích": "650 ml", "Chất liệu": "Nhựa không BPA" },
    variants: [
      variant("bottle-default", "", "", 180000, "/catalog/bottle.svg"),
    ],
    images: ["/catalog/bottle.svg"],
  },
];
