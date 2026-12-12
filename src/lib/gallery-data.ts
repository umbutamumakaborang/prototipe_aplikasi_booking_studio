export const GALLERY_FILTERS = [
  "All",
  "Self Portrait",
  "Self Landscape",
  "Photobox 4R",
  "Expresso",
  "Midnight Blue",
  "Curtain Blue",
  "Off-White",
  "Cool Gray",
  "Baby Blue",
  "Photobox White",
] as const;

export type GalleryFilterTag = (typeof GALLERY_FILTERS)[number];

export interface GalleryPhotoItem {
  id: string;
  title: string;
  category: "Self Portrait" | "Self Landscape" | "Photobox 4R";
  tags: readonly GalleryFilterTag[];
  src: string;
  width: number;
  height: number;
  roomId: string;
  packageLabel: string;
  price: number;
  durationLabel: string;
  backdrop: string;
  alt: string;
}

export const STUDIO_GALLERY_ITEMS: GalleryPhotoItem[] = [
  {
    id: "gal-exp-01",
    title: "Olive Besties Expresso",
    category: "Self Portrait",
    tags: ["Self Portrait", "Expresso"],
    src: "/gallery/expresso-01.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Expresso Seamless",
    alt: "Dua sahabat berjaket zaitun berpose ceria di Studio Self Foto dengan latar Expresso",
  },
  {
    id: "gal-mid-01",
    title: "Streetwear Trio Midnight Curtain",
    category: "Self Portrait",
    tags: ["Self Portrait", "Midnight Blue", "Curtain Blue"],
    src: "/gallery/midnight-curtain-01.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Midnight Blue Curtain",
    alt: "Tiga sahabat bergaya streetwear di depan tirai beludru biru malam Studio Self Foto",
  },
  {
    id: "gal-sp-01",
    title: "Couple Off-White Portrait",
    category: "Self Portrait",
    tags: ["Self Portrait", "Off-White"],
    src: "/gallery/self-portrait-01.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Off-White Seamless",
    alt: "Pasangan muda tersenyum memegang remote shutter di Studio Self Foto latar Off-White",
  },
  {
    id: "gal-exp-02",
    title: "Full-Body Minimalist Expresso",
    category: "Self Portrait",
    tags: ["Self Portrait", "Expresso"],
    src: "/gallery/expresso-02.jpg",
    width: 800,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Expresso Seamless",
    alt: "Potret penuh badan bergaya santai di Studio Self Foto dengan latar Expresso",
  },
  {
    id: "gal-bb-01",
    title: "Editorial Beanie Baby Blue",
    category: "Self Portrait",
    tags: ["Self Portrait", "Baby Blue"],
    src: "/gallery/baby-blue-01.jpg",
    width: 800,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Baby Blue Seamless",
    alt: "Potret editorial kasual dengan latar Baby Blue lembut di Studio Self Foto",
  },
  {
    id: "gal-mid-02",
    title: "Couple Piggyback Curtain Blue",
    category: "Self Portrait",
    tags: ["Self Portrait", "Midnight Blue", "Curtain Blue"],
    src: "/gallery/midnight-curtain-02.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Curtain Blue Velvet",
    alt: "Pasangan berpose seru di depan tirai Midnight Blue di Studio Self Foto",
  },
  {
    id: "gal-sl-01",
    title: "Besties Group Landscape",
    category: "Self Landscape",
    tags: ["Self Landscape", "Off-White"],
    src: "/gallery/self-landscape-01.jpg",
    width: 1200,
    height: 900,
    roomId: "22222222-2222-4222-8222-000000000002",
    packageLabel: "Studio Self Foto - Self Landscape (Rame-Rame)",
    price: 160000,
    durationLabel: "25 Menit (Take Foto Sepuasnya)",
    backdrop: "Wide Off-White Backdrop",
    alt: "Enam sahabat tertawa bersama di Studio Self Foto paket Self Landscape",
  },
  {
    id: "gal-pb-01",
    title: "Besties Photobox 4R White",
    category: "Photobox 4R",
    tags: ["Photobox 4R", "Photobox White"],
    src: "/gallery/photobox-4r-01.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000003",
    packageLabel: "Studio Photobox (Include 1x Cetak 4R)",
    price: 30000,
    durationLabel: "Include 1x Cetak Ukuran 4R",
    backdrop: "Photobox White Booth",
    alt: "Kolase cetak 4R Photobox dua sahabat berkacamata di bilik putih cerah",
  },
  {
    id: "gal-sp-02",
    title: "Solo Cool Gray Portrait",
    category: "Self Portrait",
    tags: ["Self Portrait", "Cool Gray"],
    src: "/gallery/self-portrait-02.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000001",
    packageLabel: "Studio Self Foto - Self Portrait",
    price: 55000,
    durationLabel: "15 Menit (Bebas Take Foto)",
    backdrop: "Cool Gray Seamless",
    alt: "Potret solo dengan bunga kering di Studio Self Foto latar Cool Gray",
  },
  {
    id: "gal-pb-exp-01",
    title: "Expressive Photobox Expresso 4R",
    category: "Photobox 4R",
    tags: ["Photobox 4R", "Expresso"],
    src: "/gallery/photobox-expresso-01.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000003",
    packageLabel: "Studio Photobox (Include 1x Cetak 4R)",
    price: 30000,
    durationLabel: "Include 1x Cetak Ukuran 4R",
    backdrop: "Expresso Photobox Booth",
    alt: "Cetak kolase 4 frame Photobox ukuran 4R dengan latar cokelat expresso hangat",
  },
  {
    id: "gal-sl-02",
    title: "Family Warm Landscape",
    category: "Self Landscape",
    tags: ["Self Landscape", "Off-White"],
    src: "/gallery/self-landscape-02.jpg",
    width: 1200,
    height: 900,
    roomId: "22222222-2222-4222-8222-000000000002",
    packageLabel: "Studio Self Foto - Self Landscape (Rame-Rame)",
    price: 160000,
    durationLabel: "25 Menit (Take Foto Sepuasnya)",
    backdrop: "Wide Cyclorama White",
    alt: "Keluarga berlima berpose rapi di Studio Self Foto paket Self Landscape",
  },
  {
    id: "gal-pb-02",
    title: "Couple Photobox Baby Blue 4R",
    category: "Photobox 4R",
    tags: ["Photobox 4R", "Baby Blue"],
    src: "/gallery/photobox-4r-02.jpg",
    width: 900,
    height: 1200,
    roomId: "22222222-2222-4222-8222-000000000003",
    packageLabel: "Studio Photobox (Include 1x Cetak 4R)",
    price: 30000,
    durationLabel: "Include 1x Cetak Ukuran 4R",
    backdrop: "Baby Blue Photobox Booth",
    alt: "Cetak 4R Photobox pasangan berpose hati di bilik biru pastel",
  },
];

export function filterGalleryItems(
  items: GalleryPhotoItem[],
  filter: GalleryFilterTag
): GalleryPhotoItem[] {
  if (filter === "All") return items;
  return items.filter(
    (item) => item.category === filter || item.tags.includes(filter)
  );
}
