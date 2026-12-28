
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const assetsDir = path.join(__dirname, "src", "assets");
const srcDir = path.join(__dirname, "src");

const extensions = [".png", ".jpg", ".jpeg"];
const codeExtensions = [".js", ".jsx", ".ts", ".tsx", ".css", ".json"];

function getFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? getFiles(fullPath) : [fullPath];
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function main() {
  const imageFiles = getFiles(assetsDir).filter((file) =>
    extensions.includes(path.extname(file).toLowerCase())
  );

  const nameCounts = new Map();

  imageFiles.forEach((file) => {
    const name = path.basename(file);
    nameCounts.set(name, (nameCounts.get(name) || 0) + 1);
  });

  let originalSize = 0;
  let convertedSize = 0;
  const replacements = [];

  console.log(`Found ${imageFiles.length} images.`);

  for (const file of imageFiles) {
    const output = file.replace(/\.(png|jpe?g)$/i, ".webp");

    const inputSize = fs.statSync(file).size;
    originalSize += inputSize;

    await sharp(file)
      .webp({ quality: 82, effort: 5 })
      .toFile(output);

    const outputSize = fs.statSync(output).size;
    convertedSize += outputSize;

    const filename = path.basename(file);

    if (nameCounts.get(filename) === 1) {
      replacements.push({
        oldName: filename,
        newName: path.basename(output),
      });
    } else {
      console.warn(`Skipped ambiguous filename: ${filename}`);
    }

    console.log(
      `${filename}: ${(inputSize / 1024).toFixed(1)} KB → ${(outputSize / 1024).toFixed(1)} KB`
    );
  }

  const sourceFiles = getFiles(srcDir).filter((file) =>
    codeExtensions.includes(path.extname(file).toLowerCase())
  );

  let updatedFiles = 0;

  for (const file of sourceFiles) {
    let content = fs.readFileSync(file, "utf8");
    const originalContent = content;

    for (const item of replacements) {
      const regex = new RegExp(escapeRegex(item.oldName), "g");
      content = content.replace(regex, item.newName);
    }

    if (content !== originalContent) {
      fs.writeFileSync(file, content, "utf8");
      updatedFiles++;
    }
  }

  console.log("\n========== CONVERSION REPORT ==========");
  console.log(`Images converted: ${imageFiles.length}`);
  console.log(`Source files updated: ${updatedFiles}`);
  console.log(`Original size: ${(originalSize / 1024 / 1024).toFixed(2)} MB`);
  console.log(`WebP size: ${(convertedSize / 1024 / 1024).toFixed(2)} MB`);
  console.log(
    `Space saved: ${((originalSize - convertedSize) / 1024 / 1024).toFixed(2)} MB`
  );
  console.log("Original images have NOT been deleted.");
}

main().catch((error) => {
  console.error("Conversion failed:", error);
  process.exitCode = 1;
});
