export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('The image has no size');
    return image;
  } finally {
    // A loaded image does not need its URL any more.
    URL.revokeObjectURL(image.src);
  }
}
