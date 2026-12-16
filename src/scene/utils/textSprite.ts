import * as THREE from 'three';

const ARABIC_FONT =
  '"IBM Plex Sans Arabic", "Cairo", "Tajawal", "Segoe UI", "Tahoma", "Noto Sans Arabic", sans-serif';

export interface LabelSpriteOptions {
  bgColor?: string;
  borderColor?: string;
  textColor?: string;
  subTextColor?: string;
  fontSize?: number;
  paddingX?: number;
  paddingY?: number;
  worldHeight?: number;
  subText?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function createArabicLabelSprite(
  text: string,
  options: LabelSpriteOptions = {}
): THREE.Sprite {
  const {
    bgColor = 'rgba(255, 255, 255, 0.95)',
    borderColor = '#0284c7',
    textColor = '#0f172a',
    subTextColor = '#475569',
    fontSize = 30,
    paddingX = 24,
    paddingY = 14,
    worldHeight = 0.42,
    subText
  } = options;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0 }));
  }

  ctx.font = `700 ${fontSize}px ${ARABIC_FONT}`;
  const mainWidth = ctx.measureText(text).width;

  let subWidth = 0;
  const subFontSize = Math.round(fontSize * 0.72);
  if (subText) {
    ctx.font = `500 ${subFontSize}px ${ARABIC_FONT}`;
    subWidth = ctx.measureText(subText).width;
  }

  const contentWidth = Math.max(mainWidth, subWidth);
  const width = Math.ceil(contentWidth + paddingX * 2);
  const height = Math.ceil(
    (subText ? fontSize * 1.3 + subFontSize * 1.35 : fontSize * 1.35) + paddingY * 2
  );

  canvas.width = Math.max(64, width);
  canvas.height = Math.max(32, height);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  drawRoundedRect(ctx, 3, 3, canvas.width - 6, canvas.height - 6, 16);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = `700 ${fontSize}px ${ARABIC_FONT}`;
  if (subText) {
    ctx.fillText(text, canvas.width / 2, paddingY + fontSize * 0.65);
    ctx.fillStyle = subTextColor;
    ctx.font = `600 ${subFontSize}px ${ARABIC_FONT}`;
    ctx.fillText(subText, canvas.width / 2, canvas.height - paddingY - subFontSize * 0.55);
  } else {
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(material);
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(worldHeight * aspect, worldHeight, 1);
  return sprite;
}

export function createCardCanvasTexture(
  title: string,
  lines: string[],
  accentHex = '#0284c7',
  bgHex = '#ffffff'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.direction = 'rtl';
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = accentHex;
    ctx.fillRect(6, 6, canvas.width - 12, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 30px ${ARABIC_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width - 26, 44);

    ctx.fillStyle = '#0f172a';
    ctx.font = `600 24px ${ARABIC_FONT}`;
    lines.forEach((line, idx) => {
      ctx.fillText(line, canvas.width - 26, 128 + idx * 54);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
