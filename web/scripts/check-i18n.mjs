import fs from 'node:fs';
import path from 'node:path';

function flattenKeys(obj, prefix = '', out = new Map()) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error(`Expected object at "${prefix || '<root>'}"`);
  }

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      if (value.trim() === '') {
        throw new Error(`Empty translation string at "${fullKey}"`);
      }
      out.set(fullKey, value);
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      flattenKeys(value, fullKey, out);
    } else {
      throw new Error(`Invalid translation value type at "${fullKey}"`);
    }
  }

  return out;
}

function extractPlaceholders(text) {
  const matches = text.match(/\{[a-zA-Z0-9_]+\}/g) || [];
  return [...new Set(matches)].sort().join(',');
}

const enPath = path.resolve(process.cwd(), 'messages', 'en.json');
const nePath = path.resolve(process.cwd(), 'messages', 'ne.json');

const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));
const neData = JSON.parse(fs.readFileSync(nePath, 'utf8'));

const enMap = flattenKeys(enData);
const neMap = flattenKeys(neData);

const missingInNe = [...enMap.keys()].filter((key) => !neMap.has(key));
const extraInNe = [...neMap.keys()].filter((key) => !enMap.has(key));
const mismatchedPlaceholders = [...enMap.keys()].filter(
  (key) =>
    neMap.has(key) &&
    extractPlaceholders(enMap.get(key)) !== extractPlaceholders(neMap.get(key)),
);

if (
  missingInNe.length > 0 ||
  extraInNe.length > 0 ||
  mismatchedPlaceholders.length > 0
) {
  if (missingInNe.length > 0) {
    console.error('Missing keys in ne.json:', missingInNe);
  }
  if (extraInNe.length > 0) {
    console.error('Extra keys in ne.json:', extraInNe);
  }
  if (mismatchedPlaceholders.length > 0) {
    console.error('Mismatched ICU placeholders:', mismatchedPlaceholders);
  }
  process.exit(1);
}

console.log(`check-i18n passed: ${enMap.size} matching keys across en.json and ne.json`);
