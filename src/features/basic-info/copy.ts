export const basicInfoCopy = {
  fa: {
    title:'اطلاعات پایه', intro:'اطلاعات بدنی مربوط به همین برنامه را وارد کنید.', purchaseIntro:'پیش از پرداخت، اطلاعات بدنی خود را برای این برنامه ثبت کنید.',
    ageYears:'سن', heightCm:'قد', weightKg:'وزن', year:'سال', cm:'سانتی‌متر', kg:'کیلوگرم',
    range:'از {{min}} تا {{max}}', invalid:'سن، قد و وزن را در محدوده مجاز وارد کنید.', save:'ثبت اطلاعات', edit:'ویرایش اطلاعات',
    cancel:'انصراف', saved:'اطلاعات پایه ثبت شد.', required:'در انتظار اطلاعات پایه', completed:'اطلاعات تکمیل شده', notRequired:'اطلاعات پایه برای این اشتراک الزامی نیست.',
    athleteResponder:'تکمیل توسط ورزشکار', coachResponder:'تکمیل توسط مربی', athleteWait:'ورزشکار باید اطلاعات پایه را تکمیل کند.', coachWait:'مربی باید اطلاعات پایه را تکمیل کند.',
    assessmentHint:'اطلاعات پایه را ورزشکار پیش از ارزیابی تکمیل می‌کند.', blocked:'پس از ثبت اطلاعات پایه، امکان آماده‌سازی و انتشار برنامه فراهم می‌شود.',
    phaseDescription:'برای ادامه روند آماده‌سازی برنامه، ابتدا اطلاعات پایه باید تکمیل شوند.', open:'مشاهده اطلاعات پایه',
    loadError:'دریافت اطلاعات پایه ممکن نشد.', saveError:'ثبت اطلاعات پایه ممکن نشد. دوباره تلاش کنید.', retry:'تلاش مجدد', loading:'در حال دریافت اطلاعات پایه',
    dashboard:'اطلاعات پایه تکمیل‌نشده', dashboardHint:'برای شروع آماده‌سازی برنامه، اطلاعات پایه اشتراک خود را تکمیل کنید.',
    history:'روند اطلاعات بدنی', historyHint:'اطلاعات ثبت‌شده برای برنامه‌های این شاگرد، به ترتیب تاریخ شروع اشتراک.', empty:'هنوز اطلاعات بدنی کاملی برای برنامه‌های شروع‌شده ثبت نشده است.',
    historyError:'دریافت تاریخچه ممکن نشد.', latest:'آخرین مقدار ثبت‌شده', change:'تغییر نسبت به اولین برنامه', noChange:'بدون تغییر', single:'یک برنامه ثبت‌شده', count:'{{count}} برنامه',
    date:'شروع برنامه', plan:'برنامه', allRecords:'مشاهده سوابق ثبت‌شده', future:'{{count}} برنامه آینده در نمودار تاریخی نمایش داده نشده است.', chart:'نمودار {{metric}} به ترتیب شروع برنامه', chronological:'هر نقطه نشان‌دهنده یک اشتراک است.',
    resume:'ادامه پرداخت سفارش قبلی', errors:{BASIC_INFO_REQUIRED:'تکمیل اطلاعات پایه برای ادامه الزامی است.',BASIC_INFO_ATHLETE_ONLY:'فقط ورزشکار مجاز به ثبت این اطلاعات است.',VALIDATION_FAILED:'اطلاعات واردشده معتبر نیست.',SUBSCRIPTION_CLOSED:'اشتراک پایان یافته و قابل ویرایش نیست.',FORBIDDEN:'شما مجاز به انجام این عملیات نیستید.',NOT_FOUND:'اطلاعات اشتراک یافت نشد.'}
  },
  en: {
    title:'Basic information', intro:'Enter body measurements for this specific plan.', purchaseIntro:'Enter your body measurements for this plan before payment.',
    ageYears:'Age', heightCm:'Height', weightKg:'Weight', year:'years', cm:'cm', kg:'kg',
    range:'{{min}}–{{max}}', invalid:'Enter age, height and weight within the allowed ranges.', save:'Save information', edit:'Edit information',
    cancel:'Cancel', saved:'Basic information saved.', required:'Awaiting basic information', completed:'Information complete', notRequired:'Basic information is not required for this subscription.',
    athleteResponder:'Completed by athlete', coachResponder:'Completed by coach', athleteWait:'The athlete needs to complete their basic information.', coachWait:'The coach needs to complete the basic information.',
    assessmentHint:'The athlete completes basic information before assessment.', blocked:'Program preparation and publication become available after basic information is saved.',
    phaseDescription:'Basic information must be completed before program preparation can continue.', open:'View basic information',
    loadError:'Could not load basic information.', saveError:'Could not save basic information. Please try again.', retry:'Try again', loading:'Loading basic information',
    dashboard:'Basic information pending', dashboardHint:'Complete your subscription’s basic information to begin program preparation.',
    history:'Body measurement history', historyHint:'Measurements recorded for this athlete’s plans, ordered by subscription start date.', empty:'No complete measurements for started plans yet.',
    historyError:'Could not load measurement history.', latest:'Latest recorded value', change:'Change from first plan', noChange:'No change', single:'One recorded plan', count:'{{count}} plans',
    date:'Plan start', plan:'Plan', allRecords:'View recorded history', future:'{{count}} future plans are excluded from the historical chart.', chart:'{{metric}} by plan start', chronological:'Each point represents one subscription.',
    resume:'Resume previous order', errors:{BASIC_INFO_REQUIRED:'Complete basic information before continuing.',BASIC_INFO_ATHLETE_ONLY:'Only the athlete may submit this information.',VALIDATION_FAILED:'The information entered is invalid.',SUBSCRIPTION_CLOSED:'This subscription has ended and cannot be edited.',FORBIDDEN:'You are not allowed to perform this action.',NOT_FOUND:'Subscription information was not found.'}
  }
}
