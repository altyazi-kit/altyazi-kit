// Turkish keyword hints for captions: which word to highlight and which emoji fits. Turkish words
// take suffixes ("paranı", "paralar", "parayla"), so stems of 4+ letters match the start of a word
// and shorter stems must match the whole word. Runs offline, no model needed.
import { normalizeWord } from './text.js';

const matches = (word: string, stem: string) => word === stem || (stem.length >= 4 && word.startsWith(stem));

// "on", "altı", "yüz" are left out on purpose: they also mean "front", "under", "face"
const NUMBERS = [
  'iki', 'üç', 'dört', 'beş', 'yedi', 'sekiz', 'dokuz', 'yirmi', 'otuz', 'kırk', 'elli',
  'bin', 'milyon', 'milyar', 'birinci', 'ikinci', 'üçüncü', 'yüzde',
];

const EMPHASIS = [
  'asla', 'hiç', 'hiçbir', 'sakın', 'kesinlikle', 'gerçekten', 'inanılmaz', 'gizli', 'sır', 'sırrı',
  'bedava', 'ücretsiz', 'hemen', 'şimdi', 'bugün', 'en', 'çok', 'herkes', 'kimse', 'tek', 'ilk',
  'son', 'yeni', 'önemli', 'dikkat', 'hata', 'yanlış', 'doğru', 'neden', 'nasıl', 'sadece',
  'mutlaka', 'büyük', 'para', 'ama', 'fark', 'sonuç',
];

/** Whether a Turkish word is worth highlighting in a caption (numbers, "asla", "gerçekten", "bedava"...). */
export function isEmphasis(text: string): boolean {
  const w = normalizeWord(text, 'tr');
  if (!w) return false;
  if (/\d/.test(w)) return true;
  return NUMBERS.some((s) => matches(w, s)) || EMPHASIS.some((s) => matches(w, s));
}

const EMOJI: [string, string][] = [
  ['para', '💰'], ['zengin', '💰'], ['kazan', '💸'], ['maaş', '💸'], ['sağlık', '💚'], ['spor', '💪'],
  ['kas', '💪'], ['güçlü', '💪'], ['kilo', '⚖️'], ['uyku', '😴'], ['sabah', '☀️'], ['gece', '🌙'],
  ['kahve', '☕'], ['kahvaltı', '🍳'], ['yemek', '🍔'], ['su', '💧'], ['aşk', '❤️'], ['kalp', '❤️'],
  ['sevgi', '❤️'], ['beğen', '❤️'], ['telefon', '📱'], ['ateş', '🔥'], ['hızlı', '⚡'], ['zaman', '⏰'],
  ['saat', '⏰'], ['hata', '❌'], ['yanlış', '❌'], ['doğru', '✅'], ['dikkat', '⚠️'], ['gizli', '🤫'],
  ['sır', '🤫'], ['sırrı', '🤫'], ['fikir', '💡'], ['fikri', '💡'], ['öğren', '📚'], ['kitap', '📚'],
  ['ders', '📚'], ['sınav', '📝'], ['okul', '🏫'], ['başarı', '🏆'], ['hedef', '🎯'], ['iş', '💼'],
  ['ev', '🏠'], ['araba', '🚗'], ['tatil', '🏖️'], ['dünya', '🌍'], ['müzik', '🎵'], ['mutlu', '😊'],
  ['üzgün', '😢'], ['şok', '🤯'], ['inanılmaz', '🤯'], ['komik', '😂'], ['takip', '👉'], ['kaydet', '📌'],
  ['yorum', '💬'], ['video', '🎬'], ['kamera', '📸'], ['fotoğraf', '📸'], ['bebek', '👶'], ['köpek', '🐶'],
  ['kedi', '🐱'], ['yapay', '🤖'], ['robot', '🤖'], ['bilgisayar', '💻'], ['internet', '🌐'],
  ['yıldız', '⭐'], ['ünlü', '⭐'], ['soru', '❓'], ['neden', '🤔'], ['düşün', '🤔'],
];

/** An emoji that fits a Turkish word ("paranı" -> 💰, "kahvaltıda" -> 🍳), or null. */
export function emojiFor(text: string): string | null {
  const w = normalizeWord(text, 'tr');
  if (!w) return null;
  return EMOJI.find(([stem]) => matches(w, stem))?.[1] ?? null;
}
