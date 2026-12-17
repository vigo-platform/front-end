import type { i18n as I18n } from 'i18next'

const en = {
  athletes: 'Athletes', subtitle: 'Manage your athletes and invitations', add: 'Add athlete', search: 'Search name or email',
  invitations: 'Invitations', archive: 'Archive', active: 'Active athletes', empty: 'No athletes found',
  firstName: 'First name', lastName: 'Last name', email: 'Email', phone: 'Phone', description: 'Notes',
  lookup: 'Check email', addManually: 'Add manually', sendInvitation: 'Send invitation email',
  save: 'Save', cancel: 'Cancel', details: 'Details', edit: 'Edit', archiveAction: 'Archive', restore: 'Restore',
  invite: 'Create invitation', resend: 'Resend', revoke: 'Revoke', status: 'Status', expires: 'Expires',
  confirmArchive: 'Archive this athlete?', confirmRevoke: 'Revoke this invitation?', yes: 'Confirm',
  loading: 'Loading…', error: 'Something went wrong. Please try again.', success: 'Changes saved.',
  lookupFound: 'An existing account was found.', lookupMissing: 'No account found. Add athlete details below.',
  lookupBlocked: 'This account cannot be added.', noInvitations: 'No invitations found.', page: 'Page',
  previous: 'Previous', next: 'Next', code: 'Invitation code', close: 'Close',
  connected: 'Connected', invited: 'Invited', manual: 'Manual', pending: 'Pending', accepted: 'Accepted',
  expired: 'Expired', revoked: 'Revoked', requestFailed: 'Request failed',
}
const fa = {
  athletes: 'شاگردان', subtitle: 'مدیریت شاگردان و دعوت‌نامه‌ها', add: 'افزودن شاگرد', search: 'جست‌وجوی نام یا ایمیل',
  invitations: 'دعوت‌نامه‌ها', archive: 'بایگانی', active: 'شاگردان فعال', empty: 'شاگردی پیدا نشد',
  firstName: 'نام', lastName: 'نام خانوادگی', email: 'ایمیل', phone: 'شماره تماس', description: 'توضیحات',
  lookup: 'بررسی ایمیل', addManually: 'افزودن دستی', sendInvitation: 'ارسال دعوت‌نامه ایمیلی',
  save: 'ذخیره', cancel: 'انصراف', details: 'جزئیات', edit: 'ویرایش', archiveAction: 'بایگانی', restore: 'بازیابی',
  invite: 'ساخت دعوت‌نامه', resend: 'ارسال مجدد', revoke: 'لغو دعوت‌نامه', status: 'وضعیت', expires: 'انقضا',
  confirmArchive: 'این شاگرد به بایگانی منتقل شود؟', confirmRevoke: 'این دعوت‌نامه لغو شود؟', yes: 'تأیید',
  loading: 'در حال بارگذاری…', error: 'مشکلی رخ داد. دوباره تلاش کنید.', success: 'تغییرات ذخیره شد.',
  lookupFound: 'حساب کاربری موجود پیدا شد.', lookupMissing: 'حسابی پیدا نشد. مشخصات شاگرد را وارد کنید.',
  lookupBlocked: 'امکان افزودن این حساب وجود ندارد.', noInvitations: 'دعوت‌نامه‌ای پیدا نشد.', page: 'صفحه',
  previous: 'قبلی', next: 'بعدی', code: 'کد دعوت', close: 'بستن',
  connected: 'متصل', invited: 'دعوت‌شده', manual: 'دستی', pending: 'در انتظار', accepted: 'پذیرفته‌شده',
  expired: 'منقضی', revoked: 'لغوشده', requestFailed: 'درخواست ناموفق بود',
}
export function registerAthleteManagement(instance: I18n) {
  instance.addResourceBundle('en', 'athleteManagement', en, true, true)
  instance.addResourceBundle('fa', 'athleteManagement', fa, true, true)
}
