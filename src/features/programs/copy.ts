import type { i18n } from 'i18next'

const enErrors = {
  programKindNotInPlan: 'This section is not included in the purchased plan of this subscription.',
  programDraftConflict: 'The draft was changed in another save. The latest version was reloaded; try again.',
  programDraftChanged: 'The draft changed after it was loaded. The latest version was reloaded; publish again.',
  programDraftNotFound: 'No draft has been saved for this subscription yet.',
  programEmpty: 'The draft has nothing to publish. Add at least one workout exercise, meal item or supplement.',
  programRevisionConflict: 'A newer program revision exists. The latest state was reloaded; publish again.',
  programNotAssigned: 'No program has been published for this subscription yet.',
  programSourceNotFile: 'This program is delivered in the app and has no file. Open it from the programs section.',
  programTooLarge: 'The program is too large. Remove some items and try again.',
  assessmentRevisionMismatch: 'The athlete’s assessment revision changed. Reload the page and try again.',
  subscriptionNotActive: 'This subscription is not active right now.',
  programUnavailable: 'The in-app program builder is not available right now.',
}

const faErrors = {
  programKindNotInPlan: 'این بخش در پلن خریداری‌شدهٔ این اشتراک وجود ندارد.',
  programDraftConflict: 'پیش‌نویس همزمان در جای دیگری تغییر کرده است. نسخهٔ تازه بارگذاری شد؛ دوباره تلاش کنید.',
  programDraftChanged: 'پیش‌نویس بعد از بارگذاری تغییر کرده است. نسخهٔ تازه بارگذاری شد؛ دوباره منتشر کنید.',
  programDraftNotFound: 'هنوز پیش‌نویسی برای این اشتراک ذخیره نشده است.',
  programEmpty: 'پیش‌نویس محتوای قابل انتشار ندارد؛ حداقل یک حرکت تمرینی، مادهٔ غذایی یا مکمل اضافه کنید.',
  programRevisionConflict: 'نسخهٔ جدیدی از برنامه منتشر شده است. وضعیت تازه بارگذاری شد؛ دوباره منتشر کنید.',
  programNotAssigned: 'هنوز برنامه‌ای برای این اشتراک منتشر نشده است.',
  programSourceNotFile: 'برنامهٔ فعلی درون برنامه ارائه می‌شود و فایل ندارد؛ آن را از بخش برنامه‌ها ببینید.',
  programTooLarge: 'حجم برنامه بیش از حد مجاز است. چند مورد را حذف کنید و دوباره تلاش کنید.',
  assessmentRevisionMismatch: 'نسخهٔ ارزیابی ورزشکار تغییر کرده است. صفحه را تازه کنید و دوباره تلاش کنید.',
  subscriptionNotActive: 'این اشتراک در حال حاضر فعال نیست.',
  programUnavailable: 'ساخت برنامه درون برنامه در حال حاضر در دسترس نیست.',
}

export function registerProgramCopy(instance: i18n) {
  instance.addResourceBundle('en', 'translation', { errors: enErrors }, true, true)
  instance.addResourceBundle('fa', 'translation', { errors: faErrors }, true, true)
}
