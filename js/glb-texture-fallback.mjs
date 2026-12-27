const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function align4(length) {
  return (length + 3) & ~3;
}

function removeTextureFields(value) {
  if (Array.isArray(value)) {
    for (const item of value) removeTextureFields(item);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const key of Object.keys(value)) {
    if (key.endsWith('Texture')) delete value[key];
    else removeTextureFields(value[key]);
  }
}

export function stripGlbTextures(input) {
  if (!(input instanceof ArrayBuffer) || input.byteLength < 20) {
    throw new TypeError('GLB buffer is invalid.');
  }
  const source = new Uint8Array(input);
  const view = new DataView(input);
  if (view.getUint32(0, true) !== GLB_MAGIC || view.getUint32(4, true) !== 2 ||
      view.getUint32(8, true) !== input.byteLength) {
    throw new Error('Unsupported GLB header.');
  }

  const chunks = [];
  let offset = 12;
  let jsonIndex = -1;
  while (offset + 8 <= input.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + length;
    if (end > input.byteLength) throw new Error('GLB chunk exceeds file length.');
    const bytes = source.slice(start, end);
    chunks.push({ type, bytes });
    if (type === JSON_CHUNK) jsonIndex = chunks.length - 1;
    offset = end;
  }
  if (offset !== input.byteLength || jsonIndex < 0) throw new Error('GLB JSON chunk is missing or malformed.');

  const jsonText = decoder.decode(chunks[jsonIndex].bytes).replace(/\0+$/g, '').trim();
  const json = JSON.parse(jsonText);
  if (Array.isArray(json.materials)) {
    for (const material of json.materials) removeTextureFields(material);
  }
  delete json.images;
  delete json.textures;
  delete json.samplers;
  if (Array.isArray(json.extensionsUsed)) {
    json.extensionsUsed = json.extensionsUsed.filter((name) => name !== 'KHR_texture_transform');
  }
  if (Array.isArray(json.extensionsRequired)) {
    json.extensionsRequired = json.extensionsRequired.filter((name) => name !== 'KHR_texture_transform');
  }

  const rawJson = encoder.encode(JSON.stringify(json));
  const jsonLength = align4(rawJson.byteLength);
  const paddedJson = new Uint8Array(jsonLength);
  paddedJson.fill(0x20);
  paddedJson.set(rawJson);

  const outputChunks = chunks.map((chunk, index) => ({
    type: chunk.type,
    bytes: index === jsonIndex ? paddedJson : chunk.bytes
  }));
  const totalLength = 12 + outputChunks.reduce((sum, chunk) => sum + 8 + align4(chunk.bytes.byteLength), 0);
  const output = new ArrayBuffer(totalLength);
  const out = new DataView(output);
  const bytes = new Uint8Array(output);
  out.setUint32(0, GLB_MAGIC, true);
  out.setUint32(4, 2, true);
  out.setUint32(8, totalLength, true);

  let cursor = 12;
  for (const chunk of outputChunks) {
    const paddedLength = align4(chunk.bytes.byteLength);
    out.setUint32(cursor, paddedLength, true);
    out.setUint32(cursor + 4, chunk.type, true);
    bytes.set(chunk.bytes, cursor + 8);
    cursor += 8 + paddedLength;
  }
  return output;
}
