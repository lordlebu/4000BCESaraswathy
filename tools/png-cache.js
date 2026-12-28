// Local build acceleration only. CI and releases always run the lossless encoder.
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { squeeze } = require('./squeeze-png');

function keyOf(...parts) {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex');
}

function cachedEncoder(directory, encode = squeeze) {
  const version = keyOf(fs.readFileSync(require.resolve('./squeeze-png')), process.version, process.versions.zlib);
  fs.mkdirSync(directory, { recursive: true });
  return input => {
    const key = keyOf(version, input);
    const file = path.join(directory, key);
    if (fs.existsSync(file)) {
      const entry = fs.readFileSync(file);
      const data = entry.subarray(64);
      if (entry.toString('ascii', 0, 64) === keyOf(key, data)) {
        return data.length ? data : input;
      }
      console.warn('Rebuilding damaged PNG cache entry', key);
    }
    const result = encode(input);
    // A zero-length payload means the original already won the size comparison.
    const payload = result.length < input.length ? result : Buffer.alloc(0);
    const temp = file + '.' + randomUUID();
    fs.writeFileSync(temp, Buffer.concat([Buffer.from(keyOf(key, payload)), payload]));
    fs.renameSync(temp, file);
    return result;
  };
}
module.exports = { cachedEncoder };
