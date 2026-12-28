
const productImageFiles = import.meta.glob(
  "../assets/products/**/*.webp",
  { eager: true, import: "default" }
);

// Normalize filename and remove extension
const normalizeFileName = (name) =>
  name
    .split("/")
    .pop()
    .replace(/\.(png|webp)$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Create image map with WebP priority
const imageMap = {};

Object.entries(productImageFiles).forEach(([path, imageUrl]) => {
  const fileName = normalizeFileName(path);
  const isWebP = /\.webp$/i.test(path);

  if (!imageMap[fileName] || isWebP) {
    imageMap[fileName] = imageUrl;
  }
});

// Get single product image
export const getProductImage = (imageName) => {
  if (!imageName) return "";

  const fileName = normalizeFileName(imageName);

  return imageMap[fileName] || "";
};

// Get all product images
export const getProductImages = (product) => {
  if (!product) return [];

  const images = Array.isArray(product.images)
    ? product.images
    : [];

  const resolvedImages = images
    .map((image) => getProductImage(image))
    .filter(Boolean);

  if (resolvedImages.length > 0) {
    return resolvedImages;
  }

  const fallbackImage = getProductImage(product.image);

  return fallbackImage ? [fallbackImage] : [];
};

