
const productImageFiles = import.meta.glob(
  "../assets/products/**/*.png",
  {
    eager: true,
    import: "default",
  }
);

// Normalize filenames to handle extra spaces and uppercase/lowercase
const normalizeFileName = (name) =>
  name
    .split("/")
    .pop()
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Create image map
const imageMap = {};

Object.entries(productImageFiles).forEach(([path, imageUrl]) => {
  const fileName = normalizeFileName(path);
  imageMap[fileName] = imageUrl;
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
