import { ApiError } from '../../../shared/api/client'
import { normalizeCoachWorkflowStatus } from './subscription-access'

const names: Record<string,[string,string]> = {
  WORKOUT:['تمرین','Workout'], NUTRITION:['تغذیه','Nutrition'], SUPPLEMENT:['مکمل','Supplements'], PROGRAM:['برنامه اختصاصی','Personal program'], CHAT_SUPPORT:['پشتیبانی چت','Chat support'],
  ACTIVE:['فعال','Active'], INACTIVE:['غیرفعال','Inactive'], SCHEDULED:['شروع در آینده','Scheduled'], WAITING_FOR_ASSESSMENT:['منتظر ارزیابی ورزشکار','Awaiting assessment'],
  ASSESSMENT_SCOPE_UNAVAILABLE:['ارزیابی در دسترس نیست؛ با پشتیبانی تماس بگیرید','Assessment unavailable. Contact support.'],
  WAITING_FOR_PROGRAM:['در انتظار برنامه','Awaiting program'], PROGRAM_DRAFT:['پیش‌نویس','Draft'],
  READY_TO_PUBLISH:['آماده انتشار','Ready to publish'], DELIVERED:['تحویل شده','Delivered'], EXPIRED:['پایان‌یافته','Expired'], CANCELLED:['لغو شده','Cancelled'], PENDING_PAYMENT:['منتظر پرداخت','Awaiting payment'],
  PLAN_FILE_IN_USE:['این فایل برای اشتراک فعال لازم است. می‌توانید آن را جایگزین کنید.','An active term requires this guide. Replace it instead.'],
  PLAN_FILE_CHANGED:['فایل مشترک تغییر کرده است. وضعیت فعلی را بررسی کنید.','The guide changed. Check the current file.'],
  PROGRAM_REVISION_CONFLICT:['نسخه جدیدی منتشر شده است. فایل‌ها را دوباره بررسی کنید.','A newer revision was published. Review your files.'],
  PROGRAM_FILES_INCOMPLETE:['فایل‌های ارسالی کامل نیستند. دوباره بررسی کنید.','The submitted files are incomplete. Review and try again.'],
  PROGRAM_SERVICE_MISMATCH:['خدمت فایل با خدمت مورد نظر مطابقت ندارد.','The file does not match the selected service.'],
  PROGRAM_SERVICE_INVALID:['این خدمت در پلن انتخاب‌شده وجود ندارد.','This service is not part of the selected plan.'],
  PROGRAM_DRAFT_REQUIRED:['فایل باید از پیش‌نویس‌های همین اشتراک باشد.','Select a draft from this subscription.'],
  DUPLICATE_PROGRAM_FILE:['برای هر خدمت یک فایل مجزا لازم است.','Each service requires a distinct file.'],
  PLAN_INACTIVE:['این پلن فعال نیست. پلن دیگری انتخاب کنید.','This plan is inactive. Choose another plan.'],
  ASSIGNMENT_KEY_REUSED:['درخواست قبلی با اطلاعات متفاوتی ثبت شده است. وضعیت اشتراک را بررسی کنید.','The previous request used different data. Check the subscription state.'],
  PLAN_STRUCTURE_LOCKED:['این پلن مشترک دارد. فقط اطلاعات پایه و قیمت قابل تغییرند.','This plan has subscribers. Only basic details and price can change.'],
  SUBSCRIPTION_OVERLAP:['این بازه با اشتراک دیگری هم‌پوشانی دارد.','This period overlaps another subscription.'],
  PLAN_FILE_REQUIRED:['سرور هنوز فایل مشترک را برای انتشار الزامی می‌داند. وضعیت پلن را بررسی کنید.','The server still requires a shared file for publishing. Check the plan status.'],
  ASSESSMENT_REQUIRED:['منتظر ثبت نهایی ارزیابی ورزشکار بمانید.','Wait for the athlete to submit their assessment.'],
  PROGRAM_UPLOAD_UNAVAILABLE:['بارگذاری فعلاً در دسترس نیست. کمی بعد دوباره تلاش کنید.','Uploads are unavailable. Try later.'],
  PLAN_SERVICES_MISSING:['پلن باید حداقل یک خدمت قابل تحویل داشته باشد.','Select a plan with a deliverable service.'],
  INVALID_SUBSCRIPTION_PERIOD:['تاریخ شروع یا مدت اشتراک را بررسی کنید.','Check the start date and duration.'],
  ASSESSMENT_DISABLED:['ارزیابی فعلاً غیرفعال است.','Assessments are currently disabled.'],
}
export const programLabel = (code:string, fa:boolean) => names[normalizeCoachWorkflowStatus(code)]?.[fa ? 0 : 1] ?? code
export function programError(error:unknown, fa:boolean) {
  if (error instanceof ApiError) {
    if (names[error.code]) return programLabel(error.code, fa)
    if (error.status === 429) return fa ? 'سرور مشغول است. کمی بعد دوباره تلاش کنید.' : 'Server busy. Try again shortly.'
    if ([400,413,415].includes(error.status)) return fa ? 'اطلاعات واردشده، نوع و حجم فایل را بررسی کنید.' : 'Check the details, file format and size.'
    if (error.status === 409) return fa ? 'وضعیت تغییر کرده است. پیش از تلاش دوباره اطلاعات را بررسی کنید.' : 'State changed. Review before retrying.'
    if (error.status === 404) return fa ? 'اطلاعات درخواستی پیدا نشد یا در دسترس نیست.' : 'The requested information was not found or is unavailable.'
  }
  return fa ? 'درخواست انجام نشد. اتصال را بررسی و دوباره تلاش کنید.' : 'Request failed. Check your connection and retry.'
}
