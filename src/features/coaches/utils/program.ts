import { ApiError } from '../../../shared/api/client'

const names: Record<string,[string,string]> = {
  WORKOUT:['تمرین','Workout'], NUTRITION:['تغذیه','Nutrition'], SUPPLEMENT:['مکمل','Supplements'], PROGRAM:['برنامه اختصاصی','Personal program'], CHAT_SUPPORT:['پشتیبانی چت','Chat support'],
  SCHEDULED:['شروع در آینده','Scheduled'], WAITING_FOR_ASSESSMENT:['منتظر ارزیابی ورزشکار','Awaiting assessment'],
  ASSESSMENT_SCOPE_UNAVAILABLE:['ارزیابی در دسترس نیست؛ با پشتیبانی تماس بگیرید','Assessment unavailable. Contact support.'],
  WAITING_FOR_PROGRAM:['در انتظار برنامه','Awaiting program'], PROGRAM_DRAFT:['پیش‌نویس','Draft'], WAITING_FOR_PLAN_FILE:['نیاز به فایل مشترک','Shared file needed'],
  READY_TO_PUBLISH:['آماده انتشار','Ready to publish'], DELIVERED:['تحویل شده','Delivered'], EXPIRED:['پایان‌یافته','Expired'], CANCELLED:['لغو شده','Cancelled'], PENDING_PAYMENT:['منتظر پرداخت','Awaiting payment'],
  PLAN_FILE_IN_USE:['این فایل برای اشتراک فعال لازم است. می‌توانید آن را جایگزین کنید.','An active term requires this guide. Replace it instead.'],
  PLAN_FILE_CHANGED:['فایل مشترک تغییر کرده است. وضعیت فعلی را بررسی کنید.','The guide changed. Check the current file.'],
  PROGRAM_REVISION_CONFLICT:['نسخه جدیدی منتشر شده است. فایل‌ها را دوباره بررسی کنید.','A newer revision was published. Review your files.'],
  PLAN_STRUCTURE_LOCKED:['این پلن مشترک دارد. فقط اطلاعات پایه و قیمت قابل تغییرند.','This plan has subscribers. Only basic details and price can change.'],
  SUBSCRIPTION_OVERLAP:['این بازه با اشتراک دیگری هم‌پوشانی دارد.','This period overlaps another subscription.'],
  PLAN_FILE_REQUIRED:['ابتدا فایل مشترک پلن را ثبت کنید.','Attach the shared guide first.'],
  ASSESSMENT_REQUIRED:['منتظر ثبت نهایی ارزیابی ورزشکار بمانید.','Wait for the athlete to submit their assessment.'],
  PROGRAM_UPLOAD_UNAVAILABLE:['بارگذاری فعلاً در دسترس نیست. کمی بعد دوباره تلاش کنید.','Uploads are unavailable. Try later.'],
  PLAN_SERVICES_MISSING:['پلن باید حداقل یک خدمت قابل تحویل داشته باشد.','Select a plan with a deliverable service.'],
  INVALID_SUBSCRIPTION_PERIOD:['تاریخ شروع یا مدت اشتراک را بررسی کنید.','Check the start date and duration.'],
  ASSESSMENT_DISABLED:['ارزیابی فعلاً غیرفعال است.','Assessments are currently disabled.'],
}
export const programLabel = (code:string, fa:boolean) => names[code]?.[fa ? 0 : 1] ?? code
export function programError(error:unknown, fa:boolean) {
  if (error instanceof ApiError) {
    if (names[error.code]) return programLabel(error.code, fa)
    if (error.status === 429) return fa ? 'سرور مشغول است. کمی بعد دوباره تلاش کنید.' : 'Server busy. Try again shortly.'
    if ([400,413,415].includes(error.status)) return fa ? 'اطلاعات واردشده، نوع و حجم فایل را بررسی کنید.' : 'Check the details, file format and size.'
    if (error.status === 409) return fa ? 'وضعیت تغییر کرده است. پیش از تلاش دوباره اطلاعات را بررسی کنید.' : 'State changed. Review before retrying.'
  }
  return fa ? 'درخواست انجام نشد. اتصال را بررسی و دوباره تلاش کنید.' : 'Request failed. Check your connection and retry.'
}
