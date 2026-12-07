# Rewrite Roadmap

**Dự thảo:** chủ dự án đã xác nhận ưu tiên parity và thứ tự V1 Community → V1.1
Enterprise → V2 tối ưu. Thứ tự các wave, kiến trúc và thời điểm triển khai các
track vẫn cần thảo luận; không xem chúng là quyết định đã chốt.

Nguồn tham chiếu port:
`../odoo-old` = upstream Odoo 20.0 **sạch, zero drift** @ `67611077d3ee`, branch `20.0` = `origin/20.0`, không addon tùy biến, không dump DB.

## Mục tiêu

Khách hàng di chuyển sang nền tảng mới **tối ưu hơn** Odoo 20.

| Phase | Nội dung | Nguyên tắc |
| --- | --- | --- |
| **Phase 1 — Parity** | Giữ **toàn bộ** hành vi của Odoo cũ (Odoo 20) | Chưa tối ưu; port và test hành vi |
| **Phase 2 — Tối ưu (V2)** | Sửa những điểm chưa hợp lý | Chỉ bắt đầu sau khi Phase 1 parity xong |

Thứ tự phiên bản: **V1 (Community parity) → V1.1 (Enterprise parity) → V2 (tối ưu)**.

Ưu tiên hiện tại (theo Q2): **viết và test hành vi đúng Odoo cũ trước**. Thời điểm làm
data migration, API, UI và safety spine chưa được quyết định (xem "Các track").

## Thuật ngữ

- **Port**: viết lại hành vi Odoo (Python → TypeScript), kiểm chứng parity.
- **Migrate / import**: chuyển dữ liệu của một Tenant — không phải port, để sau.
- **Parity**: hành vi khớp Odoo 20 trong phạm vi được xác định và kiểm chứng. Một số
  vector tính toán được so bit-for-bit bằng `Object.is`; không suy rộng ra mọi hành vi.
- **Family**: nhóm addon theo phụ thuộc (tax, base, account, stock, …) — xem waves.

## Phạm vi nguồn (đã verify)

- 655 addons: **632 production candidates**, 239 `l10n_*`, 20 `test_*` (giữ làm test).
- `odoo-old` **chỉ có Community** (repo `odoo/odoo`). Enterprise là repo riêng → V1.1 cần
  pin source Enterprise riêng + verify license/ranh giới addon (chưa có trong workspace).
- `odoo/` core (1,248 files) **không port nguyên trạng**, thay bằng kiến trúc mới:

| `odoo/` core | Thay bằng | Trạng thái |
| --- | --- | --- |
| `sql_db.py` + `upgrade/` | `pkg-db`: Prisma migrations + importer | schema ✓, importer ✗ |
| `tools/` (`float_utils`…) | pure packages | `float_utils` ✓ trong `pkg-currency` |
| `http/` + `service/` + `netsvc.py` | typed REST, NestJS `apps/api` | scaffold health-only |
| `models/` + `orm/` + `fields/` + `api/` | Chưa quyết định cách thay thế các khả năng của Odoo ORM; ADR 0006/0008 chỉ quyết định về schema. | `pkg-tax` là ví dụ logic thuần, không phải quyết định cho toàn hệ thống. |
| `modules/` (addon loader) | static `addons.json` + tier migrations | ✓ 409 addons |

## Diagram tổng quan — phase × version

```mermaid
flowchart LR
    subgraph PH1["PHASE 1 · PARITY — giữ toàn bộ hành vi Odoo 20"]
        direction LR
        V1["V1<br/>COMMUNITY<br/>632 production addons"]
        V11["V1.1<br/>ENTERPRISE<br/>⚠ cần pin source riêng"]
        V1 --> V11
    end
    subgraph PH2["PHASE 2 · TỐI ƯU"]
        V2["V2<br/>sửa điểm chưa hợp lý"]
    end
    PH1 ==> PH2
```

## V1 Community — waves (track chính, hiện tại)

Các wave sau là đề xuất, chưa xác nhận là thứ tự thực hiện hoặc điều kiện bắt đầu.

```mermaid
flowchart TB
    W0["Wave 0 · TAX — đề xuất<br/>pkg-tax: một số vector đã khớp<br/>còn: các hành vi chưa kiểm chứng · loader · service layer<br/>ADR 0011 date-versioned rates: selection layer BUILT (pkg-tax rate-version selection + split service + document-date selection + VN/CN/UK/US loaders); database adapter (shared config), draft recompute, posting and authorization chưa build"]
    W1["Wave 1 · BASE master data<br/>partner · product · analytic<br/>uom · currency: một phần đã port"]
    W2["Wave 2 · ACCOUNT core<br/>journal entries · posting · partner ledger<br/>payments · reports P&L / balance sheet"]
    W3["Wave 3 · STOCK + SALE/PURCHASE<br/>moves · quants · reservations<br/>sale: order→delivery→invoice · purchase đối xứng"]
    W4["Wave 4 · CÒN LẠI<br/>mrp · hr/payroll · website/POS/e-commerce<br/>239 l10n — VN trước: l10n_vn + Viettel SInvoice"]
    W0 --> W1 --> W2 --> W3 --> W4
```

## Vòng parity cho mỗi family (đề xuất)

