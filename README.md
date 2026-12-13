<p align="center"><img src="docs/assets/miren-logo.png" alt="Miren" width="340"></p>

# Miren — منيو كافيه تفاعلي | Miren Menu

[![CI](https://github.com/el3ssal/cafe-menu/actions/workflows/ci.yml/badge.svg)](https://github.com/el3ssal/cafe-menu/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#الترخيص--license)

<div dir="rtl" lang="ar">

## العربية

منيو كافيه تفاعلي عربي وإنجليزي: الأصناف والأسعار تأتي من Google Sheet عبر
Apps Script، مع فلترة بالتصنيف، سلة، وطلب WhatsApp برقم الترابيزة.

**المنيو الحي:** https://el3ssal.github.io/cafe-menu/

![Screenshot of the live cafe menu with categories and items — لقطة من منيو الكافيه الحي بالتصنيفات والأصناف](assets/screenshot.png)

### المزايا
- واجهة عربية/إنجليزية بمبدّل لغة (أعمدة `name_en`/`category_en` في الشيت،
  وعند غياب الترجمة يظهر النص العربي).
- فلترة بالتصنيف، سلة بكميات، وطلب WhatsApp برقم الترابيزة والملاحظات.
- كاش جلسة بمهلة 5 دقائق، CSS ثابت بلا أي CDN، وخطوط نظام فقط.

### حدود صادقة
- الطلب رسالة WhatsApp فقط: لا دفع إلكتروني ولا تأكيد طلب داخل الموقع،
  والسلة لا تُمسح إلا بعد تأكيد المستخدم أن الرسالة أُرسلت.
- الأسعار والإجمالي من بيانات الكافيه ويُراجعان من الكافيه قبل التنفيذ.
- الموقع يعتمد على الشيت وسكربت Apps Script؛ تعطل أيٍّ منهما يعطّل القائمة.

### التشغيل والنشر
الموقع ثابت في `docs/` (GitHub Pages من `main:/docs`). محليًا:
`python3 -m http.server -d docs`. عقد الشيت والسكربت في
[`documentation/apps-script-contract.md`](documentation/apps-script-contract.md)،
وكود الباك إند (Apps Script، مُعاد بناؤه من عقد العميل وليس المصدر الأصلي)
في [`backend/Code.gs`](backend/Code.gs) — بلا أي أسرار أو معرّف شيت في الريبو.
الفحص: `node scripts/check.mjs`.

### المساهمة والترخيص
انظر [`CONTRIBUTING.md`](CONTRIBUTING.md). الكود مرخّص مزدوجًا
MIT OR Apache-2.0 ([`LICENSE-MIT`](LICENSE-MIT) / [`LICENSE-APACHE`](LICENSE-APACHE))؛
الترخيص يخص كود المشروع فقط ولا يشمل اسم/براند/بيانات/أصول الكافيه، وهي ملك
لصاحبها. أصول الطرف الثالث في [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

</div>

## English

A bilingual (Arabic/English) interactive cafe menu. Items and prices come
from a Google Sheet through Apps Script, with category filters, a cart, and
WhatsApp ordering by table number.

**Live menu:** https://el3ssal.github.io/cafe-menu/

### Features
- Arabic/English UI toggle (sheet columns `name_en`/`category_en`; missing
  translations fall back to the Arabic text).
- Category filters, a quantity cart, and WhatsApp ordering with table
  number and notes.
- 5-minute session cache, static CSS with no CDN, system fonts only.

### Honest limits
- Ordering is a WhatsApp message only: no online payment and no in-site
  order confirmation; the cart is cleared only after the user confirms the
  message was sent.
- Prices and the total come from the cafe's data and are confirmed by the
  cafe before preparation.
- The site depends on the sheet and the Apps Script endpoint.

### Run / deploy
Static site in `docs/` (GitHub Pages from `main:/docs`). Locally:
`python3 -m http.server -d docs`. Sheet/script contract:
[`documentation/apps-script-contract.md`](documentation/apps-script-contract.md);
the Apps Script backend source — reconstructed from the client contract,
not the recovered original, and with no secrets or sheet id committed — is
in [`backend/Code.gs`](backend/Code.gs). Checks: `node scripts/check.mjs`.

### Contributing / License
See [`CONTRIBUTING.md`](CONTRIBUTING.md). The code is dual-licensed
MIT OR Apache-2.0 ([`LICENSE-MIT`](LICENSE-MIT) / [`LICENSE-APACHE`](LICENSE-APACHE));
the licence covers this project's code only and does not include the cafe's
name, brand, data, or assets, which belong to their owner. Third-party
assets: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
