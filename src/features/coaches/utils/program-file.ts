export function programFileTitle(service: string, fa: boolean) {
  switch (service) {
    case 'WORKOUT': return fa ? 'برنامه تمرینی' : 'Training program'
    case 'NUTRITION': return fa ? 'برنامه تغذیه' : 'Nutrition plan'
    case 'SUPPLEMENT': return fa ? 'برنامه مصرف مکمل‌ها' : 'Supplement plan'
    default: return fa ? 'برنامه اختصاصی' : 'Personal program'
  }
}

/** Old files may have no original filename. Do not present an internal UUID as their name. */
export function programFilename(filename: string | null | undefined, fa: boolean) {
  return filename?.trim() || (fa ? 'نام اصلی فایل ثبت نشده' : 'Original filename unavailable')
}
