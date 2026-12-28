import { ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { grab } from './grab.js';

const cache = new Map();
let renderer = null;

export const initTextures = (r) => { renderer = r; };

/** Tải ảnh khi cần. Giải mã ngoài luồng chính để không giật hình; gọi nhiều lần chỉ tải một lần. */
export function loadTexture(file, { data = false, mips = true, clamp = false } = {}) {
  if (cache.has(file)) return cache.get(file);
  const job = (async () => {
    const bitmap = await createImageBitmap(await grab(`textures/${file}`, 'blob'), {
      imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
    });
    const t = new Texture(bitmap);
    t.flipY = false;
    t.colorSpace = data ? NoColorSpace : SRGBColorSpace;
    t.wrapS = clamp ? ClampToEdgeWrapping : RepeatWrapping;
    t.wrapT = ClampToEdgeWrapping;
    t.generateMipmaps = mips;
    t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = mips ? Math.min(8, renderer?.capabilities.getMaxAnisotropy() ?? 1) : 1;
    t.needsUpdate = true;
    renderer?.initTexture(t);
    return t;
  })();
  job.catch((e) => { console.warn(e.message); cache.delete(file); });
  cache.set(file, job);
  return job;
}
