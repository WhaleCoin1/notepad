# Notepad dùng chung

Một trang web notepad — giao diện giống RapidTables Notepad (thanh menu File/Edit/View/Help,
toolbar, vùng soạn thảo toàn màn hình) — nhưng **mọi người truy cập trang đều xem và
chỉnh sửa cùng một nội dung duy nhất**, lưu trên server.

## Cấu trúc project

```
notepad-app/
├── server.js          # Backend Express: API lưu/đọc nội dung
├── package.json
└── public/
    ├── index.html      # Giao diện
    ├── style.css        # Style (có dark mode)
    └── app.js           # Logic: menu, toolbar, đồng bộ với server
```

## Chạy thử trên máy (local)

Yêu cầu: Node.js >= 18.

```bash
npm install
npm start
```

Mở trình duyệt vào `http://localhost:3000`.

Nội dung được lưu vào file `content.json` ngay trong thư mục project.

## Deploy lên Render (miễn phí)

1. Đẩy project này lên một repository GitHub (tạo repo mới, `git init`, `git add .`,
   `git commit`, `git push`).
2. Vào [render.com](https://render.com) → đăng nhập (có thể dùng GitHub) → **New** → **Web Service**.
3. Chọn repo vừa đẩy lên.
4. Cấu hình:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: Free
5. Bấm **Create Web Service**. Render sẽ build và cấp cho bạn một URL dạng
   `https://ten-app-cua-ban.onrender.com` — đây chính là website thật, ai có link đều
   vào được.

### Lưu ý quan trọng về việc lưu dữ liệu trên Render Free

Gói **Free** của Render dùng **disk tạm (ephemeral)** — nghĩa là mỗi khi service bị
restart (sau khi "ngủ" do không có người truy cập, hoặc khi bạn deploy lại), file
`content.json` sẽ **bị mất, nội dung notepad trở về rỗng**.

Nếu bạn cần nội dung **không bao giờ mất** dù server có restart, có 2 cách:

**Cách A — Gắn Persistent Disk (Render có gói trả phí mới hỗ trợ, free tier không có)**
Không khả dụng ở free tier, nên bỏ qua nếu muốn miễn phí hoàn toàn.

**Cách B — Đổi sang lưu trên một dịch vụ database free bên ngoài (khuyên dùng)**
Ví dụ free database: [Neon](https://neon.tech) (Postgres free), hoặc đơn giản hơn là
[JSONBin.io](https://jsonbin.io) / [Upstash Redis](https://upstash.com) (free tier).
Nếu bạn muốn, cho tôi biết bạn thích dùng cái nào, tôi sẽ sửa `server.js` để lưu vào
đó thay vì file `content.json`, để nội dung không bị mất khi server restart.

Nếu bạn chỉ cần dùng tạm/test/demo, không sao — cứ deploy như hướng dẫn trên,
chỉ cần biết là thi thoảng nội dung có thể bị reset.

## Deploy lên Railway (thay thế, cũng free tier)

Tương tự Render: tạo project mới từ GitHub repo, Railway tự nhận `npm start`.
Railway cũng dùng disk tạm ở free tier — lưu ý giống Render.

## Cách hoạt động (tóm tắt kỹ thuật)

- `GET /api/content` — trả về nội dung hiện tại + số phiên bản (`version`).
- `POST /api/content` — lưu nội dung mới. Gửi kèm `version` mà client đang có;
  nếu server đã có `version` mới hơn (do người khác vừa lưu), trả về lỗi `409` kèm
  nội dung mới nhất, để tránh 2 người lưu cùng lúc đè mất nội dung của nhau.
- Trình duyệt tự lưu khi bạn gõ (đợi 0.7s sau khi ngừng gõ), và tự kiểm tra thay đổi
  từ người khác mỗi 3 giây.
