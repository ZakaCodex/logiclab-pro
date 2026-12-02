import type { Locale } from "./logicLocale";

export type LogicDiagnostic = { code: string; message: string };

const runtimeArabic: Array<[string, string]> = [
  ["Enter a Boolean expression first.", "أدخل معادلة منطقية أولًا."],
  ["A closing parenthesis is missing.", "هناك قوس إغلاق مفقود."],
  ["Expression ended unexpectedly.", "انتهت المعادلة بشكل غير متوقع."],
  ["Unsupported character", "يوجد رمز غير مدعوم في المعادلة."],
  ["Expected a variable", "توقّع النظام متغيرًا أو قوس فتح."],
  ["Unexpected token", "يوجد رمز غير متوقع في المعادلة."],
  ["Truth tables are limited", "يقتصر جدول الحقيقة على عدد محدود من المدخلات في مساحة العمل هذه."],
  ["Add an Output or LED", "أضف مكون Output أو LED قبل تنفيذ هذا التحليل."],
  ["Circuit contains a missing component", "تحتوي الدائرة على مكوّن مفقود."],
  ["circular dependency", "لا يمكن تحليل دائرة تحتوي على اعتماد دائري."],
  ["floating input", "تحتوي الدائرة على مدخل عائم غير متصل."],
  ["AI inputs", "مدخلات الذكاء الاصطناعي لا تطابق متغيرات المعادلة."],
  ["AI output label", "تسمية خرج الذكاء الاصطناعي لا تطابق المعادلة."],
  ["Independent truth-table validation", "رفض التحقق المحلي بجدول الحقيقة الدائرة المقترحة."],
  ["Invalid circuit JSON", "ملف الدائرة غير صالح."],
  ["Unable to import", "تعذر استيراد ملف الدائرة."],
  ["Unable to compare", "تعذر مقارنة الدائرة بالمعادلة المطلوبة."],
];

const diagnosticArabic: Record<string, string> = {
  MISSING_OUTPUT: "أضف مكون Output أو LED لإكمال الدائرة.",
  MISSING_NODE: "يشير سلك إلى مكوّن لم يعد موجودًا.",
  INVALID_SOURCE: "يجب أن يبدأ السلك من منفذ خرج.",
  INVALID_TARGET: "يجب أن ينتهي السلك عند منفذ إدخال.",
  INVALID_PORT: "يستخدم السلك منفذًا غير موجود.",
  MULTIPLE_DRIVERS: "يوجد أكثر من مصدر للإشارة على نفس المدخل.",
  CIRCULAR_DEPENDENCY: "تم اكتشاف اعتماد دائري في الدائرة.",
  FLOATING_INPUT: "يوجد مدخل عائم غير متصل.",
};

export function localizeRuntimeMessage(error: unknown, locale: Locale) {
  const message = error instanceof Error ? error.message : String(error);
  if (locale !== "ar") return message;
  return runtimeArabic.find(([needle]) => message.toLowerCase().includes(needle.toLowerCase()))?.[1] ?? message;
}

export function localizeDiagnostic(diagnostic: LogicDiagnostic, locale: Locale) {
  return locale === "ar" ? diagnosticArabic[diagnostic.code] ?? diagnostic.message : diagnostic.message;
}
