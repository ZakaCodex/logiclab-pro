# LogicLab Pro — Digital Logic Workbench (Merged Edition)
**إعداد وتطوير:** زكريا العريقي (`ZakaCodeX`)

نسخة موحّدة تجمع القاعدة الهندسية الاحترافية لمشروع **`logiclab-ai`** (محرك `React Flow`، المحاكاة التشخيصية، التصدير الشامل `PDF / SVG / PNG / JSON / CSV`) مع الميزات التعليمية والتفاعلية لمشروع **`digital-logic-lab`** (خريطة كارنو، نظام التحديات والتقييم من 100، الأمثلة العملية، البديل المحلي التلقائي، والربط المباشر مع **Google Gemini API**).

## أبرز الميزات المدمجة
- **محرك رسم احترافي (`@xyflow/react`):** سحب وإفلات، خريطة مصغّرة `MiniMap`، تحديد متعدد، محاذاة تلقائية، وتعديل عدد مداخل البوابة (2–6).
- **محرك محاكاة وتشخيص محلي (`logic.ts`):** كشف الحلقات اللانهائية، المداخل العائمة، تعدد المصادر، مع تبسيط جبري وخطوات شرح.
- **ربط مباشر مع Google Gemini API (`server/routers.ts`):**
  - `logicAi.solve`: حل مسائل المنطق الرقمي بالعربية والإنجليزية مع التحقق المحلي الصارم (`verifyAiSpec`) قبل الرسم.
  - `logicAi.generateChallenge`: توليد تحديات تفاعلية بـ 3 مستويات (`starter` / `core` / `advanced`).
  - `logicAi.reviewChallenge`: مراجعة ذكية تشرح أول خطأ في دائرة الطالب وتقدم تلميحاً تعليمياً.
  - **حماية وموثوقية:** `Rate Limiting` (10 طلبات/دقيقة لكل مستخدم) + **بديل محلي تلقائي (`Fallback`)** عند عدم توفر المفتاح أو انقطاع الإنترنت.
- **خريطة كارنو (Karnaugh Map):** عرض تلقائي بترميز Gray لـ 2–4 متغيرات مع تلوين المجموعات داخل تبويب التحليل.
- **أمثلة عملية جاهزة:** `Half Adder (Full)`، `Full Adder (Full)`، `2-to-1 Multiplexer`، `Majority Vote`، و`NAND Inversion`.
- **تصدير متكامل:** تصدير `JSON` (واستيراده)، `SVG`، `PNG` (مع ترويسة المعادلة الرمزية وتوقيعك)، `PDF` للدائرة وجدول الحقيقة، و`CSV`.

## التشغيل السريع (Quick Start)
1. انسخ ملف البيئة وأضف مفتاح Google Gemini API:
   ```bash
   cp .env.example .env
   ```
   ثم ضع مفتاحك داخل `.env`:
   ```env
   GEMINI_API_KEY=your_google_gemini_api_key_here
   GEMINI_MODEL=gemini-3.6-flash
   ```
   *(يمكنك تغيير `GEMINI_MODEL` إلى `gemini-3.5-flash-lite` للسرعة أو `gemini-3.8-flash` للاستدلال الأعمق.)*

2. ثبّت الحزم وشغّل المشروع:
   ```bash
   pnpm install
   pnpm dev
   ```

3. تشغيل الاختبارات وفحص الأنواع:
   ```bash
   pnpm check
   pnpm test
   ```
