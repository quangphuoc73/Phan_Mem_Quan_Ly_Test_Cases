// Acceptance criteria (AC): mỗi dòng sau nhãn "Acceptance criteria" / "Tiêu chí (Tiêu chuẩn) chấp nhận" là một AC (QĐ1).
// QĐ3: AC được nhận diện theo NỘI DUNG từng dòng đã chuẩn hóa, không theo số thứ tự,
// nên đổi thứ tự AC không làm mất liên kết; sửa nội dung một dòng = bỏ AC cũ, thêm AC mới.

// Bỏ ký hiệu đầu dòng (-, *, •, "1.", "2)") và khoảng trắng thừa
function normalize(line) {
  return String(line || '')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parse(text) {
  const seen = new Set();
  return String(text || '')
    .split(/\r?\n/)
    .map(normalize)
    .filter((l) => l && !seen.has(l) && seen.add(l));
}

// So hai danh sách AC: AC giữ nguyên, AC mới, AC bị bỏ (gồm cả AC bị sửa nội dung)
function diff(oldText, newText) {
  const before = parse(oldText);
  const after = parse(newText);
  return {
    kept: after.filter((a) => before.includes(a)),
    added: after.filter((a) => !before.includes(a)),
    removed: before.filter((b) => !after.includes(b)),
  };
}

// Hai đoạn chữ chỉ khác khoảng trắng, dấu câu, hoa/thường (VD "hiể n thị" và "hiển thị") coi là như nhau:
// sửa chữ nhỏ trên Jira không tính là đổi nội dung
const textKey = (t) => String(t || '').normalize('NFC').toLowerCase().replace(/[\s\p{P}]+/gu, '');
const sameText = (a, b) => textKey(a) === textKey(b);

// AC gần giống nhất trong candidates (AC bị sửa nội dung → AC mới thay thế), theo tỷ lệ từ trùng (Dice); dưới min thì null
const words = (t) => new Set(normalize(t).toLowerCase().split(/[^\p{L}\p{N}%$]+/u).filter(Boolean));
function closest(text, candidates, min = 0.6) {
  const a = words(text);
  let best = null;
  let score = min;
  for (const c of candidates) {
    const b = words(c);
    const common = [...a].filter((w) => b.has(w)).length;
    const d = (2 * common) / (a.size + b.size || 1);
    if (d >= score) (best = c), (score = d);
  }
  return best;
}

module.exports = { normalize, parse, diff, closest, sameText };
