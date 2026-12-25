export const sharedUiResources = {
  en: {
    pagination: { label: 'Pagination', page: 'Page', of: 'of', showing: 'Showing', previousPage: 'Previous page', previous: 'Previous', nextPage: 'Next page', next: 'Next', retry: 'Try again', loading: 'Loading page {{page}}' },
    account: { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', COACH: 'Coach', ATHLETE: 'Athlete', ADMIN: 'Administrator', ACTIVE: 'Active', SUSPENDED: 'Suspended', INACTIVE: 'Inactive' },
    notFound: {
      title: 'This page could not be found',
      description: 'The address may have changed or been mistyped. You can continue from the homepage or the coach directory.',
      home: 'Back to home',
      coaches: 'Browse coaches',
    },
    noFileSelected: 'No file selected',
    integerAnswer: 'Number',
    selectAnswer: 'Select',
  },
  fa: {
    pagination: { label: 'صفحه‌بندی', page: 'صفحه', of: 'از', showing: 'نمایش', previousPage: 'صفحه قبل', previous: 'قبلی', nextPage: 'صفحه بعد', next: 'بعدی', retry: 'تلاش دوباره', loading: 'در حال دریافت صفحه {{page}}' },
    account: { PENDING: 'در انتظار', APPROVED: 'تأییدشده', REJECTED: 'ردشده', COACH: 'مربی', ATHLETE: 'ورزشکار', ADMIN: 'مدیر', ACTIVE: 'فعال', SUSPENDED: 'تعلیق‌شده', INACTIVE: 'غیرفعال' },
    notFound: {
      title: 'صفحه موردنظر پیدا نشد',
      description: 'ممکن است آدرس تغییر کرده باشد یا اشتباه وارد شده باشد. می‌توانید به صفحه اصلی یا فهرست مربیان بروید.',
      home: 'بازگشت به خانه',
      coaches: 'مشاهده مربیان',
    },
    noFileSelected: 'فایلی انتخاب نشده',
    integerAnswer: 'عدد',
    selectAnswer: 'انتخاب',
  },
} as const