```mermaid
flowchart LR
    A["Odoo Python<br/>@67611077d3ee"] --> B["Xác định phạm vi hành vi<br/>và thiết kế cách port"]
    B --> C["Test đối chiếu Odoo<br/>vector và kịch bản phù hợp"]
    C --> D["Ghi bằng chứng và<br/>các phần chưa kiểm chứng"]
    D --> E["Phối hợp service, API<br/>và importer khi cần"]
```

Chọn gate phù hợp với từng thay đổi: ví dụ drift gate cho schema,
`bun run lint:boundaries` cho ranh giới package, và `pkg-db/comparison` cho
so sánh catalog. Các gate này không thay thế kiểm thử hành vi.

## Các track (thứ tự chưa chốt)

```mermaid
flowchart TB
    NOW["🔨 HIỆN TẠI<br/>Behavior parity (V1 waves)"]
    API["API/UI BFF<br/>thời điểm chưa chốt"]
    MIG["Data migration · importer<br/>thời điểm chưa chốt"]
    SPINE["Safety spine<br/>secrets · auth · access · runner<br/>trước cutover tenant đầu tiên"]
    CUT["🎯 Tenant cutover"]
    NOW --> API --> CUT
    NOW --> MIG --> CUT
    SPINE --> CUT
```

Safety spine có những quyết định thiết kế trong ADR (0007 per-tenant DB, 0009
secrets AES-256-GCM, access rules fail-closed) nhưng **chưa build**. Cần xác định
những phần phải có để kiểm thử hành vi và những phần cần trước cutover.

## Hiện trạng (snapshot 2026-12-06)

| Hạng mục | Trạng thái |
| --- | --- |
| Schema S1–S24 (1,776 models, 512 migrations) | Đã port các lát cắt lưu trữ; parity toàn bộ chưa được xác nhận |
| `pkg-tax` / `pkg-currency` / `addon-uom` | Có kiểm thử đối chiếu cho một số trường hợp; parity toàn bộ chưa được xác nhận |
| ADR 0011 date-versioned tax rates (Wave 0) | Intentional Odoo difference (not parity); user approved implementation in Wave 0 with the rules in [ADR 0011](adr/0011-date-versioned-tax-rates.md) — selection layer BUILT (pkg-tax rate-version selection, internal split service, document-date selection, document-to-compute adapter, VN, CN, UK and US loaders, tax option catalog and company policy); draft recompute, posting and authorization remain unbuilt |
| `FloatRoundError` (#72 B2) | Đã triển khai; 1.150 vector khớp nguồn Odoo và 1.151 test pass ngày 2026-12-06; xem [ledger](diff/tax.md) |
| Tracer migration (partner, analytic, currency, stock) | chỉ fixture, chưa production |
| Behavior families khác (account, stock, sale, …) | ⏳ chưa bắt đầu |
| `apps/api` | health route + internal tax services (rate version, document date, document compute, option policy); không có route nghiệp vụ |
| pkg-secrets / auth / access evaluator / runner | ADR có, chưa build |

## Wave 1 · BASE master data (kế hoạch)

Mục tiêu: port behavior của các family nền (partner · product · analytic · uom · currency) theo cùng quy trình đã dùng cho tax: logic thuần trong `packages/`, đối chiếu vector Odoo thật, rồi mới nối service.

Hiện trạng:
- Schema đã có cho các model nền (S1–S24), nhưng schema không chứng minh behavior.
- `pkg-currency` đã có rate selection và `floatRound`; thiếu các helper `round` / `compare_amounts` / `is_zero` / `_convert` có rounding của `res.currency`.
- `addon-uom` đã có conversion/rounding thuần; chưa nối DB.
- `addon-base` và `addon-analytic` hiện chỉ có code migration dữ liệu, chưa có behavior port.
- Product chưa có package behavior riêng.

Thứ tự đề xuất (mỗi slice là một đơn vị commit riêng được verify):
1. **Currency completion** (`pkg-currency`): `round`, `compareAmounts`, `isZero`, `convert` (rounded theo currency đích), đối chiếu `res_currency.py`.
2. **Partner master data** (`addon-base` behavior): display name, `_display_address` theo format quốc gia, commercial partner, parent/child, country/state/zip validation.
3. **UoM completion** (`addon-uom`): `_compute_quantity` đủ rounding methods, `_compute_price`, đối chiếu `uom_uom.py`.
4. **Product master data** (`addon-product` mới): `product.template` / `product.product` core, UoM, pricing, quan hệ tax.
5. **Analytic distribution** (`addon-analytic` behavior): normalize/validate `analytic_distribution`, plan/account rules.
6. **Read services** (`apps/api`): đọc master data đã chuẩn hoá, chưa cần route.

Quyết định cần chốt trước khi bắt đầu:
- Product nằm ở `addon-product` mới hay trong `addon-base`?
- Phạm vi Wave 1 có gồm product variants/packaging hay chỉ core master data?

Việc đã làm khi chuẩn bị: slice 1 (currency completion) đã được port và kiểm thử.

## Việc mở (open items)

1. **V1.1 Enterprise source** — repo `odoo/enterprise` riêng, chưa pin; cần verify license + ranh giới addon.
2. **71 table merges (decision-gated)** — chưa chốt thời điểm thực hiện.
3. **l10n VN** — ưu tiên giả định (chưa có tenant cụ thể); xác nhận lại khi có.
