export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  fileName: string;
  byteSize: number;
}

const MAX_DATA_URL_LENGTH = 175000;
const MAX_DIMENSION = 1080;

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지 파일을 읽을 수 없습니다.'));
    img.src = objectUrl;
  });
}

export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('이미지 파일(JPG, PNG, WebP 등)만 업로드할 수 있습니다.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('15MB 이하의 이미지 파일을 선택해 주세요.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('이미지 변환을 지원하지 않는 브라우저입니다.');
    }

    let scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
    const qualitySteps = [0.82, 0.72, 0.62, 0.5];
    let bestDataUrl = '';

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const targetWidth = Math.max(1, Math.round((img.width || 1) * scale));
      const targetHeight = Math.max(1, Math.round((img.height || 1) * scale));
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      for (const quality of qualitySteps) {
        const candidate = canvas.toDataURL('image/jpeg', quality);
        bestDataUrl = candidate;
        if (candidate.length <= MAX_DATA_URL_LENGTH) {
          return {
            dataUrl: candidate,
            mimeType: 'image/jpeg',
            fileName: file.name.slice(0, 120) || 'blog-image.jpg',
            byteSize: Math.round((candidate.length * 3) / 4),
          };
        }
      }
      scale *= 0.72;
    }

    if (bestDataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error('이미지 용량이 너무 큽니다. 더 작은 이미지를 선택해 주세요.');
    }

    return {
      dataUrl: bestDataUrl,
      mimeType: 'image/jpeg',
      fileName: file.name.slice(0, 120) || 'blog-image.jpg',
      byteSize: Math.round((bestDataUrl.length * 3) / 4),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
