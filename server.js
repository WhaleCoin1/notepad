const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// File lưu dữ liệu — Render Free không có disk persistent nếu không gắn thêm
// Persistent Disk, nên mặc định lưu trong thư mục project. Nếu deploy có gắn
// Persistent Disk, đổi DATA_DIR sang đường dẫn của disk đó (ví dụ /data).
const DATA_DIR = process.env.DATA_DIR || __dirname;
const DATA_FILE = path.join(DATA_DIR, 'content.json');

function loadState() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed.content === 'string' && typeof parsed.version === 'number') {
      return parsed;
    }
  } catch (err) {
    // file chưa tồn tại hoặc lỗi đọc -> dùng state mặc định
  }
  return { content: '', version: 0, updatedAt: new Date().toISOString() };
}

function saveState(state) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(state), 'utf8');
}

let state = loadState();

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Lấy nội dung hiện tại + version
app.get('/api/content', (req, res) => {
  res.json({
    content: state.content,
    version: state.version,
    updatedAt: state.updatedAt
  });
});

// Lưu nội dung mới.
// Body: { content: string, version: number }
// Nếu version gửi lên khác version hiện tại trên server (nghĩa là có người
// khác đã lưu trước), trả về 409 kèm nội dung mới nhất để client tự xử lý
// (ví dụ hỏi người dùng có muốn ghi đè hay không).
app.post('/api/content', (req, res) => {
  const { content, version } = req.body || {};

  if (typeof content !== 'string') {
    return res.status(400).json({ error: 'content phải là chuỗi' });
  }

  if (typeof version === 'number' && version !== state.version) {
    return res.status(409).json({
      error: 'Nội dung đã bị người khác thay đổi',
      content: state.content,
      version: state.version,
      updatedAt: state.updatedAt
    });
  }

  state = {
    content,
    version: state.version + 1,
    updatedAt: new Date().toISOString()
  };
  saveState(state);

  res.json({
    content: state.content,
    version: state.version,
    updatedAt: state.updatedAt
  });
});

app.listen(PORT, () => {
  console.log(`Notepad server đang chạy tại http://localhost:${PORT}`);
});
