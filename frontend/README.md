# ONE MORE: frontend

Giao diện cho kỹ thuật viên giác sơ đồ: mở bộ rập, chạy solver, xem sơ đồ trên khổ vải 6000 × 1500 mm, kiểm tra theo đúng quy tắc của đề, tải `placements.json`, so sánh các phương án và thử cắt phụ kiện từ vải dư (ONE MORE LIFE).

## Chạy

```bash
npm install
cp .env.example .env.local   # mặc định VITE_API_MODE=http, cần backend Python
npm run dev                  # http://localhost:5173
```

Dev server chuyển `/api` tới `BACKEND_URL` (mặc định `http://127.0.0.1:8000`). Nếu chỉ cần demo giao diện không có backend, đổi `VITE_API_MODE=mock` trong `.env.local`. Hợp đồng API nằm ở [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).

| Lệnh             | Việc                               |
| ---------------- | ---------------------------------- |
| `npm run build`  | Type-check và build ra `dist/`     |
| `npm test`       | Test bộ kiểm tra hình học (Vitest) |
| `npm run lint`   | oxlint                             |
| `npm run format` | Prettier                           |

## Cấu trúc

Code chia theo **nghiệp vụ** (feature-based). Mỗi thư mục trong `features/` là một việc người dùng làm được, gom đủ component, hook, API, worker và test của việc đó. `pages/` ghép các feature thành màn hình.

```
src/
  app/                        khởi động: App (provider), router, khung trang (header + LayoutCheckRunner)
  pages/                      mỗi route một thư mục; chỉ ghép feature, gần như không có logic
    workspace/                Bàn giác  (/)
    compare/                  So sánh   (/so-sanh)
    offcut/                   Vải dư    (/vai-du)
  features/
    pattern-input/            mở bộ rập: file mẫu, kéo thả JSON, tóm tắt các mảnh
    solver-job/               gửi job lên FastAPI (hoặc mock), theo dõi tiến độ, nhận placements
    layout-list/              danh sách phương án, chọn/xóa, nạp placements.json có sẵn
    layout-viewer/            canvas tấm vải: thước mm, biên vải, zoom/kéo, đánh dấu vi phạm
    layout-check/             kiểm tra như checker BTC (chạy trong Web Worker), badge, danh sách vi phạm
    layout-export/            xuất placements.json: tải, chép, SHA-256
    layout-compare/           xếp hạng hai phương án theo luật của đề (WA, rồi thời gian)
    offcut-reuse/             ONE MORE LIFE: xếp rập phụ kiện vào vải dư (Web Worker)
    server-status/            trạng thái máy chủ trên header (GET /health)
  shared/                     dùng chung, không biết gì về feature
    api/client.ts             fetch tới /api/v1, lỗi tiếng Việt
    components/               Button, Dropzone, NotchMeter, Section, Segmented
    config/env.ts             VITE_API_MODE, VITE_API_BASE_URL
    lib/                      hình học, cận trên, đọc/ghi JSON đề, format số, tải file, bảng màu, RPC Web Worker
    store/session.ts          bộ rập đang mở và các phương án (Zustand)
    types/                    kiểu dữ liệu của đề (problem), phương án (layout), kết quả kiểm tra (validation)
    styles/                   token thiết kế và CSS nền
public/samples/               5 file thật từ dataset BTC, ví dụ trong đề, 1 test có hình tròn
```

Bên trong một feature (chỉ tạo thư mục khi cần):

```
features/<ten>/
  components/   React component
  hooks/        hook React
  api/          gọi backend
  utils/        TypeScript thuần, có test *.test.ts nằm cạnh
  worker/       Web Worker và client gọi nó
  index.ts      public API: thứ gì không export ở đây là chuyện nội bộ
```

**Luật import**

- `pages` → `features` → `shared`. Không import ngược chiều.
- Feature không import feature khác. Hai feature cần phối hợp thì page truyền qua props (ví dụ `LayoutListPanel renderStatus={(l) => <CheckBadge layout={l} />}`), hoặc qua `shared/store`.
- Từ ngoài feature chỉ import qua `index.ts`: `import { MarkerCanvas } from '@/features/layout-viewer'`, không import sâu vào `components/`.
- Trong cùng một feature dùng đường dẫn tương đối. `@/` là alias của `src/`.

**Thêm màn mới:** tạo `pages/<ten>/<Ten>Page.tsx` và `pages/<ten>/index.ts`, khai báo route trong `app/router.tsx`, thêm link trong `app/layout/AppShell.tsx`. Logic mới thì làm thành feature riêng rồi ghép vào page.

## Quy ước

- Không hiển thị số liệu của mock như kết quả thật. Ở chế độ mock, header ghi "Chế độ giả lập".
- Kết quả kiểm tra trên web là kiểm tra nội bộ. Chỉ được ghi "đã xác thực BTC" khi đã nộp thử trên checker chính thức.
- Hệ tọa độ của đề có trục y hướng lên; SVG có trục y hướng xuống. Phép lật trục chỉ làm ở `MarkerCanvas` (`W − y`).
- Màu, cỡ chữ, khoảng cách lấy từ `src/shared/styles/tokens.css`, không viết cứng trong component.
